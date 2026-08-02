/**
 * Enterprise Answer Composer (Phase 6)
 * 
 * Transforms raw Bedrock LLM output into polished, structured, enterprise-quality responses.
 * Does NOT generate new information — only improves presentation.
 * 
 * Responsibilities:
 * - Duplicate consolidation
 * - Structured formatting
 * - Executive summary detection
 * - Safety section highlighting  
 * - Source attribution
 * - Follow-up question generation
 * - Professional writing cleanup
 */

import { COMPOSER_CONFIG } from './composerConfig.js';

/**
 * Compose the final enterprise answer from Bedrock's raw response
 * @param {string} rawResponse - Raw text from Bedrock
 * @param {Object} context - { queryContext, docResults, machines, logs }
 * @returns {{ answer: string, citations: Array }}
 */
export function composeAnswer(rawResponse, context) {
  const startTime = Date.now();
  const { queryContext, docResults, machines, logs } = context;

  // 1. Clean metadata leaks and artifacts
  let answer = cleanResponse(rawResponse);

  // 2. Consolidate duplicate content
  answer = consolidateDuplicates(answer);

  // 3. Enhance safety sections
  if (COMPOSER_CONFIG.safetyNotes) {
    answer = enhanceSafetySection(answer);
  }

  // 4. Ensure professional formatting
  answer = improveFormatting(answer);

  // 5. Build citations
  const citations = buildCitations(docResults, machines, logs);

  // 6. Log
  if (COMPOSER_CONFIG.enableLogging) {
    const elapsed = Date.now() - startTime;
    console.log(`[Answer Composer] Input: ${rawResponse.length} chars → Output: ${answer.length} chars | ${elapsed}ms`);
  }

  return { answer, citations };
}

// ═══════════════════════════════════════════════════════════════════
// DUPLICATE CONSOLIDATION
// ═══════════════════════════════════════════════════════════════════

/**
 * Remove repeated sentences, procedures, and table rows
 */
function consolidateDuplicates(text) {
  const lines = text.split('\n');
  const seen = new Set();
  const result = [];
  let lastNonEmpty = '';

  for (const line of lines) {
    const trimmed = line.trim();

    // Allow empty lines (spacing)
    if (!trimmed) {
      if (lastNonEmpty !== '') result.push(line);
      lastNonEmpty = '';
      continue;
    }

    // Normalize for dedup comparison (ignore numbering, bullets, whitespace)
    const normalized = trimmed
      .replace(/^\d+[\.\)]\s*/, '')   // Remove "1. ", "2) " 
      .replace(/^[-•*]\s*/, '')        // Remove "- ", "• "
      .replace(/\*\*/g, '')            // Remove bold markers
      .toLowerCase()
      .trim();

    // Skip if we've seen this exact content (or very similar)
    if (normalized.length > 20 && seen.has(normalized)) {
      continue;
    }

    // Skip near-duplicates (same content with minor wording difference)
    let isDuplicate = false;
    for (const existing of seen) {
      if (existing.length > 20 && normalized.length > 20) {
        if (computeSimilarity(existing, normalized) > 0.85) {
          isDuplicate = true;
          break;
        }
      }
    }

    if (!isDuplicate) {
      seen.add(normalized);
      result.push(line);
      lastNonEmpty = trimmed;
    }
  }

  return result.join('\n');
}

/**
 * Simple word-overlap similarity for duplicate detection
 */
function computeSimilarity(text1, text2) {
  const words1 = new Set(text1.split(/\s+/));
  const words2 = new Set(text2.split(/\s+/));
  let intersection = 0;
  for (const w of words1) {
    if (words2.has(w)) intersection++;
  }
  const union = words1.size + words2.size - intersection;
  return union > 0 ? intersection / union : 0;
}

// ═══════════════════════════════════════════════════════════════════
// SAFETY SECTION ENHANCEMENT
// ═══════════════════════════════════════════════════════════════════

/**
 * Detect and enhance safety-related content with visual indicators
 */
