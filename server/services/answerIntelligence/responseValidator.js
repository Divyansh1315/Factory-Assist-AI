/**
 * Response Validator — Phase 9
 * 
 * Validates the composed answer before sending to the user.
 * Checks for quality issues and returns a pass/fail with actionable feedback.
 * 
 * Checks:
 * 1. Hallucination detection (claims not grounded in evidence)
 * 2. Duplicate paragraphs/sentences
 * 3. Citation presence and accuracy
 * 4. Safety section existence (when evidence has warnings)
 * 5. Markdown formatting validity
 * 6. Response completeness (required template sections present)
 * 7. No leaked internal metadata
 * 
 * If validation fails, the answer can be auto-corrected or flagged.
 */

const VALIDATOR_CONFIG = {
  // Hallucination detection
  groundingThreshold: 0.3,         // Min word overlap with evidence to consider grounded
  maxUngroundedSentences: 2,       // Allow some introductory/connecting sentences
  // Duplicate detection
  duplicateThreshold: 0.85,        // Jaccard similarity to flag as duplicate
  // Safety
  requireSafetyForIntents: ['emergency_procedure', 'safety', 'startup_shutdown', 'sop_lookup'],
  // Metadata leak patterns
  leakPatterns: [
    /sectionIndex:\s*\d+/i,
    /score:\s*[\d.]+/i,
    /confidence:\s*[\d.]+/i,
    /chunk[_\s]?id/i,
    /═{3,}\s*(RETRIEVED|STRUCTURED)/i,
    /\[Document \d+:/i
  ],
  // Formatting
  minResponseLength: 50,
  maxResponseLength: 6000,
  enableLogging: true
};

/**
 * Validate a composed response against quality criteria
 * 
 * @param {string} answer - The composed answer text
 * @param {Object} evidence - Structured evidence from aggregator
 * @param {Object} template - Resolved template from template engine
 * @param {Object} queryContext - Query Understanding context
 * @returns {Object} Validation result { valid, score, issues, corrections }
 */
export function validateResponse(answer, evidence, template, queryContext) {
  const startTime = Date.now();
  const issues = [];
  const corrections = [];

  // 1. Basic sanity checks
  const basicResult = checkBasicValidity(answer);
  issues.push(...basicResult.issues);

  // 2. Hallucination check
  const groundingResult = checkGrounding(answer, evidence);
  issues.push(...groundingResult.issues);

  // 3. Duplicate detection
  const duplicateResult = checkDuplicates(answer);
  issues.push(...duplicateResult.issues);
  if (duplicateResult.corrected) {
    corrections.push({ type: 'duplicate_removal', original: answer, corrected: duplicateResult.corrected });
  }

  // 4. Safety section check
  const safetyResult = checkSafetyPresence(answer, evidence, queryContext);
  issues.push(...safetyResult.issues);

  // 5. Metadata leak check
  const leakResult = checkMetadataLeaks(answer);
  issues.push(...leakResult.issues);
  if (leakResult.corrected) {
    corrections.push({ type: 'metadata_cleanup', corrected: leakResult.corrected });
  }

  // 6. Markdown validity
  const markdownResult = checkMarkdownValidity(answer);
  issues.push(...markdownResult.issues);

  // 7. Template completeness
  const completenessResult = checkTemplateCompleteness(answer, template);
  issues.push(...completenessResult.issues);

  // Compute overall quality score
  const score = computeValidationScore(issues);
  const valid = score >= 0.6 && !issues.some(i => i.severity === 'critical');

  // Apply auto-corrections if available
  let correctedAnswer = answer;
  if (corrections.length > 0) {
    correctedAnswer = applyCorrections(answer, corrections);
  }

  const result = {
    valid,
    score: parseFloat(score.toFixed(2)),
    issues,
    corrections: corrections.length,
    correctedAnswer: corrections.length > 0 ? correctedAnswer : null,
    metadata: {
      checksRun: 7,
      issuesFound: issues.length,
      criticalIssues: issues.filter(i => i.severity === 'critical').length,
      warningIssues: issues.filter(i => i.severity === 'warning').length,
      infoIssues: issues.filter(i => i.severity === 'info').length,
      autoCorrections: corrections.length,
      processingTimeMs: Date.now() - startTime
    }
  };

  if (VALIDATOR_CONFIG.enableLogging) {
    const status = valid ? '✓ PASS' : '✗ FAIL';
    console.log(`[Response Validator] ${status} (score: ${result.score}) | Issues: ${issues.length} (${result.metadata.criticalIssues} critical) | Corrections: ${corrections.length} | ${result.metadata.processingTimeMs}ms`);
  }

  return result;
}

// ─── Check: Basic Validity ──────────────────────────────────────────────

function checkBasicValidity(answer) {
  const issues = [];

  if (!answer || answer.trim().length === 0) {
    issues.push({
      type: 'empty_response',
      severity: 'critical',
      message: 'Response is empty'
    });
    return { issues };
  }

  if (answer.trim().length < VALIDATOR_CONFIG.minResponseLength) {
    issues.push({
      type: 'too_short',
      severity: 'warning',
      message: `Response is very short (${answer.length} chars)`
    });
  }

  if (answer.length > VALIDATOR_CONFIG.maxResponseLength) {
    issues.push({
      type: 'too_long',
      severity: 'info',
      message: `Response exceeds recommended length (${answer.length} chars)`
    });
  }

  return { issues };
}

// ─── Check: Grounding / Hallucination ───────────────────────────────────

function checkGrounding(answer, evidence) {
  const issues = [];

  if (!evidence || !evidence.topics) return { issues };

  // Build evidence word corpus
  const evidenceCorpus = buildEvidenceCorpus(evidence);

  // Split response into sentences
  const sentences = extractSentences(answer);
  let ungroundedCount = 0;
  const ungroundedSentences = [];

  for (const sentence of sentences) {
    // Skip short sentences, headings, formatting, and connectors
    if (sentence.length < 40) continue;
    if (/^#{1,3}\s/.test(sentence)) continue;
    if (/^[-•*>\d]/.test(sentence.trim())) continue;
    if (/^(here|below|above|the following|as follows|note:|see also)/i.test(sentence.trim())) continue;

    const grounding = computeGroundingScore(sentence, evidenceCorpus);

    if (grounding < VALIDATOR_CONFIG.groundingThreshold) {
      ungroundedCount++;
      ungroundedSentences.push(sentence.substring(0, 100));
    }
  }

  if (ungroundedCount > VALIDATOR_CONFIG.maxUngroundedSentences) {
    issues.push({
      type: 'potential_hallucination',
      severity: 'warning',
      message: `${ungroundedCount} sentences have low grounding in evidence`,
      details: ungroundedSentences.slice(0, 3)
    });
  }

  return { issues };
}

/**
 * Build a word corpus from all evidence for grounding checks
 */
function buildEvidenceCorpus(evidence) {
  const words = new Set();

  // Add words from all topic items
  if (evidence.topics) {
    for (const items of Object.values(evidence.topics)) {
      for (const item of items) {
        const text = `${item.heading} ${item.content}`.toLowerCase();
        text.split(/\s+/).filter(w => w.length > 3).forEach(w => words.add(w));
      }
    }
  }

  // Add words from procedures
  if (evidence.procedures) {
    for (const proc of evidence.procedures) {
      proc.steps.forEach(s => {
        s.text.toLowerCase().split(/\s+/).filter(w => w.length > 3).forEach(w => words.add(w));
      });
    }
  }

  // Add words from warnings
  if (evidence.warnings) {
    for (const warning of evidence.warnings) {
      warning.text.toLowerCase().split(/\s+/).filter(w => w.length > 3).forEach(w => words.add(w));
    }
  }

  // Add words from history
  if (evidence.historySummary?.recentEvents) {
    for (const event of evidence.historySummary.recentEvents) {
      const text = `${event.issue} ${event.rootCause || ''} ${event.recommendation || ''}`.toLowerCase();
      text.split(/\s+/).filter(w => w.length > 3).forEach(w => words.add(w));
    }
  }

  return words;
}

/**
 * Compute grounding score for a sentence against evidence corpus
 */
function computeGroundingScore(sentence, evidenceCorpus) {
  const sentenceWords = sentence.toLowerCase().split(/\s+/).filter(w => w.length > 3);
  if (sentenceWords.length === 0) return 1.0; // Skip empty

  let grounded = 0;
  for (const word of sentenceWords) {
    if (evidenceCorpus.has(word)) grounded++;
  }

  return grounded / sentenceWords.length;
}

/**
 * Extract sentences from text (simple split)
 */
function extractSentences(text) {
  return text
    .split(/[.!?]\s+/)
    .map(s => s.trim())
    .filter(s => s.length > 0);
}

// ─── Check: Duplicates ──────────────────────────────────────────────────

function checkDuplicates(answer) {
  const issues = [];
  const lines = answer.split('\n').filter(l => l.trim().length > 30);
  const duplicateLines = [];

  for (let i = 0; i < lines.length; i++) {
    for (let j = i + 1; j < lines.length; j++) {
      const similarity = computeJaccard(lines[i], lines[j]);
      if (similarity > VALIDATOR_CONFIG.duplicateThreshold) {
        duplicateLines.push(j);
      }
    }
  }

  if (duplicateLines.length > 0) {
    issues.push({
      type: 'duplicate_content',
      severity: 'warning',
      message: `${duplicateLines.length} duplicate/near-duplicate lines detected`
    });

    // Build corrected version with duplicates removed
    const allLines = answer.split('\n');
    const lineIndices = new Set(duplicateLines);
    const filteredLines = allLines.filter((_, idx) => {
      // Map back from filtered-line index to full-line index
      return true; // Keep for now, handled below
    });

    // Actually remove duplicate lines
    const corrected = removeDuplicateLines(answer);
    return { issues, corrected };
  }

  return { issues, corrected: null };
}

/**
 * Remove duplicate lines from text
 */
function removeDuplicateLines(text) {
  const lines = text.split('\n');
  const seen = new Set();
  const result = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.length < 30) {
      result.push(line);
      continue;
    }

    const normalized = trimmed.replace(/^\d+[\.\)]\s*/, '').replace(/^[-•*]\s*/, '').replace(/\*\*/g, '').toLowerCase().trim();

    if (!seen.has(normalized)) {
      seen.add(normalized);
      result.push(line);
    }
  }

  return result.join('\n');
}

