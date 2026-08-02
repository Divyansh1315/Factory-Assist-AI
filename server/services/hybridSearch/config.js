/**
 * Hybrid Search Configuration
 */

export const HYBRID_CONFIG = {
  // Feature flag
  enabled: true,

  // Search weights (must sum to 1.0)
  weights: {
    semantic: 0.55,   // Semantic/TF-IDF similarity
    keyword: 0.35,    // Exact keyword matching (BM25-style)
    metadata: 0.10    // Metadata relevance boost
  },

  // Intent-specific weight overrides
  intentWeights: {
    sop_lookup:             { semantic: 0.50, keyword: 0.40, metadata: 0.10 },
    troubleshooting:        { semantic: 0.50, keyword: 0.35, metadata: 0.15 },
    emergency_procedure:    { semantic: 0.40, keyword: 0.45, metadata: 0.15 },
    maintenance_history:    { semantic: 0.60, keyword: 0.30, metadata: 0.10 },
    machine_status:         { semantic: 0.60, keyword: 0.30, metadata: 0.10 },
    statistics:             { semantic: 0.60, keyword: 0.30, metadata: 0.10 },
    preventive_maintenance: { semantic: 0.45, keyword: 0.40, metadata: 0.15 },
    startup_shutdown:       { semantic: 0.40, keyword: 0.45, metadata: 0.15 },
    safety:                 { semantic: 0.45, keyword: 0.40, metadata: 0.15 },
    failure_analysis:       { semantic: 0.55, keyword: 0.35, metadata: 0.10 },
    recommendation:         { semantic: 0.60, keyword: 0.30, metadata: 0.10 },
    general:                { semantic: 0.55, keyword: 0.35, metadata: 0.10 }
  },

  // Boosting multipliers
  boosts: {
    exactMatch: 2.0,        // Full query phrase found in content
    headingMatch: 1.8,      // Query terms found in heading
    machineNameMatch: 1.5,  // Machine name exact match
    sopTitleMatch: 1.6,     // SOP title match
    errorCodeMatch: 2.5,    // Error/alarm code match
    componentMatch: 1.3     // Component name match
  },

  // Retrieval limits
  maxResults: 5,
  semanticTopK: 8,   // Over-retrieve then merge
  keywordTopK: 8,

  // Dedup threshold (cosine-like text overlap ratio to consider duplicate)
  deduplicationThreshold: 0.75,

  // Logging
  enableLogging: true
};
