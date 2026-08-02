/**
 * Hybrid Search Engine — Main Entry Point
 * 
 * Executes Semantic + Keyword search in parallel, merges results,
 * deduplicates, and returns ranked candidates.
 * 
 * Integrates into documentAssistant.searchDocuments() as a drop-in enhancement.
 */

import { semanticSearch } from './semanticSearch.js';
import { keywordSearch } from './keywordSearch.js';
import { mergeResults } from './resultMerger.js';
import { HYBRID_CONFIG } from './config.js';

/**
 * Execute hybrid search combining semantic and keyword retrieval
 * @param {string} query - User query
 * @param {Array} candidates - Pre-filtered documents (from metadata layer)
 * @param {Object} queryContext - From Query Understanding layer
 * @returns {Array} Top-ranked results with hybrid scores
 */
export function hybridSearch(query, candidates, queryContext) {
  if (!HYBRID_CONFIG.enabled || !query || candidates.length === 0) {
    return null; // Return null to signal fallback to original search
  }

  const startTime = Date.now();

  // Execute both search engines (parallel in concept — synchronous for simplicity)
  const semanticResults = semanticSearch(query, candidates, queryContext);
  const keywordResults = keywordSearch(query, candidates, queryContext);

  // Merge, deduplicate, and rank
  const merged = mergeResults(semanticResults, keywordResults, queryContext);

  // Log results
  if (HYBRID_CONFIG.enableLogging) {
    const elapsed = Date.now() - startTime;
    const dualHits = merged.filter(r => r._sources?.length > 1).length;
    console.log(`[Hybrid Search] Semantic: ${semanticResults.length} | Keyword: ${keywordResults.length} | Merged: ${merged.length} | Dual-source: ${dualHits} | ${elapsed}ms`);
  }

  // Clean internal fields before returning
  return merged.map(({ id, fileName, heading, content, sectionIndex, score, _metadata }) => ({
    id,
    fileName,
    heading,
    content,
    sectionIndex,
    score: parseFloat(score.toFixed(2)),
    _metadata
  }));
}

export { HYBRID_CONFIG } from './config.js';
