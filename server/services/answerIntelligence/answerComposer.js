/**
 * Enterprise Answer Composer — Phase 9
 * 
 * The core intelligence module. Transforms structured evidence into polished,
 * professional responses by:
 * 
 * 1. Building a specialized LLM prompt from evidence + template + conflicts
 * 2. Invoking Bedrock to generate a natural, synthesized answer
 * 3. Post-processing the response (formatting, cleanup, enrichment)
 * 
 * The LLM NEVER sees raw chunks directly. It receives:
 * - Structured evidence (grouped, deduplicated, classified)
 * - Template instructions (what sections to produce)
 * - Conflict annotations (what to explain)
 * - Style guidance (tone, verbosity, format)
 * 
 * Output feels like it was written by an experienced maintenance engineer,
 * not a search engine dumping document excerpts.
 */

import { invokeModel } from '../bedrockClient.js';
import { getTemplateInstructions } from './templateEngine.js';
import { formatForLLM } from '../contentFormatter.js';

const COMPOSER_CONFIG = {
  maxEvidenceChars: 10000,       // Max chars of evidence to include in prompt
  maxResponseLength: 4000,       // Soft cap on response length
  enableLogging: true,
  // Writing style rules injected into every prompt
  writingRules: `
WRITING RULES:
- Write as an experienced maintenance engineer explaining to a colleague
- NEVER copy document text verbatim — synthesize and explain naturally
- Expand abbreviations on first use (e.g., "Lock-Out/Tag-Out (LOTO)")
- Use active voice and clear action verbs
- Make procedures actionable — a technician should be able to follow them
- Highlight critical information prominently
- Be concise but never sacrifice clarity for brevity
- Every technical claim must be grounded in the provided evidence
- If information is missing or incomplete, acknowledge it explicitly
- Never invent specifications, part numbers, or procedures not in the evidence`
};

/**
 * Compose an enterprise-quality answer from evidence, template, and conflicts
 * 
 * @param {Object} params
 * @param {Object} params.evidence - From Evidence Aggregator (with conflict annotations)
 * @param {Object} params.template - From Template Engine (resolved sections + style)
 * @param {Object} params.conflictResult - From Conflict Resolver
 * @param {Object} params.queryContext - Query Understanding context
 * @param {Array} params.conversationHistory - Previous exchanges
 * @returns {Promise<{ answer: string, citations: Array, metadata: Object }>}
 */
export async function composeAnswer({
  evidence,
  template,
  conflictResult,
  queryContext,
  conversationHistory = []
}) {
  const startTime = Date.now();

  // 1. Build the specialized system prompt
  const systemPrompt = buildComposerSystemPrompt(template, evidence, conflictResult);

  // 2. Build the user message with structured evidence
  const userMessage = buildUserMessage(evidence, queryContext, conflictResult);

  // 3. Invoke Bedrock
  const rawResponse = await invokeModel(systemPrompt, userMessage, conversationHistory);

  // 4. Post-process the response
  const answer = postProcess(rawResponse, template);

  // 5. Build professional citations
  const citations = buildCitations(evidence);

  // 6. Log
  const elapsed = Date.now() - startTime;
  if (COMPOSER_CONFIG.enableLogging) {
    console.log(`[Answer Composer] Template: ${template.name} | Evidence: ${evidence.metadata.uniqueEvidence} items | Response: ${answer.length} chars | ${elapsed}ms`);
  }

  return {
    answer,
    citations,
    metadata: {
      templateUsed: template.name,
      intent: queryContext?.intent,
      evidenceItems: evidence.metadata.uniqueEvidence,
      conflictsNoted: conflictResult?.conflicts?.length || 0,
      responseChars: answer.length,
      latencyMs: elapsed
    }
  };
}

// ─── System Prompt Construction ─────────────────────────────────────────

/**
 * Build the system prompt for the Answer Composer LLM call
 */
function buildComposerSystemPrompt(template, evidence, conflictResult) {
  const parts = [];

  // 1. Persona
  parts.push(PERSONA_PROMPT);

  // 2. Template structure instructions
  parts.push(getTemplateInstructions(template));

  // 3. Writing rules
  parts.push(COMPOSER_CONFIG.writingRules);

  // 4. Formatting rules based on template style
  parts.push(buildFormattingRules(template.style));

  // 5. Conflict handling instructions (if conflicts exist)
  if (conflictResult?.hasConflicts) {
    parts.push(buildConflictInstructions(conflictResult));
  }

  // 6. Safety emphasis (if template requires it)
  if (template.style.prioritizeSafety || template.style.highlightWarnings) {
    parts.push(SAFETY_INSTRUCTIONS);
  }

  return parts.join('\n\n');
}

