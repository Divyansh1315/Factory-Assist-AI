/**
 * Metadata-Aware Retrieval — Main Entry Point
 * 
 * Narrows the document search space using metadata filters before
 * the existing keyword search runs. Does NOT replace vector/keyword search.
 * 
 * Integration point: called from documentAssistant.js before scoring.
 */

import { filterByMetadata } from './metadataFilter.js';
import { enrichDocumentsWithMetadata } from './metadataExtractor.js';
import { METADATA_FILTERING_ENABLED } from './config.js';

/**
 * Enrich documents with metadata at ingestion time
 * @param {Array} documents - Raw parsed document sections
 * @returns {Array} Documents with _metadata field
 */
export function enrichDocuments(documents) {
  if (!METADATA_FILTERING_ENABLED) return documents;
  const enriched = enrichDocumentsWithMetadata(documents);
  console.log(`[Metadata Retrieval] Enriched ${enriched.length} documents with metadata`);
  return enriched;
}

/**
 * Filter documents by metadata before keyword search
 * @param {Array} documents - All indexed documents (with _metadata)
 * @param {Object} queryContext - From Query Understanding layer
 * @returns {Array} Filtered candidate documents
 */
export function getFilteredCandidates(documents, queryContext) {
  if (!METADATA_FILTERING_ENABLED || !queryContext) {
    return documents;
  }

  const { candidates } = filterByMetadata(documents, queryContext);
  return candidates;
}

export { enrichDocumentsWithMetadata } from './metadataExtractor.js';
export { filterByMetadata } from './metadataFilter.js';
