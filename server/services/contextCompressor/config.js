/**
 * Context Compression Configuration
 */

export const COMPRESSOR_CONFIG = {
  // Feature flag
  enabled: true,

  // Token limits (1 token ≈ 4 chars)
  maxContextTokens: 3000,   // Max tokens to send as context to Bedrock
  maxContextChars: 12000,   // Approximate char limit (maxTokens * 4)

  // Duplicate detection
  duplicateThreshold: 0.80,        // Jaccard similarity to consider duplicate line
  sentenceDuplicateThreshold: 0.85, // Threshold for sentence-level dedup

  // Semantic compression
  semanticSimilarityThreshold: 0.75, // Merge if sentences are this similar

  // Heading cleanup
  removeDocumentTitles: true,
  removeRevisionInfo: true,
  removeNavigationText: true,
  removeEmptySections: true,

  // Intent-aware trimming
  intentTrimming: {
    emergency_procedure: {
      keep: ['emergency', 'stop', 'loto', 'lock', 'safety', 'power', 'disconnect', 'inform', 'record'],
      remove: ['schedule', 'lubrication', 'coolant', 'calibration', 'introduction', 'scope']
    },
    troubleshooting: {
      keep: ['problem', 'cause', 'action', 'fault', 'failure', 'repair', 'corrective', 'symptom', 'solution'],
      remove: ['introduction', 'scope', 'schedule', 'startup']
    },
    sop_lookup: {
      keep: ['procedure', 'step', 'safety', 'tool', 'warning', 'note', 'caution', 'check', 'verify'],
      remove: ['revision', 'department', 'document number']
    },
    preventive_maintenance: {
      keep: ['preventive', 'schedule', 'daily', 'weekly', 'monthly', 'quarterly', 'annual', 'inspection', 'check'],
      remove: ['emergency', 'troubleshoot', 'introduction']
    },
    startup_shutdown: {
      keep: ['startup', 'shutdown', 'power', 'switch', 'home', 'verify', 'check', 'cycle'],
      remove: ['troubleshoot', 'schedule', 'calibration', 'introduction']
    },
    safety: {
      keep: ['safety', 'ppe', 'loto', 'lock', 'hazard', 'warning', 'never', 'always', 'protective', 'danger'],
      remove: ['schedule', 'calibration', 'lubrication', 'introduction']
    }
  },

  // Compression level: 'light' | 'moderate' | 'aggressive'
  compressionLevel: 'moderate',

  // Logging
  enableLogging: true
};
