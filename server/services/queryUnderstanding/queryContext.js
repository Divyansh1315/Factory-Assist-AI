import { INTENTS, QUERY_TYPES } from './config.js';

/**
 * Standard Query Context Object
 * The interface between Query Understanding and Retrieval.
 */
export function createQueryContext(options = {}) {
  return {
    originalQuery: options.originalQuery || '',
    intent: options.intent || INTENTS.GENERAL,
    confidence: options.confidence || 0,
    entities: {
      machines: options.entities?.machines || [],
      machineTypes: options.entities?.machineTypes || [],
      components: options.entities?.components || [],
      failureCategories: options.entities?.failureCategories || [],
      maintenanceType: options.entities?.maintenanceType || null,
      severity: options.entities?.severity || null,
      shift: options.entities?.shift || null,
      dateRange: options.entities?.dateRange || null,
      sopName: options.entities?.sopName || null,
      ...options.entities
    },
    queryType: options.queryType || QUERY_TYPES.SPECIFIC,
    ambiguous: options.ambiguous || false,
    clarificationRequired: options.clarificationRequired || false,
    clarificationMessage: options.clarificationMessage || null,
    clarificationOptions: options.clarificationOptions || [],
    enrichedQuery: options.enrichedQuery || null,
    retrievalConstraints: {
      section: options.retrievalConstraints?.section || null,
      documentType: options.retrievalConstraints?.documentType || null,
      machineFilter: options.retrievalConstraints?.machineFilter || null,
      dateFilter: options.retrievalConstraints?.dateFilter || null,
      ...options.retrievalConstraints
    },
    conversationContext: options.conversationContext || null,
    source: options.source || 'rule_engine', // 'rule_engine' | 'bedrock_parser' | 'cache'
    processingTimeMs: options.processingTimeMs || 0,
    timestamp: new Date().toISOString()
  };
}
