/**
 * Prompt Builder
 * Assembles the final prompt from components: system prompt, template, context, instructions
 */

import { SYSTEM_PROMPT, getKnowledgeBaseHeader } from './systemPrompt.js';
import { getTemplate } from './templates.js';
import { ORCHESTRATOR_CONFIG } from './config.js';

/**
 * Build the complete system prompt for Bedrock
 * @param {Object} params
 * @param {Object} params.queryContext - From Query Understanding layer
 * @param {Array} params.docResults - Retrieved document sections
 * @param {Array} params.machines - Matching machines
 * @param {Array} params.logs - Relevant maintenance logs
 * @param {Object} params.stats - System statistics { totalMachines, totalLogs }
 * @returns {{ systemPrompt: string, userMessage: string, metadata: Object }}
 */
export function buildPrompt({ queryContext, docResults, machines, logs, stats }) {
  const startTime = Date.now();
  const template = getTemplate(queryContext.intent);
  const config = ORCHESTRATOR_CONFIG;

  // ─── Assemble System Prompt ───────────────────────────────────────
  const parts = [];

  // 1. Core persona
  parts.push(SYSTEM_PROMPT);

  // 2. Knowledge base header
  parts.push(getKnowledgeBaseHeader(stats));

  // 3. Intent-specific template
  parts.push(`\n${template.instructions}`);

  // 4. Answer generation rules
  parts.push(ANSWER_RULES);

  // 5. Formatting instructions
  parts.push(getFormattingInstructions(config));

  // 6. Follow-up instruction
  if (config.followUpQuestions) {
    parts.push(`\nFOLLOW-UP QUESTIONS:
At the end of your response, suggest ${config.followUpCount} relevant follow-up questions the user might ask next. Format as:
---
**Would you also like to know:**
• [question 1]
• [question 2]
• [question 3]`);
  }

  // 7. Confidence handling
  if (config.confidenceHandling && queryContext.confidence < config.lowConfidenceThreshold) {
    parts.push(`\nIMPORTANT: The query intent confidence is LOW (${queryContext.confidence}). If the retrieved context does not clearly answer the question, say: "I found limited information related to your request. The available documentation may not fully cover this topic." Then provide whatever partial information is available.`);
  }

  // 8. Source attribution
  if (config.sourceAttribution) {
    parts.push(`\nSOURCE ATTRIBUTION:
At the end of your response (before follow-up questions), include a brief sources line. Use friendly names:
- "CNC Maintenance SOP" not "SOP-002_CNC_Machine_Maintenance.docx"
- "Maintenance Records" not "maintenance_logs.xlsx"
- "Machine Inventory" not "machines.xlsx"
Format: *Sources: [source 1], [source 2]*`);
  }

  // 9. Retrieved context
  parts.push(buildRetrievedContext(docResults, machines, logs, config));

  const systemPrompt = parts.join('\n');

  // ─── Build User Message ───────────────────────────────────────────
  const userMessage = queryContext.originalQuery;

  // ─── Metadata for logging ─────────────────────────────────────────
  const metadata = {
    templateName: template.name,
    intent: queryContext.intent,
    promptChars: systemPrompt.length,
    estimatedTokens: Math.ceil(systemPrompt.length / 4),
    contextChars: systemPrompt.length - SYSTEM_PROMPT.length,
    docsIncluded: docResults.length,
    logsIncluded: Math.min(logs.length, config.maxLogsInContext),
    machinesIncluded: machines.length,
    buildTimeMs: Date.now() - startTime
  };

  return { systemPrompt, userMessage, metadata };
}

// ─── Private Helpers ──────────────────────────────────────────────────

const ANSWER_RULES = `
ANSWER GENERATION RULES:
1. Read ALL retrieved context before responding
2. Merge duplicate information — never repeat the same content
3. Remove redundant procedures or overlapping steps
4. Consolidate similar information from multiple sources into one explanation
5. Organize information logically by topic, not by source document
6. Use professional maintenance terminology
7. NEVER output flat unstructured text — ALWAYS use headings, bullets, or tables
8. When content contains schedules/frequencies (Daily/Weekly/Monthly), group items by frequency with headings
9. When multiple items exist, ALWAYS use bullet points — never run items together in a paragraph
10. Include a brief "AI Insight" at the end with why this matters and one recommendation
11. If multiple documents say the same thing, state it once with combined authority
12. Never copy large passages verbatim — synthesize and explain
13. If information conflicts between sources, note the discrepancy
14. If information is missing, acknowledge it — never fabricate`;

function getFormattingInstructions(config) {
  return `
FORMATTING:
- Use markdown formatting throughout
- **Bold** for key terms, machine names, and important values
- Numbered lists for sequential procedures
- Bullet points for non-sequential items
- Tables for structured data comparisons
- Use headings (##, ###) to organize long responses
- Use > blockquotes for important warnings
- Keep responses ${config.responseVerbosity === 'concise' ? 'brief and to-the-point' : config.responseVerbosity === 'detailed' ? 'thorough and comprehensive' : 'balanced — thorough but not verbose'}`;
}

function buildRetrievedContext(docResults, machines, logs, config) {
  const parts = ['\n═══ RETRIEVED CONTEXT ═══'];
  let totalChars = 0;

  // Documents (SOPs)
  if (docResults.length > 0) {
    parts.push('\n📋 DOCUMENT SECTIONS:');
    const docsToInclude = docResults.slice(0, config.maxRetrievedDocs);
    docsToInclude.forEach((d, i) => {
      const section = `[${d.heading}] (from ${d.fileName})\n${d.content}`;
      if (totalChars + section.length < config.maxContextChars) {
        parts.push(section);
        totalChars += section.length;
      }
    });
  }

  // Machines
  if (machines.length > 0) {
    parts.push('\n🏭 MACHINE DATA:');
    machines.forEach(m => {
      const line = `${m.Machine_Name} (${m.Machine_ID}) — Type: ${m.Machine_Type}, Status: ${m.Status}, Location: ${m.Location}, Manufacturer: ${m.Manufacturer || 'N/A'}, Criticality: ${m.Criticality || 'N/A'}`;
      parts.push(line);
      totalChars += line.length;
    });
  }

  // Logs
  if (logs.length > 0) {
    const logsToInclude = logs.slice(0, config.maxLogsInContext);
    parts.push(`\n🔧 MAINTENANCE LOGS (${logs.length} total, showing ${logsToInclude.length}):`);
    logsToInclude.forEach(log => {
      const machineName = log._machineName || '';
      const line = `${machineName ? `[${machineName}] ` : ''}${log.Date} | ${log.Issue} | ${log.Maintenance_Type} | Severity: ${log.Severity} | Duration: ${log.Repair_Duration_Hours}h | Root Cause: ${log.Root_Cause} | Action: ${log.AI_Recommendation || 'N/A'}`;
      if (totalChars + line.length < config.maxContextChars) {
        parts.push(line);
        totalChars += line.length;
      }
    });
  }

  if (totalChars === 0) {
    parts.push('\nNo specific context retrieved for this query.');
  }

  return parts.join('\n');
}