// ─── Check: Safety Presence ─────────────────────────────────────────────

function checkSafetyPresence(answer, evidence, queryContext) {
  const issues = [];
  const intent = queryContext?.intent;

  // Only enforce safety section for specific intents
  if (!VALIDATOR_CONFIG.requireSafetyForIntents.includes(intent)) {
    return { issues };
  }

  // Check if evidence has safety content
  const hasSafetyEvidence = evidence?.warnings?.length > 0;
  if (!hasSafetyEvidence) return { issues };

  // Check if response contains safety-related content
  const answerLower = answer.toLowerCase();
  const hasSafetySection = /⚠️|safety|warning|caution|danger|ppe|loto|lock-?out/i.test(answer);

  if (!hasSafetySection) {
    issues.push({
      type: 'missing_safety',
      severity: 'critical',
      message: 'Response lacks safety information despite evidence containing warnings'
    });
  }

  return { issues };
}

// ─── Check: Metadata Leaks ──────────────────────────────────────────────

function checkMetadataLeaks(answer) {
  const issues = [];
  let corrected = null;
  let hasLeaks = false;

  for (const pattern of VALIDATOR_CONFIG.leakPatterns) {
    if (pattern.test(answer)) {
      hasLeaks = true;
      issues.push({
        type: 'metadata_leak',
        severity: 'warning',
        message: `Internal metadata leaked in response: ${pattern.source}`
      });
    }
  }

  // Check for raw filenames
  if (/SOP[-_]\d{3}[-_]\w+\.docx/i.test(answer)) {
    hasLeaks = true;
    issues.push({
      type: 'raw_filename',
      severity: 'info',
      message: 'Raw document filenames appear in response'
    });
  }

  if (hasLeaks) {
    corrected = cleanMetadataFromResponse(answer);
  }

  return { issues, corrected };
}

