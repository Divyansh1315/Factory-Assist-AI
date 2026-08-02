/**
 * Result Merger
 * Merges results from semantic and keyword search, deduplicates,
 * applies hybrid scoring, and ranks final results
 */

import { HYBRID_CONFIG } from './config.js';

/**
 * Merge, deduplicate, and rank results from both search engines
 * @param {Array} semanticResults - Results from semantic search
 * @param {Array} keywordResults - Results from keyword search
 * @param {Object} queryContext - Query Understanding context
 * @returns {Array} Merged, ranked results
 */
export function mergeResults(semanticResults, keywordResults, queryContext) {
  // 1. Normalize scores to [0, 1] within each result set
  const normSemantic = normalizeScores(semanticResults);
  const normKeyword = normalizeScores(keywordResults);

  // 2. Build combined map (keyed by document section ID)
  const combined = new Map();

  for (const result of normSemantic) {
    const key = result.id || `${result.fileName}-${result.sectionIndex}`;
    combined.set(key, {
      ...result,
      semanticScore: result.score,
      keywordScore: 0,
      metadataScore: computeMetadataScore(result, queryContext),
      _sources: ['semantic']
    });
  }

  for (const result of normKeyword) {
    const key = result.id || `${result.fileName}-${result.sectionIndex}`;
    if (combined.has(key)) {
      // Exists in both — merge scores
      const existing = combined.get(key);
      existing.keywordScore = result.score;
      existing._sources.push('keyword');
    } else {
      combined.set(key, {
        ...result,
        semanticScore: 0,
        keywordScore: result.score,
        metadataScore: computeMetadataScore(result, queryContext),
        _sources: ['keyword']
      });
    }
  }

  // 3. Compute hybrid scores
  const weights = getWeights(queryContext);
  const scored = Array.from(combined.values()).map(item => {
    const hybridScore =
      (item.semanticScore * weights.semantic) +
      (item.keywordScore * weights.keyword) +
      (item.metadataScore * weights.metadata);

    return {
      ...item,
      score: parseFloat(hybridScore.toFixed(4)),
      _hybridDetail: {
        semantic: parseFloat(item.semanticScore.toFixed(3)),
        keyword: parseFloat(item.keywordScore.toFixed(3)),
        metadata: parseFloat(item.metadataScore.toFixed(3)),
        weights
      }
    };
  });

  // 4. Deduplicate near-identical content
  const deduped = deduplicateResults(scored);

  // 5. Sort by hybrid score descending
  deduped.sort((a, b) => b.score - a.score);

  // 6. Return top results
  return deduped.slice(0, HYBRID_CONFIG.maxResults);
}

// ─── Private Helpers ──────────────────────────────────────────────────

/**
 * Normalize scores to [0, 1] within a result set
 */
function normalizeScores(results) {
  if (results.length === 0) return [];
  const maxScore = Math.max(...results.map(r => r.score));
  if (maxScore === 0) return results.map(r => ({ ...r, score: 0 }));
  return results.map(r => ({ ...r, score: r.score / maxScore }));
}

/**
 * Get intent-specific weights or defaults
 */
function getWeights(queryContext) {
  const intent = queryContext?.intent;
  return HYBRID_CONFIG.intentWeights[intent] || HYBRID_CONFIG.weights;
}

/**
 * Compute metadata relevance score (0-1)
 * Applies a penalty when the query specifies a machine type but the chunk
 * comes from a different machine's document.
 */
function computeMetadataScore(result, queryContext) {
  if (!result._metadata || !queryContext) return 0;

  let score = 0;
  const meta = result._metadata;
  const fileNameLower = (result.fileName || '').toLowerCase();

  // Machine type match — with penalty for wrong-document results
  if (queryContext.entities?.machineTypes?.length > 0 && meta?.machine?.type) {
    if (queryContext.entities.machineTypes.some(t =>
      meta.machine.type.toLowerCase().includes(t.toLowerCase())
    )) {
      score += 0.4;
    } else {
      // Chunk belongs to a different machine's SOP — apply negative penalty
      score -= 0.4;
    }
  } else if (queryContext.entities?.machineTypes?.length > 0 && !meta?.machine?.type) {
    // No machine metadata but query specifies one — check filename as fallback
    const knownMachineFiles = ['hydraulic', 'cnc', 'conveyor'];
    const isFromKnownMachineDoc = knownMachineFiles.some(m => fileNameLower.includes(m));
    const matchesQuery = queryContext.entities.machineTypes.some(t =>
      fileNameLower.includes(t.toLowerCase())
    );
    if (isFromKnownMachineDoc && !matchesQuery) {
      score -= 0.4;
    }
  }

  // Section/topic match
  if (queryContext.retrievalConstraints?.section && meta?.maintenance?.section) {
    if (meta.maintenance.section.toLowerCase().includes(
      queryContext.retrievalConstraints.section.toLowerCase()
    )) {
      score += 0.3;
    }
  }

  // Component match
  if (queryContext.entities?.components?.length > 0 && meta?.technical?.components?.length > 0) {
    if (queryContext.entities.components.some(c =>
      meta.technical.components.some(mc => mc.toLowerCase().includes(c.toLowerCase()))
    )) {
      score += 0.2;
    }
  }

  // Document type match
  if (queryContext.retrievalConstraints?.documentType && meta?.document?.type) {
    if (meta.document.type.toLowerCase() === queryContext.retrievalConstraints.documentType.toLowerCase()) {
      score += 0.1;
    }
  }

  return Math.max(Math.min(score, 1.0), 0);
}

/**
 * Remove near-duplicate results based on text overlap
 */
function deduplicateResults(results) {
  const kept = [];

  for (const result of results) {
    const isDuplicate = kept.some(existing => {
      return computeTextOverlap(existing.content, result.content) > HYBRID_CONFIG.deduplicationThreshold;
    });

    if (!isDuplicate) {
      kept.push(result);
    }
  }

  return kept;
}

/**
 * Compute text overlap ratio (Jaccard similarity on word sets)
 */
function computeTextOverlap(text1, text2) {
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
