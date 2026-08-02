/**
 * Enterprise Intelligent Reranking Engine — Main Entry Point
 * 
 * Evaluates, scores, and reorders retrieved chunks before they reach
 * the Prompt Orchestrator. Does NOT modify chunk content.
 * 
 * Integration: Called from documentAssistant.js after Hybrid Search returns results.
 */

import { scoreChunk } from './chunkScorer.js';
import { filterDuplicates } from './duplicateFilter.js';
import { selectTopK } from './topKSelector.js';
import { RERANKER_CONFIG } from './config.js';

/**
 * Rerank retrieved chunks based on multi-signal scoring
 * @param {Array} chunks - Retrieved chunks from Hybrid Search
 * @param {Object} queryContext - From Query Understanding layer
 * @returns {Array} Reranked, filtered, deduplicated chunks
 */
export function rerank(chunks, queryContext) {
  if (!RERANKER_CONFIG.enabled || !chunks || chunks.length === 0) {
    return chunks;
  }

  const startTime = Date.now();
  const initialCount = chunks.length;

  // 1. Score each chunk
  const scored = chunks.map((chunk, index) => ({
    ...chunk,
    _rerank: scoreChunk(chunk, queryContext, index, chunks)
  }));

  // 2. Remove duplicates
  const deduped = filterDuplicates(scored);

  // 3. Filter by minimum score
  const filtered = deduped.filter(c => c._rerank.finalScore >= RERANKER_CONFIG.minScore);

  // 4. Sort by final score descending
  filtered.sort((a, b) => b._rerank.finalScore - a._rerank.finalScore);

  // 5. Select dynamic Top-K
  const selected = selectTopK(filtered, queryContext);

  // 6. Clean internal reranking metadata before returning
  const result = selected.map(({ _rerank, ...chunk }) => ({
    ...chunk,
    score: parseFloat(_rerank.finalScore.toFixed(4))
  }));

  // Log
  if (RERANKER_CONFIG.enableLogging) {
    const elapsed = Date.now() - startTime;
    const removedDupes = initialCount - deduped.length;
    const removedLowScore = deduped.length - filtered.length;
    console.log(`[Reranker] ${initialCount} → ${result.length} chunks | Dupes removed: ${removedDupes} | Low-score removed: ${removedLowScore} | Top score: ${result[0]?.score || 0} | ${elapsed}ms`);
  }

  return result;
}

export { RERANKER_CONFIG } from './config.js';
