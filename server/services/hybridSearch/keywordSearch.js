/**
 * Keyword Search Engine (BM25-inspired)
 * Optimized for exact technical matches: error codes, machine IDs, SOP numbers,
 * component names, and maintenance terminology.
 */

import { HYBRID_CONFIG } from './config.js';

// BM25 parameters
const K1 = 1.2;
const B = 0.75;

/**
 * Execute keyword search on candidate documents
 * @param {string} query - Search query
 * @param {Array} candidates - Pre-filtered document sections
 * @param {Object} queryContext - Query Understanding context
 * @returns {Array<{ section, score, source }>} Scored results
 */
export function keywordSearch(query, candidates, queryContext) {
  if (!query || candidates.length === 0) return [];

  const queryTerms = tokenize(query);
  if (queryTerms.length === 0) return [];

  // Compute corpus statistics for BM25
  const avgDocLength = candidates.reduce((sum, doc) => {
    return sum + tokenize(`${doc.heading} ${doc.content}`).length;
  }, 0) / (candidates.length || 1);

  // Compute IDF for each query term
  const idfScores = {};
  for (const term of queryTerms) {
    const docsContaining = candidates.filter(doc => {
      const text = `${doc.heading} ${doc.content}`.toLowerCase();
      return text.includes(term);
    }).length;
    // IDF formula: log((N - df + 0.5) / (df + 0.5))
    idfScores[term] = Math.log((candidates.length - docsContaining + 0.5) / (docsContaining + 0.5) + 1);
  }

  // Score each document
  const results = candidates.map(section => {
    const docText = `${section.heading} ${section.content}`.toLowerCase();
    const docTerms = tokenize(docText);
    const docLength = docTerms.length;

    let bm25Score = 0;

    for (const term of queryTerms) {
      const tf = docTerms.filter(t => t === term || t.includes(term)).length;
      const idf = idfScores[term] || 0;

      // BM25 TF component
      const tfNorm = (tf * (K1 + 1)) / (tf + K1 * (1 - B + B * (docLength / avgDocLength)));
      bm25Score += idf * tfNorm;
    }

    // Apply boosts
    const boostMultiplier = calculateBoosts(query, section, queryContext);
    const finalScore = bm25Score * boostMultiplier;

    return {
      ...section,
      score: parseFloat(finalScore.toFixed(4)),
      _searchSource: 'keyword'
    };
  });

  return results
    .filter(r => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, HYBRID_CONFIG.keywordTopK);
}

/**
 * Calculate boost multipliers based on exact matches
 */
function calculateBoosts(query, section, queryContext) {
  const queryLower = query.toLowerCase();
  const headingLower = (section.heading || '').toLowerCase();
  const contentLower = (section.content || '').toLowerCase();
  const fullText = `${headingLower} ${contentLower}`;
  const boosts = HYBRID_CONFIG.boosts;
  let multiplier = 1.0;

  // Exact phrase match in content
  if (fullText.includes(queryLower)) {
    multiplier *= boosts.exactMatch;
  }

  // Heading match
  const queryWords = queryLower.split(/\s+/).filter(w => w.length > 3);
  const headingMatchCount = queryWords.filter(w => headingLower.includes(w)).length;
  if (headingMatchCount >= 2) {
    multiplier *= boosts.headingMatch;
  }

  // Machine name match
  if (queryContext?.entities?.machines?.length > 0) {
    const machineMatched = queryContext.entities.machines.some(m =>
      fullText.includes(m.toLowerCase())
    );
    if (machineMatched) multiplier *= boosts.machineNameMatch;
  }

  // Machine type match in filename
  if (queryContext?.entities?.machineTypes?.length > 0) {
    const fileName = (section.fileName || '').toLowerCase();
    const typeMatched = queryContext.entities.machineTypes.some(t =>
      fileName.includes(t.toLowerCase().split(' ')[0])
    );
    if (typeMatched) multiplier *= boosts.sopTitleMatch;
  }

  // Error code match (patterns like E001, ERR-xxx, ALARM-xxx)
  const errorCodes = queryLower.match(/[a-z]{1,4}[-_]?\d{2,4}/gi);
  if (errorCodes && errorCodes.some(code => fullText.includes(code))) {
    multiplier *= boosts.errorCodeMatch;
  }

  // Component match
  if (queryContext?.entities?.components?.length > 0) {
    const compMatched = queryContext.entities.components.some(c =>
      fullText.includes(c.toLowerCase())
    );
    if (compMatched) multiplier *= boosts.componentMatch;
  }

  return multiplier;
}

/**
 * Tokenize text into terms (lowercased, filtered)
 */
function tokenize(text) {
  return text.toLowerCase()
    .split(/[\s\-_.,;:!?()[\]{}'"]+/)
    .filter(t => t.length > 2)
    .filter(t => !STOP_WORDS.has(t));
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can', 'has',
  'her', 'was', 'one', 'our', 'out', 'with', 'they', 'been', 'have', 'that',
  'this', 'will', 'each', 'make', 'from', 'them', 'than', 'into', 'some',
  'what', 'when', 'where', 'which', 'their', 'there', 'these', 'those',
  'about', 'would', 'could', 'should', 'does', 'also', 'just', 'more'
]);