const PERSONA_PROMPT = `You are FactoryAssist AI, an enterprise-grade Maintenance Copilot for a manufacturing facility. You transform technical evidence into clear, professional, actionable responses.

You are NOT a search engine. You are an expert engineer synthesizing knowledge from multiple sources into a coherent answer. Your responses should feel like expert guidance from a senior maintenance engineer.

CORE PRINCIPLES:
1. SYNTHESIZE — merge information from multiple sources into one cohesive answer
2. STRUCTURE — organize information using the template sections provided
3. GROUND — every claim must be supported by the provided evidence
4. HUMANIZE — write naturally, explain technical terms, expand abbreviations
5. PRIORITIZE — put the most important information first`;

const SAFETY_INSTRUCTIONS = `
SAFETY HANDLING:
- Safety warnings MUST appear prominently with ⚠️ icon
- Place safety information BEFORE procedural steps
- Never bury safety warnings inside long paragraphs
- Use blockquote format for critical safety notes:
  > ⚠️ **Safety Warning:** [warning text]
- Include PPE requirements when mentioned in evidence
- Always mention LOTO when procedures involve electrical or mechanical isolation`;

/**
 * Build formatting rules based on template style
 */
function buildFormattingRules(style) {
  const rules = ['FORMATTING RULES (CRITICAL — follow precisely):'];

  rules.push('- Use markdown formatting throughout');
  rules.push('- Use ## for main section headings, ### for subsections');
  rules.push('- **Bold** key terms, machine names, and critical values');
  rules.push('- NEVER output flat unstructured text — ALWAYS use headings, lists, or tables');

  if (style.useNumberedSteps) {
    rules.push('- Use numbered lists (1. 2. 3.) for sequential procedures');
  }

  if (style.useTables) {
    rules.push('- Use markdown tables for ANY structured/tabular data:');
    rules.push('  | Column 1 | Column 2 | Column 3 |');
    rules.push('  |----------|----------|----------|');
    rules.push('  | data     | data     | data     |');
  }

  if (style.useCheckboxes) {
    rules.push('- Use checkbox format for checklists: - [ ] Item');
  }

  // Critical formatting rules
  rules.push(`
SCHEDULE/FREQUENCY DATA:
When content contains maintenance schedules or frequency-based items, ALWAYS format as:
### Daily
- Item 1
- Item 2

### Weekly
- Item 3

### Monthly
- Item 4

Or as a table:
| Task | Frequency | Notes |
|------|-----------|-------|

NEVER output schedules as flat text like "Item Daily Item Weekly Item Monthly".

LISTS AND ITEMS:
- When multiple items exist, ALWAYS use bullet points or numbered lists
- Group related items under sub-headings
- Never run items together in a single paragraph

AI INSIGHT (include at end):
After the main content, add a brief "### AI Insight" section with:
- Why this information matters
- One practical recommendation
- Keep to 2-3 sentences maximum`);

  switch (style.verbosity) {
    case 'concise':
      rules.push('- Keep response brief and focused — no unnecessary elaboration');
      rules.push('- Target 200-500 words');
      break;
    case 'detailed':
      rules.push('- Be thorough — explain fully but avoid repetition');
      rules.push('- Target 400-800 words');
      break;
    default:
      rules.push('- Balance thoroughness with conciseness');
      rules.push('- Target 300-600 words');
  }

  switch (style.tone) {
    case 'urgent':
      rules.push('- Use direct, imperative language — "Do X immediately"');
      rules.push('- Start with the most critical action');
      break;
    case 'diagnostic':
      rules.push('- Use analytical language — systematically work through causes');
      break;
    case 'instructional':
      rules.push('- Use clear imperative verbs — "Press", "Verify", "Apply"');
      break;
    case 'analytical':
      rules.push('- Use data-driven language — reference numbers, trends, patterns');
      break;
    case 'advisory':
      rules.push('- Use recommendation language — "It is recommended to...", "Consider..."');
      break;
  }

  return rules.join('\n');
}

/**
 * Build instructions for handling detected conflicts
 */
function buildConflictInstructions(conflictResult) {
  const parts = ['CONFLICT HANDLING:'];
  parts.push('The evidence contains conflicting information. Handle as follows:');
  parts.push('- Acknowledge the conflict transparently');
  parts.push('- Present the preferred/authoritative version as the primary answer');
  parts.push('- Note the discrepancy in a "Note" or "Multiple Sources" section');
  parts.push('- Never silently choose one version without explanation');

  for (const resolution of conflictResult.resolutions) {
    parts.push(`\n  Conflict: ${resolution.conflict.description}`);
    parts.push(`  Resolution: ${resolution.explanation}`);
  }

  return parts.join('\n');
}

// ─── User Message Construction ──────────────────────────────────────────

/**
 * Build the user message containing structured evidence for the LLM
 */
