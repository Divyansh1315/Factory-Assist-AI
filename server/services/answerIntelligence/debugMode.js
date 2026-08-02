/**
 * Developer Debug Mode — Phase 9
 * 
 * Provides optional detailed pipeline telemetry for developers.
 * When enabled, attaches a debug object to the response containing
 * full pipeline trace information.
 * 
 * Controlled by:
 * - Environment variable: FACTORYASSIST_DEBUG=true
 * - Query parameter: ?debug=true (in API requests)
 * - Session flag (set by developer UI toggle)
 * 
 * Debug data is NEVER sent to regular users.
 * Only appears when explicitly requested via debug flag.
 */

const DEBUG_CONFIG = {
  // Master switch — can be overridden per-request
  enabled: process.env.FACTORYASSIST_DEBUG === 'true',
  // Include full evidence in debug output (can be large)
  includeFullEvidence: false,
  // Include raw LLM prompt/response
  includePrompts: true,
  // Truncate long strings in debug output
  maxStringLength: 500
};

/**
 * Check if debug mode is active for a given request
 * @param {Object} options - { envEnabled, queryParam, sessionFlag }
 * @returns {boolean}
 */
export function isDebugEnabled(options = {}) {
  return DEBUG_CONFIG.enabled || options.queryParam === true || options.sessionFlag === true;
}

/**
 * Create a debug trace collector
 * Call at the start of the pipeline, then add entries as processing proceeds.
 * 
 * @returns {Object} Debug collector with add/finalize methods
 */
export function createDebugTrace() {
  const trace = {
    startTime: Date.now(),
    entries: [],
    timings: {},
    pipelineStages: []
  };

  return {
    /**
     * Record a pipeline stage with timing
     * @param {string} stage - Stage name
     * @param {Object} data - Stage output/metadata
     */
    addStage(stage, data = {}) {
      const entry = {
        stage,
        timestamp: Date.now(),
        elapsedMs: Date.now() - trace.startTime,
        data: sanitizeDebugData(data)
      };
      trace.entries.push(entry);
      trace.pipelineStages.push(stage);
      trace.timings[stage] = entry.elapsedMs;
    },

    /**
     * Record timing for a specific operation
     * @param {string} operation - Operation name
     * @param {number} durationMs - Duration in milliseconds
     */
    addTiming(operation, durationMs) {
      trace.timings[operation] = durationMs;
    },

    /**
     * Finalize the trace and produce the debug output object
     * @param {Object} finalData - Final response metadata
     * @returns {Object} Complete debug trace
     */
    finalize(finalData = {}) {
      const totalMs = Date.now() - trace.startTime;

      return {
        pipeline: {
          stages: trace.pipelineStages,
          totalDurationMs: totalMs,
          timings: trace.timings
        },
        stages: trace.entries,
        summary: {
          ...finalData,
          totalLatencyMs: totalMs
        }
      };
    }
  };
}

/**
 * Build the complete debug payload for a response
 * 
 * @param {Object} params - All pipeline intermediate results
 * @param {Object} params.queryContext - Query Understanding output
 * @param {Object} params.retrievalInfo - Retrieval metadata (chunks count, source, timing)
 * @param {Object} params.evidence - Evidence Aggregator output
 * @param {Object} params.conflictResult - Conflict Resolver output
 * @param {Object} params.template - Template Engine output
 * @param {Object} params.composerMetadata - Answer Composer metadata
 * @param {Object} params.validationResult - Response Validator output
 * @param {Object} params.enrichment - Response Enricher output
 * @param {Object} params.debugTrace - Timing trace from createDebugTrace()
 * @returns {Object} Debug payload for API response
 */
