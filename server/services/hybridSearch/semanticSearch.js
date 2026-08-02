/**
 * Semantic Search Engine
 * TF-IDF inspired semantic similarity scoring
 * Wraps the existing relevance scoring from documentAssistant.js
 */

import { getRelevanceScore } from '../documentAssistant.js';
import { HYBRID_CONFIG } from './config.js';

/**
 * Execute semantic search on candidate documents
 * Uses the existing TF-based relevance scoring (enhanced)
 * @param {string} query - Search query
 * @param {Array} candidates - Pre-filtered document sections
 * @param {Object} queryContext - Query Understanding context
 * @returns {Array<{ section, score, source }>} Scored results
 */
export function semanticSearch(query, candidates, queryContext) {
  if (!query || candidates.length === 0) return [];

  const results = candidates.map(section => {
    // Use existing relevance scoring
    const baseScore = getRelevanceScore(query, section);

    // Additional semantic similarity via n-gram overlap
    const ngramBoost = computeNgramSimilarity(query, section);
    const finalScore = baseScore + (ngramBoost * 2);

    return {
      ...section,
      score: parseFloat(finalScore.toFixed(4)),
      _searchSource: 'semantic'
    };
  });

  return results
    .filter(r => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, HYBRID_CONFIG.semanticTopK);
}

/**
 * Compute bigram overlap similarity (pseudo-semantic)
 * Captures phrase-level similarity that single-term TF misses
 */
function computeNgramSimilarity(query, section) {
  const queryBigrams = getBigrams(query.toLowerCase());
  if (queryBigrams.length === 0) return 0;

  const sectionText = `${section.heading} ${section.content}`.toLowerCase();
  const sectionBigrams = new Set(getBigrams(sectionText));

  const matchCount = queryBigrams.filter(bg => sectionBigrams.has(bg)).length;
  return matchCount / queryBigrams.length; // Ratio of bigrams matched
}

/**
 * Generate bigrams from text
 */
function getBigrams(text) {
  const words = text.split(/\s+/).filter(w => w.length > 2);
  const bigrams = [];
  for (let i = 0; i < words.length - 1; i++) {
    bigrams.push(`${words[i]} ${words[i + 1]}`);
  }
  return bigrams;
}