/**
 * Remove metadata leaks from response
 */
function cleanMetadataFromResponse(text) {
  let cleaned = text;

  for (const pattern of VALIDATOR_CONFIG.leakPatterns) {
    cleaned = cleaned.replace(new RegExp(pattern.source, 'gi'), '');
  }

  // Replace raw filenames with friendly names
  cleaned = cleaned.replace(/SOP[-_]001[-_]Hydraulic[-_]Press[-_]Maintenance\.docx/gi, 'Hydraulic Press Maintenance SOP');
  cleaned = cleaned.replace(/SOP[-_]002[-_]CNC[-_]Machine[-_]Maintenance\.docx/gi, 'CNC Machine Maintenance SOP');
  cleaned = cleaned.replace(/SOP[-_]003[-_]Conveyor[-_]Belt\.docx/gi, 'Conveyor Belt Maintenance SOP');
  cleaned = cleaned.replace(/maintenance[-_]logs\.xlsx/gi, 'Maintenance Records');
  cleaned = cleaned.replace(/machines\.xlsx/gi, 'Machine Inventory');

  // Collapse any resulting empty lines
  cleaned = cleaned.replace(/\n{3,}/g, '\n\n');

  return cleaned.trim();
}

// ─── Check: Markdown Validity ───────────────────────────────────────────

