/**
 * Export Center — copy, print, markdown export for generated outputs
 * Converts structured output objects into exportable text formats.
 */

/**
 * Export a generated output in the specified format
 * @param {string} format - 'copy' | 'print' | 'markdown'
 * @param {Object} output - Generated output object
 */
export function exportOutput(format, output) {
  if (!output) return;

  const text = outputToText(output);

  switch (format) {
    case 'copy':
      copyToClipboard(text);
      break;
    case 'print':
      printContent(text, output.title);
      break;
    case 'markdown':
      downloadAsFile(outputToMarkdown(output), `${slugify(output.title || 'export')}.md`);
      break;
    default:
      copyToClipboard(text);
  }
}

/**
 * Convert any output object to plain text
 */
function outputToText(output) {
  if (!output) return '';
  const lines = [];

  if (output.title) lines.push(output.title, '='.repeat(output.title.length), '');
  if (output.document) lines.push(`Source: ${output.document}`);
  if (output.generatedAt) lines.push(`Generated: ${output.generatedAt}`);
  lines.push('');

  // Training Notes
  if (output.learningObjectives) {
    lines.push('LEARNING OBJECTIVES:', ...output.learningObjectives.map(o => `  • ${o}`), '');
  }
  if (output.overview) lines.push('OVERVIEW:', output.overview, '');
  if (output.keyConcepts) {
    lines.push('KEY CONCEPTS:', ...output.keyConcepts.map(c => `  ${c.term}: ${c.definition}`), '');
  }
  if (output.importantSteps) {
    lines.push('IMPORTANT STEPS:', ...output.importantSteps.map((s, i) => `  ${i + 1}. ${s}`), '');
  }
  if (output.commonMistakes) {
    lines.push('COMMON MISTAKES:', ...output.commonMistakes.map(m => `  ⚠ ${m}`), '');
  }
  if (output.summary) lines.push('SUMMARY:', output.summary, '');

  // Quiz
  if (output.questions) {
    lines.push('QUESTIONS:', '');
    output.questions.forEach((q, i) => {
      lines.push(`${i + 1}. ${q.question}`);
      if (q.options) q.options.forEach((o, oi) => lines.push(`   ${oi === q.correct ? '✓' : ' '} ${String.fromCharCode(65 + oi)}) ${o}`));
      if (q.type === 'true_false') lines.push(`   Answer: ${q.correct ? 'True' : 'False'}`);
      lines.push(`   Explanation: ${q.explanation}`, '');
    });
  }

  // Risk Assessment
  if (output.hazards) {
    lines.push('HAZARDS:', '');
    output.hazards.forEach(h => {
      lines.push(`  ${h.hazard} | ${h.probability} | ${h.severity} | Risk: ${h.riskLevel}`);
      lines.push(`    Controls: ${h.controls}`);
    });
    lines.push('');
  }

  // Maintenance Plan
  if (output.tasks) {
    lines.push('TASKS:', '');
    output.tasks.forEach((t, i) => lines.push(`  ${i + 1}. ${t.task} [${t.frequency}] [${t.duration}] [${t.priority}]`));
    lines.push('');
  }

  // Toolbox Talk
  if (output.keyHazards) lines.push('KEY HAZARDS:', ...output.keyHazards.map(h => `  • ${h}`), '');
  if (output.requiredPPE) lines.push('REQUIRED PPE:', ...output.requiredPPE.map(p => `  • ${p}`), '');
  if (output.keyReminders) lines.push('KEY REMINDERS:', ...output.keyReminders.map(r => `  • ${r}`), '');
  if (output.closingMessage) lines.push('', output.closingMessage);

  // Workflow
  if (output.steps && output.steps[0]?.action) {
    lines.push('WORKFLOW STEPS:', '');
    output.steps.forEach(s => lines.push(`  ${s.step}. ${s.action}${s.critical ? ' [CRITICAL]' : ''}`));
    lines.push('');
  }

  if (output.recommendations) {
    lines.push('RECOMMENDATIONS:', ...output.recommendations.map(r => `  • ${r}`), '');
  }

  return lines.join('\n');
}

/**
 * Convert output to Markdown format
 */
function outputToMarkdown(output) {
  if (!output) return '';
  const lines = [];

  if (output.title) lines.push(`# ${output.title}`, '');
  if (output.document) lines.push(`> Source: ${output.document}`);
  if (output.generatedAt) lines.push(`> Generated: ${output.generatedAt}`, '');

  if (output.learningObjectives) {
    lines.push('## Learning Objectives', ...output.learningObjectives.map(o => `- ${o}`), '');
  }
  if (output.overview) lines.push('## Overview', output.overview, '');
  if (output.keyConcepts) {
    lines.push('## Key Concepts', ...output.keyConcepts.map(c => `- **${c.term}**: ${c.definition}`), '');
  }
  if (output.importantSteps) {
    lines.push('## Important Steps', ...output.importantSteps.map((s, i) => `${i + 1}. ${s}`), '');
  }
  if (output.commonMistakes) {
    lines.push('## Common Mistakes', ...output.commonMistakes.map(m => `- ⚠️ ${m}`), '');
  }

  if (output.hazards) {
    lines.push('## Risk Matrix', '| Hazard | Probability | Severity | Risk | Controls |', '|--------|-------------|----------|------|----------|');
    output.hazards.forEach(h => lines.push(`| ${h.hazard} | ${h.probability} | ${h.severity} | ${h.riskLevel} | ${h.controls} |`));
    lines.push('');
  }

  if (output.tasks) {
    lines.push('## Tasks', '| # | Task | Frequency | Duration | Priority |', '|---|------|-----------|----------|----------|');
    output.tasks.forEach((t, i) => lines.push(`| ${i + 1} | ${t.task} | ${t.frequency} | ${t.duration} | ${t.priority} |`));
    lines.push('');
  }

  if (output.steps && output.steps[0]?.action) {
    lines.push('## Workflow', ...output.steps.map(s => `${s.step}. ${s.action}${s.critical ? ' **[CRITICAL]**' : ''}`), '');
  }

  if (output.summary) lines.push('## Summary', output.summary, '');

  return lines.join('\n');
}

function copyToClipboard(text) {
  navigator.clipboard.writeText(text).catch(() => {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
  });
}

function printContent(text, title) {
  const win = window.open('', '_blank');
  if (win) {
    win.document.write(`<html><head><title>${title || 'Export'}</title><style>body{font-family:system-ui,sans-serif;padding:40px;max-width:800px;margin:0 auto;line-height:1.6;font-size:14px}pre{white-space:pre-wrap;}</style></head><body><pre>${text}</pre></body></html>`);
    win.document.close();
    win.print();
  }
}

function downloadAsFile(content, filename) {
  const blob = new Blob([content], { type: 'text/markdown' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function slugify(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').substring(0, 50);
}