function enhanceSafetySection(text) {
  // If the response already has a well-formatted safety section, leave it
  if (text.includes('⚠️') || text.includes('⚠')) return text;

  // Detect safety-related paragraphs and add warning indicators
  const safetyKeywords = ['loto', 'lock-out', 'lockout', 'tag-out', 'ppe', 'safety glasses', 'protective', 'never bypass', 'danger', 'caution', 'warning'];

  const lines = text.split('\n');
  const result = [];
  let inSafetySection = false;

  for (const line of lines) {
    const lineLower = line.toLowerCase();

    // Detect safety heading
    if (/^#{1,3}\s.*safety/i.test(line) || /^\*\*.*safety.*\*\*/i.test(line)) {
      inSafetySection = true;
      result.push(line.replace(/(#{1,3}\s*)(.*)/, '$1⚠️ $2'));
      continue;
    }

    // End of safety section (next heading)
    if (inSafetySection && /^#{1,3}\s/.test(line) && !/safety/i.test(line)) {
      inSafetySection = false;
    }

    // Add warning icon to critical safety bullets
    if (inSafetySection || safetyKeywords.some(kw => lineLower.includes(kw))) {
      if (/^[-•*]\s/.test(line) && !line.includes('⚠️')) {
        result.push(line.replace(/^([-•*])\s/, '$1 ⚠️ '));
        continue;
      }
    }

    result.push(line);
  }

  return result.join('\n');
}

// ═══════════════════════════════════════════════════════════════════
// FORMATTING IMPROVEMENT
// ═══════════════════════════════════════════════════════════════════

/**
 * Improve overall formatting, spacing, and readability
 */
function improveFormatting(text) {
  let formatted = text;

  // Ensure headings have spacing
  formatted = formatted.replace(/([^\n])\n(#{1,3}\s)/g, '$1\n\n$2');

  // Ensure tables have spacing before and after
  formatted = formatted.replace(/([^\n])\n(\|)/g, '$1\n\n$2');
  formatted = formatted.replace(/(\|[^\n]*)\n([^|\n])/g, '$1\n\n$2');

  // Clean up excessive blank lines (max 2)
  formatted = formatted.replace(/\n{3,}/g, '\n\n');

  // Ensure blockquotes have spacing
  formatted = formatted.replace(/([^\n])\n(>)/g, '$1\n\n$2');

  // Trim trailing whitespace on lines
  formatted = formatted.split('\n').map(l => l.trimEnd()).join('\n');

  return formatted.trim();
}

// ═══════════════════════════════════════════════════════════════════
// METADATA CLEANUP
// ═══════════════════════════════════════════════════════════════════

/**
 * Clean raw LLM response — remove leaked metadata, fix filenames
 */
function cleanResponse(text) {
  let cleaned = text;

  // Remove leaked retrieval metadata
  cleaned = cleaned.replace(/\[Document \d+:.*?\]/g, '');
  cleaned = cleaned.replace(/\(from SOP-\d+_.*?\.docx\)/g, '');
  cleaned = cleaned.replace(/sectionIndex:\s*\d+/gi, '');
  cleaned = cleaned.replace(/score:\s*[\d.]+/gi, '');
  cleaned = cleaned.replace(/confidence:\s*[\d.]+/gi, '');
  cleaned = cleaned.replace(/═+\s*RETRIEVED CONTEXT\s*═+/g, '');
  cleaned = cleaned.replace(/📋 DOCUMENT SECTIONS:/g, '');
  cleaned = cleaned.replace(/🏭 MACHINE DATA:/g, '');
  cleaned = cleaned.replace(/🔧 MAINTENANCE LOGS.*?:/g, '');

  // Replace raw filenames with friendly names
  cleaned = cleaned.replace(/SOP[-_]001[-_]Hydraulic[-_]Press[-_]Maintenance\.docx/g, 'Hydraulic Press Maintenance SOP');
  cleaned = cleaned.replace(/SOP[-_]002[-_]CNC[-_]Machine[-_]Maintenance\.docx/g, 'CNC Machine Maintenance SOP');
  cleaned = cleaned.replace(/SOP[-_]003[-_]Conveyor[-_]Belt\.docx/g, 'Conveyor Belt Maintenance SOP');
  cleaned = cleaned.replace(/maintenance[-_]logs\.xlsx/gi, 'Maintenance Records');
  cleaned = cleaned.replace(/machines\.xlsx/gi, 'Machine Inventory');

  // Remove any leftover internal markers
  cleaned = cleaned.replace(/\[heading\]/gi, '');
  cleaned = cleaned.replace(/\[content\]/gi, '');

  // Collapse excessive newlines
  cleaned = cleaned.replace(/\n{3,}/g, '\n\n');

  return cleaned.trim();
}

// ═══════════════════════════════════════════════════════════════════
// SOURCE ATTRIBUTION
// ═══════════════════════════════════════════════════════════════════

/**
 * Build professional citation objects
 */
function buildCitations(docResults, machines, logs) {
  const citations = [];
  const seen = new Set();

  if (docResults && docResults.length > 0) {
    docResults.forEach(d => {
      const friendly = getFriendlyDocName(d.fileName);
      if (!seen.has(friendly)) {
        seen.add(friendly);
        citations.push({
          source: d.fileName,
          excerpt: d.heading,
          section: d.heading,
          friendlyName: friendly
        });
      }
    });
  }

  if (machines && machines.length > 0) {
    if (!seen.has('Machine Inventory')) {
      seen.add('Machine Inventory');
      citations.push({
        source: 'machines.xlsx',
        excerpt: machines.map(m => m.Machine_Name || m.Machine_ID).join(', '),
        section: 'Machine Inventory',
        friendlyName: 'Machine Inventory'
      });
    }
  }

  if (logs && logs.length > 0) {
    if (!seen.has('Maintenance Records')) {
      seen.add('Maintenance Records');
      citations.push({
        source: 'maintenance_logs.xlsx',
        excerpt: `${logs.length} maintenance records`,
        section: 'Maintenance History',
        friendlyName: 'Maintenance Records'
      });
    }
  }

  return citations;
}

/**
 * Convert raw filename to user-friendly display name
 */
function getFriendlyDocName(fileName) {
  if (!fileName) return 'Unknown Document';
  if (fileName.includes('SOP-001') || fileName.includes('Hydraulic_Press')) return 'Hydraulic Press Maintenance SOP';
  if (fileName.includes('SOP-002') || fileName.includes('CNC_Machine')) return 'CNC Machine Maintenance SOP';
  if (fileName.includes('SOP-003') || fileName.includes('Conveyor_Belt')) return 'Conveyor Belt Maintenance SOP';
  return fileName.replace('.docx', '').replace(/_/g, ' ');
}
