/**
 * Content Formatter — Response Synthesis Enhancement
 * 
 * Transforms raw document content into professionally structured text.
 * Detects patterns (schedules, lists, procedures) and reformats them.
 * Used by both the Document Viewer and the Answer Intelligence Engine.
 * 
 * Does NOT modify the retrieval pipeline or stored data.
 * Only transforms content for display/LLM consumption.
 */

/**
 * Format raw document content into structured markdown
 * Detects and restructures: frequency lists, flat procedures, specifications
 * @param {string} content - Raw text from document chunk
 * @param {string} heading - Section heading for context
 * @returns {string} Formatted markdown content
 */
export function formatDocumentContent(content, heading = '') {
  if (!content || content.trim().length < 20) return content;

  let formatted = content;

  // 1. Detect frequency-based schedule pattern (Daily X Weekly Y Monthly Z)
  formatted = reformatFrequencyList(formatted);

  // 2. Detect flat item lists without proper line breaks
  formatted = reformatFlatLists(formatted);

  // 3. Detect inline steps (Step 1. X Step 2. Y)
  formatted = reformatInlineSteps(formatted);

  // 4. Clean up excessive whitespace
  formatted = formatted.replace(/\n{3,}/g, '\n\n');

  return formatted.trim();
}

/**
 * Detect and restructure frequency-based schedules
 * Pattern: "Item1 Daily Item2 Daily Item3 Weekly Item4 Monthly"
 */
function reformatFrequencyList(content) {
  const frequencies = ['daily', 'weekly', 'monthly', 'quarterly', 'semi-annually', 'annually', 'yearly'];
  const freqPattern = new RegExp(`\\b(${frequencies.join('|')})\\b`, 'gi');

  // Check if content has multiple frequency keywords with items between them
  const matches = content.match(freqPattern);
  if (!matches || matches.length < 3) return content;

  // Check if it's a flat run-on (no proper line breaks between items)
  const lines = content.split('\n').filter(l => l.trim());
  if (lines.length > matches.length) return content; // Already has structure

  // Parse the flat text into frequency groups
  const groups = {};
  let currentFreq = null;

  // Split by frequency keywords
  const parts = content.split(freqPattern);
  const freqMatches = [...content.matchAll(freqPattern)];

  if (freqMatches.length < 2) return content;

  // Try a different approach: split content into tokens around frequencies
  const tokens = content.split(/\s+/);
  let currentItems = [];

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    const tokenLower = token.toLowerCase().replace(/[^a-z]/g, '');

    if (frequencies.includes(tokenLower)) {
      // This token is a frequency — the preceding tokens form the item name
      if (currentItems.length > 0) {
        const itemName = currentItems.join(' ').trim();
        if (itemName.length > 2) {
          if (!groups[tokenLower]) groups[tokenLower] = [];
          groups[tokenLower].push(itemName);
        }
      }
      currentItems = [];
      currentFreq = tokenLower;
    } else {
      currentItems.push(token);
    }
  }

  // Handle trailing item (no frequency after it)
  if (currentItems.length > 0 && currentFreq) {
    const trailing = currentItems.join(' ').trim();
    // This might be an item for the last frequency or a standalone
    if (trailing.length > 2 && trailing.toLowerCase() !== 'full') {
      // Check if it looks like "Full Preventive Maintenance Annually"
      // Already captured above
    }
  }

  // If we successfully grouped items, reformat
  const totalItems = Object.values(groups).flat().length;
  if (totalItems < 3) return content;

  // Build structured output
  const order = ['daily', 'weekly', 'monthly', 'quarterly', 'semi-annually', 'annually', 'yearly'];
  const lines2 = [];

  for (const freq of order) {
    if (groups[freq] && groups[freq].length > 0) {
      lines2.push(`### ${freq.charAt(0).toUpperCase() + freq.slice(1)}`);
      lines2.push('');
      for (const item of groups[freq]) {
        lines2.push(`- ${item}`);
      }
      lines2.push('');
    }
  }

  return lines2.length > 0 ? lines2.join('\n') : content;
}

/**
 * Detect flat lists where items run together without line breaks
 * Pattern: "Item One Item Two Item Three" (capitalized words as separators)
 */
function reformatFlatLists(content) {
  // Only process if content is a single long line or very few lines relative to content length
  const lines = content.split('\n').filter(l => l.trim());
  if (lines.length > 3) return content; // Already has some structure

  // Check if content has repeated patterns of capitalized phrases
  const capitalPattern = /([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*(?:\s+(?:and|or|the|for|of|in|on|at|to|by|with))*(?:\s+[A-Z][a-z]+)*)/g;
  const capitalMatches = content.match(capitalPattern);

  if (!capitalMatches || capitalMatches.length < 4) return content;

  // Check if these are sequential items (each >3 chars, <50 chars)
  const validItems = capitalMatches.filter(m => m.trim().length > 3 && m.trim().length < 60);
  if (validItems.length < 4) return content;

  // Reformat as bullet list
  return validItems.map(item => `- ${item.trim()}`).join('\n');
}

/**
 * Detect inline numbered steps and add proper line breaks
 * Pattern: "1. Do X 2. Do Y 3. Do Z"
 */
function reformatInlineSteps(content) {
  // Check if numbered steps are on a single line
  const inlineStepPattern = /(\d+[\.\)]\s*[^0-9]+?)(?=\d+[\.\)]|$)/g;
  const lines = content.split('\n').filter(l => l.trim());

  if (lines.length > 3) return content;

  const matches = [...content.matchAll(inlineStepPattern)];
  if (matches.length < 3) return content;

  // Reformat with proper line breaks
  return matches.map(m => m[1].trim()).join('\n');
}

/**
 * Format content specifically for LLM consumption
 * Adds structural hints to help the LLM produce better output
 * @param {string} content - Raw content
 * @param {string} heading - Section heading
 * @returns {string} LLM-optimized content
 */
export function formatForLLM(content, heading = '') {
  let formatted = formatDocumentContent(content, heading);

  // Add hints for the LLM if content looks like a schedule
  const lower = (heading + ' ' + content).toLowerCase();
  if (lower.includes('schedule') || lower.includes('frequency') || lower.includes('interval')) {
    if (!formatted.includes('###') && !formatted.includes('| ')) {
      formatted = `[NOTE: This appears to be a maintenance schedule. Present as a structured table or frequency-grouped list.]\n\n${formatted}`;
    }
  }

  return formatted;
}
