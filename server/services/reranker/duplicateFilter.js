/**
 * Duplicate Filter
 * Removes near-identical chunks, keeping only the highest scoring version
 */

import { RERANKER_CONFIG } from './config.js';

/**
 * Filter duplicate chunks based on text similarity
 * @param {Array} chunks - Scored chunks (with _rerank field)
 * @returns {Array} Deduplicated chunks
 */
export function filterDuplicates(chunks) {
  if (chunks.length <= 1) return chunks;

  // Sort by score descending so we keep the best version of duplicates
  const sorted = [...chunks].sort((a, b) =>
    (b._rerank?.finalScore || 0) - (a._rerank?.finalScore || 0)
  );

  const kept = [];
  const seenIds = new Set();

  for (const chunk of sorted) {
    // Skip if same chunk ID already kept
    const id = chunk.id || `${chunk.fileName}-${chunk.sectionIndex}`;
    if (seenIds.has(id)) continue;

    // Check text similarity with already kept chunks
    const isDuplicate = kept.some(existing => {
      return textSimilarity(existing.content || '', chunk.content || '') > RERANKER_CONFIG.duplicateThreshold;
    });

    if (!isDuplicate) {
      kept.push(chunk);
      seenIds.add(id);
    }
  }

  // Enforce max-from-same-section diversity
  return enforceSectionDiversity(kept);
}

/**
 * Limit chunks from the same document section
 */
function enforceSectionDiversity(chunks) {
  const sectionCounts = {};
  const result = [];

  for (const chunk of chunks) {
    const sectionKey = `${chunk.fileName}:${chunk.heading}`;
    const count = sectionCounts[sectionKey] || 0;

    if (count < RERANKER_CONFIG.maxFromSameSection) {
      result.push(chunk);
      sectionCounts[sectionKey] = count + 1;
    }
  }

  return result;
}

/**
 * Compute text similarity (Jaccard on word sets)
 */
function textSimilarity(text1, text2) {
  if (!text1 || !text2) return 0;
  const words1 = new Set(text1.toLowerCase().split(/\s+/).filter(w => w.length > 3));
  const words2 = new Set(text2.toLowerCase().split(/\s+/).filter(w => w.length > 3));
  if (words1.size === 0 || words2.size === 0) return 0;

  let intersection = 0;
  for (const w of words1) {
    if (words2.has(w)) intersection++;
  }
  const union = words1.size + words2.size - intersection;
  return union > 0 ? intersection / union : 0;
}
