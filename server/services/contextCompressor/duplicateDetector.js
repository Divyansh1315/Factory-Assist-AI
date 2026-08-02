/**
 * Duplicate Detector
 * Removes duplicate lines and sentences across all chunks
 */

import { COMPRESSOR_CONFIG } from './config.js';

/**
 * Remove duplicate lines across all chunks
 * Preserves the first occurrence, removes subsequent duplicates
 * @param {Array} chunks - Document chunks
 * @returns {Array} Chunks with duplicate lines removed
 */
export function removeDuplicateLines(chunks) {
  const globalSeen = new Set();

  return chunks.map(chunk => {
    const lines = (chunk.content || '').split('\n');
    const filtered = [];

    for (const line of lines) {
      const trimmed = line.trim();

      // Allow empty lines (spacing)
      if (!trimmed) {
        filtered.push(line);
        continue;
      }

      // Normalize for comparison
      const normalized = normalizeLine(trimmed);

      // Skip very short lines from dedup (headings, numbers)
      if (normalized.length < 15) {
        filtered.push(line);
        globalSeen.add(normalized);
        continue;
      }

      // Check exact duplicate
      if (globalSeen.has(normalized)) {
        continue; // Skip
      }

      // Check near-duplicate (sentence-level)
      let isNearDuplicate = false;
      for (const seen of globalSeen) {
        if (seen.length > 15 && normalized.length > 15) {
          if (wordOverlap(seen, normalized) > COMPRESSOR_CONFIG.sentenceDuplicateThreshold) {
            isNearDuplicate = true;
            break;
          }
        }
      }

      if (!isNearDuplicate) {
        filtered.push(line);
        globalSeen.add(normalized);
      }
    }

    return { ...chunk, content: filtered.join('\n') };
  });
}

/**
 * Normalize a line for duplicate comparison
 */
function normalizeLine(line) {
  return line
    .replace(/^\d+[\.\)]\s*/, '')   // Remove "1. ", "2) "
    .replace(/^[-•*]\s*/, '')        // Remove bullets
    .replace(/\*\*/g, '')            // Remove bold markers
    .replace(/#{1,3}\s*/g, '')       // Remove heading markers
    .toLowerCase()
    .trim();
}

/**
 * Compute word overlap ratio between two normalized lines
 */
function wordOverlap(line1, line2) {
  const words1 = new Set(line1.split(/\s+/).filter(w => w.length > 2));
  const words2 = new Set(line2.split(/\s+/).filter(w => w.length > 2));
  if (words1.size === 0 || words2.size === 0) return 0;

  let intersection = 0;
  for (const w of words1) {
    if (words2.has(w)) intersection++;
  }
  const smaller = Math.min(words1.size, words2.size);
  return smaller > 0 ? intersection / smaller : 0;
}
