/**
 * Chunk Scoring Engine
 * Evaluates each chunk across multiple ranking signals
 */

import { RERANKER_CONFIG } from './config.js';

/**
 * Score a single chunk based on multiple signals
 * @param {Object} chunk - Retrieved document chunk
 * @param {Object} queryContext - Query Understanding context
 * @param {number} position - Original retrieval position
 * @param {Array} allChunks - All chunks (for diversity calculation)
 * @returns {Object} Scoring breakdown and final score
 */
export function scoreChunk(chunk, queryContext, position, allChunks) {
  const weights = RERANKER_CONFIG.weights;

  // Signal 1: Original search score (normalized to 0-1)
  const semanticScore = normalizeScore(chunk.score || 0, allChunks);

  // Signal 2: Intent match
  const intentMatch = computeIntentMatch(chunk, queryContext);

  // Signal 3: Entity match
  const entityMatch = computeEntityMatch(chunk, queryContext);

  // Signal 4: Content quality
  const contentQuality = evaluateContentQuality(chunk);

  // Signal 5: Metadata relevance
  const metadataRelevance = computeMetadataRelevance(chunk, queryContext);

  // Signal 6: Diversity (penalize chunks too similar to higher-ranked ones)
  const diversity = computeDiversity(chunk, position, allChunks);

  // Weighted final score
  const finalScore =
    (semanticScore * weights.semanticScore) +
    (intentMatch * weights.intentMatch) +
    (entityMatch * weights.entityMatch) +
    (contentQuality * weights.contentQuality) +
    (metadataRelevance * weights.metadataRelevance) +
    (diversity * weights.diversity);

  return {
    finalScore: Math.min(Math.max(finalScore, 0), 1),
    signals: {
      semanticScore: parseFloat(semanticScore.toFixed(3)),
      intentMatch: parseFloat(intentMatch.toFixed(3)),
      entityMatch: parseFloat(entityMatch.toFixed(3)),
      contentQuality: parseFloat(contentQuality.toFixed(3)),
      metadataRelevance: parseFloat(metadataRelevance.toFixed(3)),
      diversity: parseFloat(diversity.toFixed(3))
    }
  };
}

// ─── Signal Computation Functions ─────────────────────────────────────

/**
 * Normalize original search score to [0, 1]
 */
function normalizeScore(score, allChunks) {
  const maxScore = Math.max(...allChunks.map(c => c.score || 0), 1);
  return score / maxScore;
}

/**
 * How well does this chunk's content match the detected intent?
 */
function computeIntentMatch(chunk, queryContext) {
  const intent = queryContext?.intent;
  if (!intent) return 0.5;

  const boostKeywords = RERANKER_CONFIG.intentSectionBoosts[intent] || [];
  if (boostKeywords.length === 0) return 0.5;

  const chunkText = `${chunk.heading || ''} ${chunk.content || ''}`.toLowerCase();
  const headingLower = (chunk.heading || '').toLowerCase();

  let matchCount = 0;
  let headingMatch = false;

  for (const keyword of boostKeywords) {
    if (chunkText.includes(keyword)) matchCount++;
    if (headingLower.includes(keyword)) headingMatch = true;
  }

  const ratio = matchCount / boostKeywords.length;
  // Heading match is a strong signal
  const score = headingMatch ? Math.min(ratio + 0.4, 1.0) : ratio;

  return score;
}

/**
 * Do the chunk's entities match query entities?
 * Applies a hard penalty when the query specifies a machine type but the chunk
 * belongs to a different machine's document.
 */
function computeEntityMatch(chunk, queryContext) {
  if (!queryContext?.entities) return 0.5;

  const chunkText = `${chunk.heading || ''} ${chunk.content || ''} ${chunk.fileName || ''}`.toLowerCase();
  const fileNameLower = (chunk.fileName || '').toLowerCase();
  let matches = 0;
  let total = 0;

  // Machine type match — with hard penalty for wrong-document results
  if (queryContext.entities.machineTypes?.length > 0) {
    total++;
    const machineTypeMatched = queryContext.entities.machineTypes.some(t => chunkText.includes(t.toLowerCase()));
    if (machineTypeMatched) {
      matches++;
    } else {
      // Hard penalty: chunk comes from a different machine's SOP document
      // Check if the file belongs to a known but non-matching machine type
      const knownMachineFiles = ['hydraulic', 'cnc', 'conveyor'];
      const isFromKnownMachineDoc = knownMachineFiles.some(m => fileNameLower.includes(m));
      if (isFromKnownMachineDoc) {
        // This chunk is from a specific machine's SOP but doesn't match the query's machine
        return 0.0; // Hard zero — wrong document entirely
      }
    }
  }

  // Component match
  if (queryContext.entities.components?.length > 0) {
    total++;
    if (queryContext.entities.components.some(c => chunkText.includes(c.toLowerCase()))) {
      matches++;
    }
  }

  // Machine name match
  if (queryContext.entities.machines?.length > 0) {
    total++;
    if (queryContext.entities.machines.some(m => chunkText.includes(m.toLowerCase()))) {
      matches++;
    }
  }

  if (total === 0) return 0.5;
  return matches / total;
}

