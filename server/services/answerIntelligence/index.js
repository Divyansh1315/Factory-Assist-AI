/**
 * Answer Intelligence Engine — Main Orchestrator (Phase 9)
 * 
 * Single entry point that runs the full intelligence pipeline:
 * 
 *   Retrieved Chunks + Machine Data + Logs
 *            │
 *            ▼
 *   Evidence Aggregator (merge, group, dedup)
 *            │
 *            ▼
 *   Conflict Resolver (detect contradictions)
 *            │
 *            ▼
 *   Template Engine (select response structure)
 *            │
 *            ▼
 *   Enterprise Answer Composer (LLM synthesis)
 *            │
 *            ▼
 *   Response Validator (quality gate)
 *            │
 *            ▼
 *   Response Enricher (follow-ups, confidence, actions)
 *            │
 *            ▼
 *   Final Enterprise Response
 * 
 * Integration: Called from chatEngine.js INSTEAD of the old orchestrateResponse()
 * when the Answer Intelligence Engine is enabled.
 */

import { aggregateEvidence } from './evidenceAggregator.js';
import { resolveConflicts } from './conflictResolver.js';
import { selectTemplate } from './templateEngine.js';
import { composeAnswer } from './answerComposer.js';
import { validateResponse } from './responseValidator.js';
import { enrichResponse } from './responseEnricher.js';
import { isDebugEnabled, createDebugTrace, buildDebugPayload, formatDebugLog } from './debugMode.js';

/**
 * Feature flag — enables/disables the Answer Intelligence Engine.
 * When disabled, the system falls back to the existing promptOrchestrator pipeline.
 */
const ENGINE_CONFIG = {
  enabled: process.env.ANSWER_INTELLIGENCE_ENABLED !== 'false', // Enabled by default
  enableLogging: true
};

/**
 * Check if the Answer Intelligence Engine is enabled
 */
export function isAnswerIntelligenceEnabled() {
  return ENGINE_CONFIG.enabled;
}

/**
 * Run the full Answer Intelligence pipeline
 * 
 * @param {Object} params
 * @param {Object} params.queryContext - From Query Understanding layer
 * @param {Array} params.docResults - Retrieved document sections (after retrieval + reranking)
 * @param {Array} params.machines - Matching machine records
 * @param {Array} params.logs - Relevant maintenance logs
 * @param {Object} params.stats - { totalMachines, totalLogs }
 * @param {Array} params.conversationHistory - Previous exchanges for context
 * @param {Object} params.debugOptions - { queryParam, sessionFlag } for debug mode
 * @returns {Promise<Object>} Enterprise response with answer, citations, enrichment, debug
 */
export async function generateIntelligentResponse({
  queryContext,
  docResults = [],
  machines = [],
  logs = [],
  stats = {},
  conversationHistory = [],
  debugOptions = {}
}) {
  const startTime = Date.now();
  const debug = isDebugEnabled(debugOptions);
  const trace = debug ? createDebugTrace() : null;

  try {
    // ═══════════════════════════════════════════════════════════════
    // STAGE 1: Evidence Aggregation
    // ═══════════════════════════════════════════════════════════════
    const evidence = aggregateEvidence({
      docResults,
      machines,
      logs,
      queryContext
    });

    if (trace) trace.addStage('evidenceAggregation', evidence.metadata);

    // ═══════════════════════════════════════════════════════════════
    // STAGE 2: Conflict Resolution
    // ═══════════════════════════════════════════════════════════════
    const conflictResult = resolveConflicts(evidence, queryContext);

    if (trace) trace.addStage('conflictResolution', conflictResult.metadata);

    // ═══════════════════════════════════════════════════════════════
    // STAGE 3: Template Selection
    // ═══════════════════════════════════════════════════════════════
    const template = selectTemplate(queryContext, evidence, conflictResult);

    if (trace) trace.addStage('templateSelection', template.metadata);

    // ═══════════════════════════════════════════════════════════════
    // STAGE 4: Enterprise Answer Composition (LLM call)
    // ═══════════════════════════════════════════════════════════════
    const composed = await composeAnswer({
      evidence: conflictResult.resolvedEvidence || evidence,
      template,
      conflictResult,
      queryContext,
      conversationHistory
    });

    if (trace) trace.addStage('answerComposition', composed.metadata);

    // ═══════════════════════════════════════════════════════════════
    // STAGE 5: Response Validation
    // ═══════════════════════════════════════════════════════════════
    const validationResult = validateResponse(
      composed.answer,
      evidence,
      template,
      queryContext
    );

    if (trace) trace.addStage('validation', validationResult.metadata);

    // Use corrected answer if validation produced auto-corrections
    const finalAnswer = validationResult.correctedAnswer || composed.answer;

    // ═══════════════════════════════════════════════════════════════
    // STAGE 6: Response Enrichment
    // ═══════════════════════════════════════════════════════════════
    const enrichment = enrichResponse({
      queryContext,
      evidence,
      validationResult
    });

    if (trace) trace.addStage('enrichment', {
      followUps: enrichment.followUps.length,
      confidence: enrichment.confidence.percentage,
      actions: enrichment.actions.length
    });

    // ═══════════════════════════════════════════════════════════════
    // BUILD FINAL RESPONSE
    // ═══════════════════════════════════════════════════════════════
    const totalMs = Date.now() - startTime;

    // Build debug payload if debug mode is active
    let debugPayload = null;
    if (debug) {
      const finalTrace = trace.finalize({ totalLatencyMs: totalMs });
      debugPayload = buildDebugPayload({
        queryContext,
        retrievalInfo: {
          source: docResults[0]?._retrievalSource || 'hybrid',
          chunksRetrieved: docResults.length,
          chunksAfterRerank: docResults.length,
          chunksAfterCompression: docResults.length
        },
        evidence,
        conflictResult,
        template,
        composerMetadata: composed.metadata,
        validationResult,
        enrichment,
        debugTrace: finalTrace
      });

      // Log to console in dev
      if (ENGINE_CONFIG.enableLogging) {
        console.log(formatDebugLog(debugPayload));
      }
    }

    if (ENGINE_CONFIG.enableLogging) {
      console.log(`[Answer Intelligence] ✓ Complete | Template: ${template.name} | Quality: ${validationResult.score} | Confidence: ${enrichment.confidence.percentage}% | ${totalMs}ms`);
    }

    return {
      // Core response
      answer: finalAnswer,
      citations: composed.citations,

      // Enrichment metadata (for UI rendering)
      followUps: enrichment.followUps,
      confidence: enrichment.confidence,
      actions: enrichment.actions,

      // Pipeline metadata
      metadata: {
        engine: 'answer_intelligence_v1',
        intent: queryContext?.intent,
        templateUsed: template.name,
        evidenceQuality: evidence.quality.level,
        validationScore: validationResult.score,
        confidenceLevel: enrichment.confidence.level,
        totalLatencyMs: totalMs
      },

      // Debug (only populated when debug mode is active)
      debug: debugPayload
    };

  } catch (err) {
    const totalMs = Date.now() - startTime;
    console.error(`[Answer Intelligence] Pipeline error: ${err.message}`, err.stack);

    // Return a graceful fallback — don't crash the entire response
    return {
      answer: null, // Signal caller to use fallback pipeline
      citations: [],
      followUps: [],
      confidence: { percentage: 0, level: 'Error', sources: [], factors: [] },
      actions: [],
      metadata: {
        engine: 'answer_intelligence_v1',
        error: err.message,
        totalLatencyMs: totalMs
      },
      debug: debug ? { error: err.message, stack: err.stack } : null
    };
  }
}

export { ENGINE_CONFIG };
