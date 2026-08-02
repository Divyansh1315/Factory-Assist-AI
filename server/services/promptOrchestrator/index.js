/**
 * Prompt Orchestrator — Main Entry Point
 * 
 * Replaces the inline prompt construction in chatEngine.js with a modular,
 * template-driven approach that produces enterprise-quality responses.
 * 
 * Architecture:
 *   QueryContext + Retrieved Data → Prompt Builder → Bedrock → Answer Composer → Response
 */

import { buildPrompt } from './promptBuilder.js';
import { composeAnswer } from './answerComposer.js';
import { invokeModel } from '../bedrockClient.js';
import { ORCHESTRATOR_CONFIG } from './config.js';

/**
 * Orchestrate the full prompt → LLM → response pipeline
 * 
 * @param {Object} params
 * @param {Object} params.queryContext - From Query Understanding layer
 * @param {Array} params.docResults - Retrieved document sections
 * @param {Array} params.machines - Matching machine records
 * @param {Array} params.logs - Relevant maintenance logs
 * @param {Object} params.stats - { totalMachines, totalLogs }
 * @param {Array} params.conversationHistory - Previous session exchanges
 * @returns {Promise<{ answer: string, citations: Array, metadata: Object }>}
 */
export async function orchestrateResponse({
  queryContext,
  docResults,
  machines,
  logs,
  stats,
  conversationHistory
}) {
  const startTime = Date.now();

  // 1. Build the prompt
  const { systemPrompt, userMessage, metadata } = buildPrompt({
    queryContext,
    docResults,
    machines,
    logs,
    stats
  });

  // 2. Log prompt metadata
  if (ORCHESTRATOR_CONFIG.enableLogging) {
    console.log(`[Prompt Orchestrator] Template: ${metadata.templateName} | Intent: ${metadata.intent} | Prompt: ${metadata.estimatedTokens} tokens | Context: ${metadata.docsIncluded} docs, ${metadata.logsIncluded} logs, ${metadata.machinesIncluded} machines | Build: ${metadata.buildTimeMs}ms`);
  }

  // 3. Invoke Bedrock
  const rawResponse = await invokeModel(systemPrompt, userMessage, conversationHistory);

  // 4. Compose final answer
  const { answer, citations } = composeAnswer(rawResponse, {
    queryContext,
    docResults,
    machines,
    logs
  });

  // 5. Final metadata
  const totalTimeMs = Date.now() - startTime;
  if (ORCHESTRATOR_CONFIG.enableLogging) {
    console.log(`[Prompt Orchestrator] Response: ${answer.length} chars | Citations: ${citations.length} | Total: ${totalTimeMs}ms`);
  }

  return {
    answer,
    citations,
    metadata: {
      ...metadata,
      totalTimeMs,
      responseChars: answer.length
    }
  };
}

// Re-export config for external access
export { ORCHESTRATOR_CONFIG } from './config.js';