function buildUserMessage(evidence, queryContext, conflictResult) {
  const parts = [];

  // Original question
  parts.push(`USER QUESTION: ${queryContext?.originalQuery || 'No query provided'}`);
  parts.push(`DETECTED INTENT: ${queryContext?.intent || 'general'}`);

  // Structured evidence sections
  parts.push('\n═══ STRUCTURED EVIDENCE ═══');

  // Procedures (if available)
  if (evidence.procedures && evidence.procedures.length > 0) {
    parts.push('\n📋 PROCEDURES:');
    for (const proc of evidence.procedures) {
      parts.push(`\n[${proc.title}] (Source: ${getFriendlyName(proc.source)})`);
      for (const step of proc.steps) {
        parts.push(`  ${step.number}. ${step.text}`);
      }
    }
  }

  // Safety/warnings
  if (evidence.warnings && evidence.warnings.length > 0) {
    parts.push('\n⚠️ SAFETY INFORMATION:');
    for (const warning of evidence.warnings) {
      if (warning.isFullSection) {
        parts.push(`[${warning.heading}] (Source: ${getFriendlyName(warning.source)})`);
        parts.push(warning.text);
      } else {
        parts.push(`- ${warning.text}`);
      }
    }
  }

  // Topic-grouped evidence
  if (evidence.topics) {
    let totalChars = 0;
    for (const [topic, items] of Object.entries(evidence.topics)) {
      if (totalChars > COMPOSER_CONFIG.maxEvidenceChars) break;

      parts.push(`\n📄 EVIDENCE — ${topic.toUpperCase()}:`);
      for (const item of items) {
        const content = formatForLLM(item.content.substring(0, 1500), item.heading); // Format + cap per-item
        parts.push(`[${item.heading}] (Source: ${getFriendlyName(item.fileName)})`);
        parts.push(content);
        totalChars += content.length;
        if (totalChars > COMPOSER_CONFIG.maxEvidenceChars) break;
      }
    }
  }

  // Machine context
  if (evidence.machineContext && evidence.machineContext.length > 0) {
    parts.push('\n🏭 MACHINE DATA:');
    for (const machine of evidence.machineContext) {
      parts.push(`${machine.name} (${machine.id}) — Type: ${machine.type}, Status: ${machine.status}, Location: ${machine.location}`);
    }
  }

  // Maintenance history summary
  if (evidence.historySummary) {
    const h = evidence.historySummary;
    parts.push('\n🔧 MAINTENANCE HISTORY SUMMARY:');
    parts.push(`Total events: ${h.totalEvents} | Avg downtime: ${h.avgDowntimeHours}h | Total downtime: ${h.totalDowntimeHours}h`);

    if (h.failureCategories && Object.keys(h.failureCategories).length > 0) {
      parts.push('Failure categories: ' + Object.entries(h.failureCategories).map(([k, v]) => `${k}: ${v}`).join(', '));
    }

    if (h.recentEvents && h.recentEvents.length > 0) {
      parts.push('Recent events:');
      for (const event of h.recentEvents.slice(0, 5)) {
        parts.push(`  - ${event.date}: ${event.issue} (${event.type}, ${event.severity}, ${event.duration}h)${event.rootCause ? ` Root cause: ${event.rootCause}` : ''}`);
      }
    }
  }

  // Conflicts annotation
  if (conflictResult?.hasConflicts) {
    parts.push('\n⚡ DETECTED CONFLICTS:');
    for (const conflict of conflictResult.conflicts) {
      parts.push(`- ${conflict.description} [Type: ${conflict.type}, Severity: ${conflict.severity}]`);
    }
  }

  // Evidence quality
  parts.push(`\n📊 EVIDENCE QUALITY: ${evidence.quality.level} (${evidence.quality.score}) — ${evidence.quality.factors.join(', ')}`);

  return parts.join('\n');
}

// ─── Post-Processing ────────────────────────────────────────────────────

/**
 * Post-process the raw LLM response
 */
function postProcess(rawResponse, template) {
  let answer = rawResponse;

  // 1. Remove any leaked metadata
  answer = cleanLeakedMetadata(answer);

  // 2. Fix markdown formatting issues
  answer = fixMarkdownFormatting(answer);

  // 3. Consolidate duplicate sentences
  answer = consolidateDuplicates(answer);

  // 4. Enforce response length limit (soft — trim gracefully)
  if (answer.length > COMPOSER_CONFIG.maxResponseLength * 1.5) {
    answer = trimGracefully(answer, COMPOSER_CONFIG.maxResponseLength);
  }

  return answer.trim();
}

/**
 * Remove leaked internal metadata from LLM response
 */
