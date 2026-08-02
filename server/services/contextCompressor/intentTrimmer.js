/**
 * Intent-Aware Trimmer
 * Removes content that is irrelevant to the detected intent
 */

import { COMPRESSOR_CONFIG } from './config.js';

/**
 * Trim content based on detected intent
 * Keeps sections relevant to the intent, removes unrelated content
 * @param {string} content - Chunk content
 * @param {string} heading - Chunk heading
 * @param {string} intent - Detected query intent
 * @returns {string} Trimmed content
 */
export function trimByIntent(content, heading, intent) {
  if (!content || !intent) return content;

  const config = COMPRESSOR_CONFIG.intentTrimming[intent];
  if (!config) return content; // No trimming rules for this intent

  const headingLower = (heading || '').toLowerCase();
  const contentLower = content.toLowerCase();

  // Check if the heading matches a "remove" keyword — if so, trim aggressively
  const shouldRemoveSection = config.remove.some(keyword =>
    headingLower.includes(keyword)
  );

  // If the heading is in the "remove" list AND no "keep" keywords are in the content
  if (shouldRemoveSection) {
    const hasRelevantContent = config.keep.some(keyword =>
      contentLower.includes(keyword)
    );
    // If this section has no relevant content for the intent, reduce it significantly
    if (!hasRelevantContent) {
      return ''; // Remove entirely
    }
  }

  // For moderate compression: within a relevant chunk, trim paragraphs that are off-topic
  if (COMPRESSOR_CONFIG.compressionLevel === 'aggressive') {
    const paragraphs = content.split(/\n\n+/);
    const filtered = paragraphs.filter(para => {
      const paraLower = para.toLowerCase();
      // Keep if it contains any "keep" keyword
      return config.keep.some(kw => paraLower.includes(kw)) || para.trim().length < 50;
    });
    if (filtered.length > 0) {
      return filtered.join('\n\n');
    }
  }

  return content;
}
