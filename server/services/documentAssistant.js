import { QUERY_LIMITS } from '../models.js';
import { getFilteredCandidates } from './metadataRetrieval/index.js';
import { hybridSearch } from './hybridSearch/index.js';
import { rerank } from './reranker/index.js';
import { compressContext } from './contextCompressor/index.js';

let _documents = [];

/**
 * Initialize the document assistant with parsed sections
 * @param {Array} documents - Parsed document sections
 */
export function initDocumentAssistant(documents) {
  _documents = documents;
}

/**
 * Update document index (called after async loading)
 * @param {Array} documents - Parsed document sections
 */
export function updateDocuments(documents) {
  _documents = documents;
}

/**
 * Add new document sections to the index
 * @param {Array} newSections - New document sections to add
 */
export function addDocumentSections(newSections) {
  _documents = _documents.concat(newSections);
}

/**
 * Calculate relevance score between a query and a document section
 * Uses keyword-based term frequency matching with machine-context boosting
 * @param {string} query - Search query
 * @param {Object} section - Document section { heading, content, fileName }
 * @returns {number} Relevance score (higher = more relevant)
 */
export function getRelevanceScore(query, section) {
  const queryTerms = query.toLowerCase().split(/\s+/).filter(t => t.length > 2);
  if (queryTerms.length === 0) return 0;

  const sectionText = `${section.heading} ${section.content}`.toLowerCase();
  const sectionWords = sectionText.split(/\s+/);
  const fileName = (section.fileName || '').toLowerCase();

  let score = 0;

  for (const term of queryTerms) {
    // Exact match in heading gets higher weight
    if (section.heading.toLowerCase().includes(term)) {
      score += 3;
    }

    // Count occurrences in content
    const occurrences = sectionWords.filter(w => w.includes(term)).length;
    score += occurrences;

    // Bonus for phrase match
    if (sectionText.includes(query.toLowerCase())) {
      score += 5;
    }
  }

  // Machine-context boost: if query mentions a machine type, boost matching SOP files
  const machineKeywords = ['cnc', 'hydraulic', 'press', 'conveyor', 'belt'];
  for (const keyword of machineKeywords) {
    if (query.toLowerCase().includes(keyword) && fileName.includes(keyword)) {
      score += 20; // Strong boost for matching machine in filename
    }
    if (query.toLowerCase().includes(keyword) && !fileName.includes(keyword)) {
      score -= 5; // Penalize non-matching machine documents
    }
  }

  // Deprioritize metadata/intro sections that don't have useful procedural content
  const headingLower = (section.heading || '').toLowerCase();
  const metadataSections = ['introduction', 'scope', 'sop-mnt', 'document number', 'revision', 'field', 'value', 'prepared by', 'approved by'];
  if (metadataSections.some(m => headingLower.includes(m))) {
    score *= 0.2; // Heavy penalty for metadata sections
  }

  // Boost procedural sections (steps, procedures, checklists)
  const proceduralSections = ['procedure', 'step', 'checklist', 'maintenance', 'inspection', 'shutdown', 'startup', 'troubleshoot', 'emergency', 'safety', 'preventive', 'schedule', 'tool', 'coolant', 'spindle', 'lubrication'];
  if (proceduralSections.some(p => headingLower.includes(p))) {
    score *= 1.5; // Boost procedural sections
  }

  // Normalize by section length to avoid bias toward longer sections
  const lengthFactor = Math.log(sectionWords.length + 1);
  return score / (lengthFactor || 1);
}

/**
 * Search documents for the most relevant sections
 * @param {string} query - Search query
 * @param {number} topK - Maximum results to return
 * @param {Object} [queryContext] - Optional Query Context for metadata filtering
 * @returns {Array<{ id, fileName, heading, content, sectionIndex, score }>} Top results with citations
 */
export function searchDocuments(query, topK = QUERY_LIMITS.SEARCH_TOP_K, queryContext = null) {
  if (!query || !query.trim() || _documents.length === 0) {
    return [];
  }

  // Phase 4: Metadata-aware filtering — narrow candidates before scoring
  const candidates = queryContext
    ? getFilteredCandidates(_documents, queryContext)
    : _documents;

  // Phase 5: Hybrid Search — execute semantic + keyword in parallel
  const hybridResults = hybridSearch(query, candidates, queryContext);
  if (hybridResults && hybridResults.length > 0) {
    // Phase 7: Intelligent Reranking — score, filter, and rank
    const reranked = rerank(hybridResults, queryContext);
    if (reranked && reranked.length > 0) {
      // Phase 8: Context Compression — optimize before sending to LLM
      const compressed = compressContext(reranked, queryContext);
      return compressed.length > 0 ? compressed : reranked;
    }
    // Fallback: use hybrid results with quality threshold
    const topScore = hybridResults[0].score;
    const threshold = topScore * 0.7;
    const quality = hybridResults
      .filter(r => r.score >= threshold && r.content.length > 50)
      .slice(0, topK);
    return quality.length > 0 ? quality : hybridResults.slice(0, topK);
  }

  // Fallback: Original keyword scoring if hybrid returns nothing
  const scored = candidates.map(section => ({
    ...section,
    score: getRelevanceScore(query, section)
  }));

  // Filter out zero-score results and sort by score descending
  const filtered = scored
    .filter(s => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);

  // Only return results that are meaningfully relevant
  // If the top result has a much higher score, drop the rest
  if (filtered.length > 1) {
    const topScore = filtered[0].score;
    const threshold = topScore * 0.7; // Must be at least 70% as relevant as top result
    const meaningful = filtered.filter(s => s.score >= threshold);
    // Also filter out very short/metadata sections
    const quality = meaningful.filter(s => s.content.length > 50);
    if (quality.length > 0) {
      return quality.map(({ id, fileName, heading, content, sectionIndex, score }) => ({
        id,
        fileName,
        heading,
        content, // Full content - no truncation
        sectionIndex,
        score: parseFloat(score.toFixed(2))
      }));
    }
  }

  return filtered
    .filter(s => s.content.length > 50) // Skip metadata/header sections
    .map(({ id, fileName, heading, content, sectionIndex, score }) => ({
      id,
      fileName,
      heading,
      content, // Full content - no truncation
      sectionIndex,
      score: parseFloat(score.toFixed(2))
    }));
}

/**
 * Get total number of indexed sections
 * @returns {number}
 */
export function getDocumentCount() {
  return _documents.length;
}
