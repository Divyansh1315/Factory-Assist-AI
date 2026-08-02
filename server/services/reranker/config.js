/**
 * Intelligent Reranking Configuration
 */

export const RERANKER_CONFIG = {
  // Feature flag
  enabled: true,

  // Dynamic Top-K based on query complexity
  topK: {
    simple: 3,      // Single-intent, specific machine
    moderate: 5,    // Multi-aspect, clear intent
    complex: 7,     // Broad or multi-part queries
    default: 4
  },

  // Minimum score to keep a chunk (0-1 normalized)
  minScore: 0.15,

  // Ranking signal weights (sum to 1.0)
  weights: {
    semanticScore: 0.20,    // Original hybrid search score
    intentMatch: 0.20,      // How well chunk matches detected intent
    entityMatch: 0.25,      // Machine/component entity alignment
    contentQuality: 0.15,   // Completeness and usefulness of content
    metadataRelevance: 0.10,// Metadata alignment with query
    diversity: 0.10         // Penalize redundancy, reward variety
  },

  // Intent-specific section boosts
  intentSectionBoosts: {
    emergency_procedure: ['emergency', 'stop', 'loto', 'shutdown'],
    troubleshooting: ['troubleshoot', 'problem', 'corrective', 'fault', 'failure', 'root cause'],
    sop_lookup: ['procedure', 'step', 'instruction', 'process', 'checklist'],
    preventive_maintenance: ['preventive', 'schedule', 'inspection', 'routine', 'daily', 'weekly', 'monthly'],
    startup_shutdown: ['startup', 'shutdown', 'power on', 'power off', 'start up', 'shut down'],
    safety: ['safety', 'precaution', 'ppe', 'loto', 'hazard', 'warning', 'protective'],
    maintenance_history: ['history', 'log', 'record', 'event', 'date'],
    failure_analysis: ['failure', 'common', 'recurring', 'frequency', 'pattern', 'cause'],
    machine_status: ['status', 'running', 'stopped', 'operational'],
    statistics: ['total', 'average', 'count', 'mean', 'summary'],
    recommendation: ['recommend', 'suggest', 'action', 'next step', 'best practice']
  },

  // Content quality indicators (positive)
  qualityIndicators: {
    hasSteps: /\d+[\.\)]\s/,                    // Numbered steps
    hasBullets: /^[-•*]\s/m,                    // Bullet points
    hasTable: /\|.*\|/,                          // Table format
    hasActionableContent: /(press|check|inspect|verify|replace|clean|apply|remove|install)/i,
    hasWarning: /(warning|caution|danger|never|always|must|critical|important)/i,
    minLength: 100                               // Minimum meaningful content length
  },

  // Content quality penalties (negative)
  qualityPenalties: {
    tooShort: 50,          // Content under this many chars
    isHeadingOnly: 20,     // Content under this with heading-like structure
    isMetadata: true,      // Revision, Department, Field/Value type content
    isTableOfContents: true
  },

  // Duplicate detection
  duplicateThreshold: 0.80, // Jaccard similarity to consider duplicate

  // Diversity: max chunks from same document section
  maxFromSameSection: 2,

  // Logging
  enableLogging: true
};