/**
 * Evaluate content quality and usefulness
 */
function evaluateContentQuality(chunk) {
  const content = chunk.content || '';
  const heading = chunk.heading || '';
  let score = 0.5; // Baseline

  // Positive signals
  const qi = RERANKER_CONFIG.qualityIndicators;

  if (qi.hasSteps.test(content)) score += 0.15;      // Has numbered steps
  if (qi.hasBullets.test(content)) score += 0.10;    // Has bullet points
  if (qi.hasTable.test(content)) score += 0.10;      // Has table data
  if (qi.hasActionableContent.test(content)) score += 0.15; // Actionable verbs
  if (qi.hasWarning.test(content)) score += 0.05;    // Safety content
  if (content.length >= qi.minLength) score += 0.10; // Sufficient length

  // Negative signals
  const qp = RERANKER_CONFIG.qualityPenalties;

  if (content.length < qp.tooShort) score -= 0.3;   // Too short
  if (content.length < qp.isHeadingOnly) score -= 0.4; // Basically just a heading

  // Metadata/boilerplate detection
  const metadataPatterns = /^(revision|department|document number|prepared by|approved by|effective date|field|value)/i;
  if (metadataPatterns.test(heading) || metadataPatterns.test(content.substring(0, 50))) {
    score -= 0.5;
  }

  // Table of contents detection
  if (content.split('\n').length > 5 && content.split('\n').every(l => l.trim().length < 40)) {
    score -= 0.3;
  }

  return Math.min(Math.max(score, 0), 1);
}

/**
 * How well does chunk metadata align with query constraints?
 */
function computeMetadataRelevance(chunk, queryContext) {
  if (!chunk._metadata || !queryContext?.retrievalConstraints) return 0.5;

  let score = 0.5;
  const constraints = queryContext.retrievalConstraints;
  const meta = chunk._metadata;

  // Document type match
  if (constraints.documentType && meta?.document?.type) {
    if (meta.document.type.toLowerCase() === constraints.documentType.toLowerCase()) {
      score += 0.2;
    }
  }

  // Section match
  if (constraints.section && meta?.maintenance?.section) {
    if (meta.maintenance.section.toLowerCase().includes(constraints.section.toLowerCase())) {
      score += 0.3;
    }
  }

  // Machine filter match
  if (constraints.machineFilter && meta?.machine?.type) {
    const machineMatched = constraints.machineFilter.some(f =>
      meta.machine.type.toLowerCase().includes(f.toLowerCase())
    );
    if (machineMatched) score += 0.2;
  }

  return Math.min(score, 1);
}

/**
 * Diversity signal — penalize chunks too similar to earlier/higher-scored chunks
 */
function computeDiversity(chunk, position, allChunks) {
  if (position === 0) return 1.0; // First chunk always gets full diversity score

  const chunkWords = new Set((chunk.content || '').toLowerCase().split(/\s+/).filter(w => w.length > 3));

  // Check similarity with previous chunks
  let maxSimilarity = 0;
  for (let i = 0; i < position; i++) {
    const otherWords = new Set((allChunks[i].content || '').toLowerCase().split(/\s+/).filter(w => w.length > 3));
    const similarity = jaccardSimilarity(chunkWords, otherWords);
    maxSimilarity = Math.max(maxSimilarity, similarity);
  }

  // Higher similarity = lower diversity score
  return 1.0 - maxSimilarity;
}

/**
 * Jaccard similarity between two word sets
 */
function jaccardSimilarity(set1, set2) {
  if (set1.size === 0 || set2.size === 0) return 0;
  let intersection = 0;
  for (const w of set1) {
    if (set2.has(w)) intersection++;
  }
  const union = set1.size + set2.size - intersection;
  return union > 0 ? intersection / union : 0;
}
