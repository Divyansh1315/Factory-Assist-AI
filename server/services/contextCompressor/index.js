/**
 * Enterprise Context Compression — Main Entry Point
 * 
 * Optimizes retrieved context before it reaches the Prompt Orchestrator.
 * Removes duplicates, merges overlapping content, cleans headers, and
 * trims irrelevant content based on query intent.
 * 
 * Integration: Called from documentAssistant.js after Reranking.
 */

import { removeDuplicateLines } from './duplicateDetector.js';
import { consolidateProcedures } from './procedureConsolidator.js';
import { cleanHeadings } from './headingCleaner.js';
import { trimByIntent } from './intentTrimmer.js';
import { COMPRESSOR_CONFIG } from './config.js';

/**
 * Compress retrieved context chunks
 * @param {Array} chunks - Reranked document chunks
 * @param {Object} queryContext - From Query Understanding layer
 * @returns {Array} Compressed chunks (same structure, cleaned content)
 */
export function compressContext(chunks, queryContext) {
  if (!COMPRESSOR_CONFIG.enabled || !chunks || chunks.length === 0) {
    return chunks;
  }

  const startTime = Date.now();
  const originalChars = chunks.reduce((sum, c) => sum + (c.content || '').length, 0);

  let processed = chunks.map(chunk => ({ ...chunk }));

  // 1. Clean headings and metadata
  processed = processed.map(chunk => ({
    ...chunk,
    content: cleanHeadings(chunk.content, chunk.heading)
  }));

  // 2. Intent-aware trimming — remove irrelevant sections within chunks
  if (queryContext?.intent) {
    processed = processed.map(chunk => ({
      ...chunk,
      content: trimByIntent(chunk.content, chunk.heading, queryContext.intent)
    }));
  }

  // 3. Remove duplicate lines across all chunks
  processed = removeDuplicateLines(processed);

  // 4. Consolidate overlapping procedures
  processed = consolidateProcedures(processed);

  // 5. Remove chunks that became empty after compression
  processed = processed.filter(c => (c.content || '').trim().length > 30);

  // 6. Token budget enforcement — trim from lowest-priority if over limit
  processed = enforceTokenBudget(processed);

  const compressedChars = processed.reduce((sum, c) => sum + (c.content || '').length, 0);

  if (COMPRESSOR_CONFIG.enableLogging) {
    const elapsed = Date.now() - startTime;
    const ratio = originalChars > 0 ? ((1 - compressedChars / originalChars) * 100).toFixed(1) : 0;
    console.log(`[Context Compressor] ${originalChars} → ${compressedChars} chars (${ratio}% reduction) | Chunks: ${chunks.length} → ${processed.length} | ${elapsed}ms`);
  }

  return processed;
}

/**
 * Enforce maximum token budget by trimming lowest-priority content
 */
function enforceTokenBudget(chunks) {
  const maxChars = COMPRESSOR_CONFIG.maxContextChars;
  let totalChars = chunks.reduce((sum, c) => sum + (c.content || '').length, 0);

  if (totalChars <= maxChars) return chunks;

  // Trim from the end (lowest ranked chunks)
  const result = [...chunks];
  while (totalChars > maxChars && result.length > 1) {
    const removed = result.pop();
    totalChars -= (removed.content || '').length;
  }

  // If single chunk still exceeds, truncate its content
  if (result.length === 1 && (result[0].content || '').length > maxChars) {
    result[0] = {
      ...result[0],
      content: result[0].content.substring(0, maxChars) + '\n...'
    };
  }

  return result;
}

export { COMPRESSOR_CONFIG } from './config.js';