export function buildDebugPayload({
  queryContext,
  retrievalInfo,
  evidence,
  conflictResult,
  template,
  composerMetadata,
  validationResult,
  enrichment,
  debugTrace
}) {
  return {
    // Query Understanding
    queryUnderstanding: {
      intent: queryContext?.intent,
      confidence: queryContext?.confidence,
      entities: queryContext?.entities,
      enrichedQuery: queryContext?.enrichedQuery,
      retrievalConstraints: queryContext?.retrievalConstraints,
      source: queryContext?.source,
      processingTimeMs: queryContext?.processingTimeMs
    },

    // Retrieval
    retrieval: {
      source: retrievalInfo?.source || 'unknown',
      chunksRetrieved: retrievalInfo?.chunksRetrieved || 0,
      chunksAfterRerank: retrievalInfo?.chunksAfterRerank || 0,
      chunksAfterCompression: retrievalInfo?.chunksAfterCompression || 0,
      retrievalTimeMs: retrievalInfo?.retrievalTimeMs || 0
    },

    // Evidence Aggregation
    evidenceAggregation: {
      totalChunks: evidence?.metadata?.totalChunks,
      uniqueEvidence: evidence?.metadata?.uniqueEvidence,
      duplicatesRemoved: evidence?.metadata?.duplicatesRemoved,
      topicsIdentified: evidence?.metadata?.topicsIdentified,
      topics: evidence?.topics ? Object.keys(evidence.topics) : [],
      warningsFound: evidence?.metadata?.warningsFound,
      proceduresExtracted: evidence?.procedures?.length || 0,
      qualityScore: evidence?.quality?.score,
      qualityLevel: evidence?.quality?.level,
      qualityFactors: evidence?.quality?.factors,
      processingTimeMs: evidence?.metadata?.processingTimeMs
    },

    // Conflict Resolution
    conflictResolution: {
      hasConflicts: conflictResult?.hasConflicts || false,
      conflictsDetected: conflictResult?.metadata?.conflictsDetected || 0,
      conflictTypes: conflictResult?.metadata?.conflictTypes || [],
      resolutions: conflictResult?.resolutions?.map(r => ({
        type: r.conflict?.type,
        strategy: r.strategy,
        explanation: r.explanation
      })) || [],
      processingTimeMs: conflictResult?.metadata?.processingTimeMs
    },

    // Template Selection
    templateSelection: {
      templateName: template?.name,
      intent: template?.intent,
      totalSections: template?.metadata?.totalSections,
      requiredSections: template?.metadata?.requiredSections,
      optionalSections: template?.metadata?.optionalSections,
      style: template?.style
    },

    // Answer Composition
    answerComposition: {
      templateUsed: composerMetadata?.templateUsed,
      evidenceItems: composerMetadata?.evidenceItems,
      conflictsNoted: composerMetadata?.conflictsNoted,
      responseChars: composerMetadata?.responseChars,
      latencyMs: composerMetadata?.latencyMs
    },

    // Validation
    validation: {
      valid: validationResult?.valid,
      score: validationResult?.score,
      issuesFound: validationResult?.metadata?.issuesFound,
      criticalIssues: validationResult?.metadata?.criticalIssues,
      issues: validationResult?.issues?.map(i => ({
        type: i.type,
        severity: i.severity,
        message: i.message
      })),
      autoCorrections: validationResult?.metadata?.autoCorrections,
      processingTimeMs: validationResult?.metadata?.processingTimeMs
    },

    // Enrichment
    enrichment: {
      followUpCount: enrichment?.followUps?.length || 0,
      confidencePercentage: enrichment?.confidence?.percentage,
      confidenceLevel: enrichment?.confidence?.level,
      actionsGenerated: enrichment?.actions?.length || 0
    },

    // Pipeline timing
    pipeline: debugTrace || null
  };
}

/**
 * Format debug output for console logging (condensed)
 * 
 * @param {Object} debugPayload - Full debug payload
 * @returns {string} Formatted log string
 */
