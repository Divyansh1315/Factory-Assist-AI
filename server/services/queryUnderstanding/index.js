/**
 * Query Understanding Layer — Main Entry Point
 * 
 * Architecture:
 *   User Query → Cache Check → Rule Engine → (Bedrock if low confidence) → QueryContext
 * 
 * This module is the single integration point for the existing chatEngine.
 */

import { CONFIDENCE_THRESHOLD } from './config.js';
import { createQueryContext } from './queryContext.js';
import { analyzeQuery, initRuleEngine } from './ruleEngine.js';
import { parseIntentWithBedrock } from './intentParser.js';
import { queryCache } from './cache.js';

/**
 * Initialize the Query Understanding layer
 * Must be called after data is loaded
 */
export function initQueryUnderstanding() {
  initRuleEngine();
  console.log('[Query Understanding] Layer initialized');
}

/**
 * Understand a user query — the main API of this module
 * 
 * Flow:
 * 1. Check cache → return if hit
 * 2. Run Rule Engine (fast, deterministic)
 * 3. If confidence < threshold → invoke Bedrock Intent Parser
 * 4. Build QueryContext object
 * 5. Cache result
 * 6. Return QueryContext
 * 
 * @param {string} query - User's raw query
 * @param {Array} conversationHistory - Previous exchanges in session
 * @returns {Promise<Object>} QueryContext object
 */
export async function understandQuery(query, conversationHistory = []) {
  const startTime = Date.now();

  // 1. Check cache
  const cached = queryCache.get(query);
  if (cached) {
    console.log(`[QU] Cache hit: "${query.substring(0, 40)}..." → ${cached.intent} (${cached.confidence})`);
    return cached;
  }

  // 2. Run Rule Engine
  const ruleResult = analyzeQuery(query, conversationHistory);

  let finalResult;

  // 3. If confidence is high enough, use Rule Engine result
  if (ruleResult.confidence >= CONFIDENCE_THRESHOLD) {
    finalResult = ruleResult;
    console.log(`[QU] Rule Engine: "${query.substring(0, 40)}..." → ${ruleResult.intent} (conf: ${ruleResult.confidence}) [${ruleResult.processingTimeMs}ms]`);
  } else {
    // 4. Confidence too low — try Bedrock Intent Parser
    console.log(`[QU] Rule Engine low confidence (${ruleResult.confidence}), invoking Bedrock parser...`);

    const bedrockResult = await parseIntentWithBedrock(query, conversationHistory);

    if (bedrockResult) {
      // Merge: use Bedrock intent but keep Rule Engine entities if Bedrock missed them
      finalResult = {
        ...bedrockResult,
        entities: {
          ...bedrockResult.entities,
          machines: bedrockResult.entities.machines.length > 0 ? bedrockResult.entities.machines : ruleResult.entities.machines,
          machineTypes: bedrockResult.entities.machineTypes.length > 0 ? bedrockResult.entities.machineTypes : ruleResult.entities.machineTypes,
          components: bedrockResult.entities.components.length > 0 ? bedrockResult.entities.components : ruleResult.entities.components,
          dateRange: bedrockResult.entities.dateRange || ruleResult.entities.dateRange,
          sopName: bedrockResult.entities.sopName || ruleResult.entities.sopName
        },
        enrichedQuery: ruleResult.enrichedQuery,
        source: 'bedrock_parser'
      };
      console.log(`[QU] Bedrock Parser: "${query.substring(0, 40)}..." → ${bedrockResult.intent} (conf: ${bedrockResult.confidence})`);
    } else {
      // Bedrock failed — fall back to Rule Engine result regardless of confidence
      finalResult = ruleResult;
      console.log(`[QU] Bedrock failed, using Rule Engine fallback: ${ruleResult.intent}`);
    }
  }

  // 5. Build final QueryContext
  const queryContext = createQueryContext({
    originalQuery: query,
    ...finalResult,
    conversationContext: conversationHistory.length > 0 ? conversationHistory[conversationHistory.length - 1] : null,
    processingTimeMs: Date.now() - startTime
  });

  // 6. Cache the result (don't cache ambiguous/clarification results)
  if (!queryContext.clarificationRequired) {
    queryCache.set(query, queryContext);
  }

  return queryContext;
}

/**
 * Get cache statistics for monitoring
 */
export function getQueryUnderstandingStats() {
  return queryCache.getStats();
}

// Re-export for direct access
export { createQueryContext } from './queryContext.js';
export { INTENTS, QUERY_TYPES } from './config.js';
