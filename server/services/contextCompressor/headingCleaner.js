/**
 * Heading Cleaner
 * Removes unnecessary metadata, navigation text, and boilerplate from chunk content
 */

import { COMPRESSOR_CONFIG } from './config.js';

// Patterns to remove
const METADATA_PATTERNS = [
  /^revision\s*[:.]?\s*\d+(\.\d+)?$/im,
  /^department\s*[:.]?\s*.+$/im,
  /^document\s*number\s*[:.]?\s*.+$/im,
  /^effective\s*date\s*[:.]?\s*.+$/im,
  /^prepared\s*by\s*[:.]?\s*.+$/im,
  /^approved\s*by\s*[:.]?\s*.+$/im,
  /^applicable\s*machines?\s*[:.]?\s*$/im,
  /^field\s+value$/im,
  /^SOP[-_]MNT[-_]\d+$/im,
  /^\d+\.\d+$/m,  // Version numbers alone on a line
];

const NAVIGATION_PATTERNS = [
  /^table\s*of\s*contents/im,
  /^page\s*\d+/im,
  /^back\s*to\s*top/im,
  /^see\s*also/im,
  /^related\s*documents?\s*$/im,
];

/**
 * Clean headings and remove boilerplate from chunk content
 * @param {string} content - Raw chunk content
 * @param {string} heading - Chunk heading
 * @returns {string} Cleaned content
 */
export function cleanHeadings(content, heading) {
  if (!content) return '';

  let cleaned = content;

  // Remove metadata lines
  if (COMPRESSOR_CONFIG.removeRevisionInfo) {
    for (const pattern of METADATA_PATTERNS) {
      cleaned = cleaned.replace(pattern, '');
    }
  }

  // Remove navigation text
  if (COMPRESSOR_CONFIG.removeNavigationText) {
    for (const pattern of NAVIGATION_PATTERNS) {
      cleaned = cleaned.replace(pattern, '');
    }
  }

  // Remove document title repetitions (if heading appears in content)
  if (COMPRESSOR_CONFIG.removeDocumentTitles && heading) {
    const headingLower = heading.toLowerCase().trim();
    const lines = cleaned.split('\n');
    cleaned = lines.filter(line => {
      const lineLower = line.trim().toLowerCase();
      // Remove if line is just the heading repeated
      return lineLower !== headingLower && lineLower.length > 0 || lineLower.length === 0;
    }).join('\n');
  }

  // Remove lines that are just field labels without values
  cleaned = cleaned.split('\n').filter(line => {
    const trimmed = line.trim();
    const fieldOnlyPatterns = [
      /^(maintenance|machine\s*type|plant|location|manufacturer|model)\s*$/i,
      /^(frequency|activity|problem|possible\s*cause|corrective\s*action)\s*$/i,
    ];
    return !fieldOnlyPatterns.some(p => p.test(trimmed));
  }).join('\n');

  // Collapse multiple empty lines
  cleaned = cleaned.replace(/\n{3,}/g, '\n\n');

  return cleaned.trim();
}
