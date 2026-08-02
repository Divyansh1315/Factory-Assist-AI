/**
 * Prompt Orchestrator Configuration
 * All settings configurable without code changes
 */

export const ORCHESTRATOR_CONFIG = {
  // Context limits
  maxContextChars: 12000,
  maxRetrievedDocs: 5,
  maxLogsInContext: 15,

  // Response settings
  responseVerbosity: 'balanced', // 'concise' | 'balanced' | 'detailed'
  outputStyle: 'professional',  // 'professional' | 'casual' | 'technical'
  tablePreference: 'when_useful', // 'always' | 'when_useful' | 'never'

  // Features
  followUpQuestions: true,
  followUpCount: 3,
  sourceAttribution: true,
  safetyReminders: true,
  confidenceHandling: true,
  lowConfidenceThreshold: 0.5,

  // Logging
  enableLogging: true
};