function cleanLeakedMetadata(text) {
  let cleaned = text;

  // Remove raw filenames
  cleaned = cleaned.replace(/SOP[-_]\d+[-_][A-Za-z_]+\.docx/g, (match) => getFriendlyName(match));
  cleaned = cleaned.replace(/maintenance[-_]logs\.xlsx/gi, 'Maintenance Records');
  cleaned = cleaned.replace(/machines\.xlsx/gi, 'Machine Inventory');

  // Remove internal markers
  cleaned = cleaned.replace(/\[Document \d+:.*?\]/g, '');
  cleaned = cleaned.replace(/sectionIndex:\s*\d+/gi, '');
  cleaned = cleaned.replace(/score:\s*[\d.]+/gi, '');
  cleaned = cleaned.replace(/═+\s*(RETRIEVED|STRUCTURED)\s*(CONTEXT|EVIDENCE)\s*═+/g, '');
  cleaned = cleaned.replace(/📋 DOCUMENT SECTIONS:/g, '');
  cleaned = cleaned.replace(/📄 EVIDENCE —.*?:/g, '');

  return cleaned;
}

/**
 * Fix common markdown formatting issues
 */
function fixMarkdownFormatting(text) {
  let formatted = text;

  // Ensure headings have blank line before them
  formatted = formatted.replace(/([^\n])\n(#{1,3}\s)/g, '$1\n\n$2');

  // Ensure lists have blank line before them
  formatted = formatted.replace(/([^\n])\n(\d+\.\s|-\s)/g, '$1\n\n$2');

  // Ensure blockquotes have spacing
  formatted = formatted.replace(/([^\n])\n(>)/g, '$1\n\n$2');

  // Collapse excessive newlines
  formatted = formatted.replace(/\n{4,}/g, '\n\n\n');

  // Trim trailing whitespace on lines
  formatted = formatted.split('\n').map(l => l.trimEnd()).join('\n');

  return formatted;
}

/**
 * Remove duplicate sentences in the response
 */
function consolidateDuplicates(text) {
  const lines = text.split('\n');
  const seen = new Set();
  const result = [];

  for (const line of lines) {
    const trimmed = line.trim();

    // Allow empty lines and short content
    if (!trimmed || trimmed.length < 30) {
      result.push(line);
      continue;
    }

    // Normalize for comparison
    const normalized = trimmed
      .replace(/^\d+[\.\)]\s*/, '')
      .replace(/^[-•*]\s*/, '')
      .replace(/\*\*/g, '')
      .toLowerCase()
      .trim();

    if (!seen.has(normalized)) {
      seen.add(normalized);
      result.push(line);
    }
  }

  return result.join('\n');
}

/**
 * Trim response gracefully at a paragraph/section boundary
 */
function trimGracefully(text, maxLength) {
  if (text.length <= maxLength) return text;

  // Try to cut at a section boundary
  const cutPoint = text.lastIndexOf('\n\n', maxLength);
  if (cutPoint > maxLength * 0.7) {
    return text.substring(0, cutPoint).trim();
  }

  // Cut at sentence boundary
  const sentenceCut = text.lastIndexOf('. ', maxLength);
  if (sentenceCut > maxLength * 0.8) {
    return text.substring(0, sentenceCut + 1).trim();
  }

  return text.substring(0, maxLength).trim() + '...';
}

// ─── Citation Builder ───────────────────────────────────────────────────

/**
 * Build professional citations from evidence references
 */
function buildCitations(evidence) {
  if (!evidence.references || evidence.references.length === 0) return [];

  return evidence.references.map(ref => ({
    type: ref.type,
    source: ref.fileName,
    friendlyName: ref.friendlyName,
    sections: ref.sections,
    // Additional display metadata
    icon: getSourceIcon(ref.type),
    label: ref.type
  }));
}

/**
 * Get icon for source type
 */
function getSourceIcon(type) {
  const icons = {
    'SOP Document': '📄',
    'Machine Inventory': '🏭',
    'Maintenance Records': '🔧'
  };
  return icons[type] || '📋';
}

// ─── Utility ────────────────────────────────────────────────────────────

/**
 * Convert filename to friendly display name
 */
function getFriendlyName(fileName) {
  if (!fileName) return 'Unknown';
  const nameMap = {
    'SOP-001_Hydraulic_Press_Maintenance.docx': 'Hydraulic Press Maintenance SOP',
    'SOP-002_CNC_Machine_Maintenance.docx': 'CNC Machine Maintenance SOP',
    'SOP-003_Conveyor_Belt.docx': 'Conveyor Belt Maintenance SOP',
    'maintenance_logs.xlsx': 'Maintenance Records',
    'machines.xlsx': 'Machine Inventory'
  };
  return nameMap[fileName] || fileName.replace(/\.docx$/i, '').replace(/[-_]/g, ' ');
}

export { COMPOSER_CONFIG };