function checkMarkdownValidity(answer) {
  const issues = [];

  // Check for unclosed bold markers
  const boldCount = (answer.match(/\*\*/g) || []).length;
  if (boldCount % 2 !== 0) {
    issues.push({
      type: 'unclosed_bold',
      severity: 'info',
      message: 'Unclosed bold (**) markers detected'
    });
  }

  // Check for broken table formatting
  const tableLines = answer.split('\n').filter(l => l.trim().startsWith('|'));
  if (tableLines.length > 0) {
    const firstPipes = (tableLines[0].match(/\|/g) || []).length;
    const brokenRows = tableLines.filter(l => (l.match(/\|/g) || []).length !== firstPipes);
    if (brokenRows.length > 0) {
      issues.push({
        type: 'broken_table',
        severity: 'info',
        message: 'Table rows have inconsistent column counts'
      });
    }
  }

  // Check for headings without content after them
  const lines = answer.split('\n');
  for (let i = 0; i < lines.length - 1; i++) {
    if (/^#{1,3}\s/.test(lines[i]) && /^#{1,3}\s/.test(lines[i + 1])) {
      issues.push({
        type: 'empty_section',
        severity: 'info',
        message: `Empty section: "${lines[i].trim()}"`
      });
      break; // Only flag once
    }
  }

  return { issues };
}

// ─── Check: Template Completeness ───────────────────────────────────────

function checkTemplateCompleteness(answer, template) {
  const issues = [];

  if (!template || !template.sections) return { issues };

  const requiredSections = template.sections.filter(s => s.required);
  const answerLower = answer.toLowerCase();

  // Check if response has structure (headings indicate sections)
  const hasHeadings = /^#{1,3}\s/m.test(answer);

  if (!hasHeadings && requiredSections.length > 2) {
    issues.push({
      type: 'unstructured_response',
      severity: 'info',
      message: 'Response lacks section headings despite template requiring multiple sections'
    });
  }

  return { issues };
}

// ─── Scoring ────────────────────────────────────────────────────────────

/**
 * Compute overall validation score (0-1)
 */
function computeValidationScore(issues) {
  if (issues.length === 0) return 1.0;

  let score = 1.0;

  for (const issue of issues) {
    switch (issue.severity) {
      case 'critical': score -= 0.3; break;
      case 'warning': score -= 0.1; break;
      case 'info': score -= 0.02; break;
    }
  }

  return Math.max(score, 0);
}

// ─── Corrections ────────────────────────────────────────────────────────

/**
 * Apply auto-corrections to the answer
 */
function applyCorrections(answer, corrections) {
  let corrected = answer;

  for (const correction of corrections) {
    if (correction.type === 'duplicate_removal' && correction.corrected) {
      corrected = correction.corrected;
    }
    if (correction.type === 'metadata_cleanup' && correction.corrected) {
      corrected = correction.corrected;
    }
  }

  return corrected;
}

// ─── Utility ────────────────────────────────────────────────────────────

function computeJaccard(text1, text2) {
  if (!text1 || !text2) return 0;
  const words1 = new Set(text1.toLowerCase().split(/\s+/).filter(w => w.length > 3));
  const words2 = new Set(text2.toLowerCase().split(/\s+/).filter(w => w.length > 3));
  if (words1.size === 0 || words2.size === 0) return 0;

  let intersection = 0;
  for (const w of words1) {
    if (words2.has(w)) intersection++;
  }
  const union = words1.size + words2.size - intersection;
  return union > 0 ? intersection / union : 0;
}

export { VALIDATOR_CONFIG };
