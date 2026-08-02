/**
 * Dynamic Top-K Selector
 * Determines how many chunks to return based on query complexity
 */

import { RERANKER_CONFIG } from './config.js';

/**
 * Select the appropriate number of top chunks based on query complexity
 * @param {Array} rankedChunks - Scored and sorted chunks
 * @param {Object} queryContext - Query Understanding context
 * @returns {Array} Top-K selected chunks
 */
export function selectTopK(rankedChunks, queryContext) {
  const k = determineK(queryContext);
  return rankedChunks.slice(0, k);
}

/**
 * Determine the optimal K based on query type and complexity
 */
function determineK(queryContext) {
  if (!queryContext) return RERANKER_CONFIG.topK.default;

  const { queryType, intent, entities } = queryContext;
  const topK = RERANKER_CONFIG.topK;

  // Multi-part or broad queries need more context
  if (queryType === 'multi_part' || queryType === 'broad') {
    return topK.complex;
  }

  // Follow-up questions are typically focused
  if (queryType === 'follow_up') {
    return topK.simple;
  }

  // Simple, specific queries with clear entity
  if (queryType === 'specific' && (entities?.machines?.length > 0 || entities?.machineTypes?.length > 0)) {
    // Emergency/safety — need complete info
    if (intent === 'emergency_procedure' || intent === 'safety') {
      return topK.moderate;
    }
    return topK.simple;
  }

  // Statistics and status queries need minimal context
  if (intent === 'statistics' || intent === 'machine_status') {
    return topK.simple;
  }

  // Maintenance history, failure analysis — may need more
  if (intent === 'maintenance_history' || intent === 'failure_analysis') {
    return topK.moderate;
  }

  // SOP and preventive maintenance — moderate
  if (intent === 'sop_lookup' || intent === 'preventive_maintenance') {
    return topK.moderate;
  }

  return topK.default;
}
