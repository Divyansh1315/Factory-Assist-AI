/**
 * Answer Composer Configuration
 * All settings adjustable without code changes
 */

export const COMPOSER_CONFIG = {
  // Feature toggles
  executiveSummary: true,
  safetyNotes: true,
  recommendations: true,
  tableGeneration: true,
  followUpQuestions: true,
  sourceAttribution: true,

  // Limits
  maxResponseLength: 4000,   // chars — truncate gracefully if exceeded

  // Formatting preferences
  formatting: {
    headingStyle: 'markdown',  // 'markdown' | 'bold'
    listStyle: 'bullet',      // 'bullet' | 'numbered' | 'auto'
    tableMinRows: 3,          // Only generate table if >= 3 rows
  },

  // Duplicate detection
  duplicateThreshold: 0.85,   // Jaccard similarity to consider duplicate

  // Logging
  enableLogging: true
};