export function formatDebugLog(debugPayload) {
  const lines = [];
  lines.push('╔══════════════════════════════════════════════════════╗');
  lines.push('║        ANSWER INTELLIGENCE — DEBUG TRACE            ║');
  lines.push('╚══════════════════════════════════════════════════════╝');

  // Query Understanding
  const qu = debugPayload.queryUnderstanding;
  lines.push(`┌─ Query Understanding ─────────────────────────────────`);
  lines.push(`│  Intent: ${qu.intent} (confidence: ${qu.confidence})`);
  lines.push(`│  Entities: machines=${(qu.entities?.machines || []).length}, types=${(qu.entities?.machineTypes || []).length}, components=${(qu.entities?.components || []).length}`);
  lines.push(`│  Source: ${qu.source} | ${qu.processingTimeMs}ms`);

  // Retrieval
  const ret = debugPayload.retrieval;
  lines.push(`├─ Retrieval ────────────────────────────────────────────`);
  lines.push(`│  Source: ${ret.source} | ${ret.chunksRetrieved} → ${ret.chunksAfterRerank} → ${ret.chunksAfterCompression} chunks`);
  lines.push(`│  Time: ${ret.retrievalTimeMs}ms`);

  // Evidence
  const ev = debugPayload.evidenceAggregation;
  lines.push(`├─ Evidence Aggregation ─────────────────────────────────`);
  lines.push(`│  ${ev.totalChunks} chunks → ${ev.uniqueEvidence} unique | Dupes removed: ${ev.duplicatesRemoved}`);
  lines.push(`│  Topics: [${(ev.topics || []).join(', ')}] | Warnings: ${ev.warningsFound} | Procedures: ${ev.proceduresExtracted}`);
  lines.push(`│  Quality: ${ev.qualityLevel} (${ev.qualityScore}) | ${ev.processingTimeMs}ms`);

  // Conflicts
  const cr = debugPayload.conflictResolution;
  lines.push(`├─ Conflict Resolution ─────────────────────────────────`);
  lines.push(`│  Conflicts: ${cr.conflictsDetected} ${cr.hasConflicts ? `[${cr.conflictTypes.join(', ')}]` : '(none)'} | ${cr.processingTimeMs}ms`);

  // Template
  const tp = debugPayload.templateSelection;
  lines.push(`├─ Template ────────────────────────────────────────────`);
  lines.push(`│  ${tp.templateName} | Sections: ${tp.totalSections} (${tp.requiredSections} required)`);

  // Composition
  const ac = debugPayload.answerComposition;
  lines.push(`├─ Answer Composition ──────────────────────────────────`);
  lines.push(`│  Evidence items: ${ac.evidenceItems} | Response: ${ac.responseChars} chars | ${ac.latencyMs}ms`);

  // Validation
  const val = debugPayload.validation;
  lines.push(`├─ Validation ──────────────────────────────────────────`);
  lines.push(`│  ${val.valid ? '✓ PASS' : '✗ FAIL'} (score: ${val.score}) | Issues: ${val.issuesFound} (${val.criticalIssues} critical)`);

  // Enrichment
  const en = debugPayload.enrichment;
  lines.push(`├─ Enrichment ──────────────────────────────────────────`);
  lines.push(`│  Follow-ups: ${en.followUpCount} | Confidence: ${en.confidencePercentage}% (${en.confidenceLevel}) | Actions: ${en.actionsGenerated}`);

  // Total timing
  const totalMs = debugPayload.pipeline?.summary?.totalLatencyMs || ac.latencyMs || '?';
  lines.push(`└─ Total Pipeline: ${totalMs}ms ────────────────────────`);

  return lines.join('\n');
}

// ─── Utility ────────────────────────────────────────────────────────────

/**
 * Sanitize data for debug output (truncate long strings, remove circular refs)
 */
function sanitizeDebugData(data) {
  if (!data) return data;

  try {
    const serialized = JSON.stringify(data, (key, value) => {
      if (typeof value === 'string' && value.length > DEBUG_CONFIG.maxStringLength) {
        return value.substring(0, DEBUG_CONFIG.maxStringLength) + `... [truncated, ${value.length} chars total]`;
      }
      return value;
    });
    return JSON.parse(serialized);
  } catch {
    return { error: 'Could not serialize debug data' };
  }
}

export { DEBUG_CONFIG };
