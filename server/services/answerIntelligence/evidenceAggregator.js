/**
 * Evidence Aggregator — Phase 9
 * 
 * Transforms raw retrieved chunks into structured evidence objects.
 * Merges overlapping content, removes duplicates, groups by topic,
 * and preserves metadata/citations for downstream processing.
 * 
 * Input: Retrieved document chunks, machine data, maintenance logs
 * Output: Structured evidence object grouped by topic with deduplication
 */

const EVIDENCE_CONFIG = {
  duplicateThreshold: 0.75,    // Jaccard similarity to consider duplicate
  minContentLength: 30,        // Minimum chars to consider a chunk meaningful
  maxEvidenceItems: 20,        // Cap to prevent excessive context
  enableLogging: true
};

// Topic classification keywords
const TOPIC_CLASSIFIERS = {
  'safety': ['safety', 'ppe', 'hazard', 'protective', 'caution', 'warning', 'danger', 'loto', 'lock-out', 'tag-out', 'interlock'],
  'procedure': ['step', 'procedure', 'perform', 'execute', 'carry out', 'follow', 'apply', 'ensure', 'verify', 'inspect', 'check'],
  'emergency': ['emergency', 'e-stop', 'emergency stop', 'immediate', 'halt', 'shut down immediately'],
  'troubleshooting': ['troubleshoot', 'diagnose', 'fault', 'error', 'alarm', 'failure', 'problem', 'symptom', 'cause', 'corrective'],
  'preventive': ['preventive', 'schedule', 'frequency', 'daily', 'weekly', 'monthly', 'quarterly', 'annual', 'routine', 'inspection'],
  'startup_shutdown': ['startup', 'shutdown', 'power on', 'power off', 'start-up', 'shut-down', 'warm up', 'cool down'],
  'specifications': ['specification', 'tolerance', 'parameter', 'pressure', 'temperature', 'rpm', 'torque', 'voltage', 'ampere'],
  'tools_materials': ['tool', 'equipment', 'material', 'supply', 'required', 'needed', 'wrench', 'gauge', 'lubricant', 'oil', 'grease'],
  'history': ['history', 'record', 'log', 'previous', 'past', 'last', 'occurred', 'reported', 'date', 'duration']
};

// Warning/caution pattern detection
const WARNING_PATTERNS = [
  /⚠️?\s*(warning|caution|danger|note|important)/i,
  /\b(do not|never|always|must|critical|mandatory)\b/i,
  /\b(high voltage|live wire|pressurized|hot surface|moving parts)\b/i,
  /\b(ppe|helmet|gloves|goggles|ear protection)\b/i,
  /\b(lock.?out|tag.?out|loto)\b/i
];

/**
 * Aggregate evidence from multiple retrieval sources into a structured object
 * 
 * @param {Object} params
 * @param {Array} params.docResults - Retrieved document chunks
 * @param {Array} params.machines - Matching machine records
 * @param {Array} params.logs - Relevant maintenance logs
 * @param {Object} params.queryContext - Query Understanding context
 * @returns {Object} Structured evidence object
 */
export function aggregateEvidence({ docResults = [], machines = [], logs = [], queryContext = {} }) {
  const startTime = Date.now();

  // 1. Extract and normalize document evidence
  const rawEvidence = extractDocumentEvidence(docResults);

  // 2. Deduplicate overlapping content
  const deduplicated = deduplicateEvidence(rawEvidence);

  // 3. Classify into topic groups
  const grouped = groupByTopic(deduplicated, queryContext);

  // 4. Extract warnings and safety notes
  const warnings = extractWarnings(deduplicated);

  // 5. Extract procedural steps (ordered sequences)
  const procedures = extractProcedures(deduplicated);

  // 6. Build machine context
  const machineContext = buildMachineContext(machines);

  // 7. Build maintenance history summary
  const historySummary = buildHistorySummary(logs);

  // 8. Build source references
  const references = buildReferences(docResults, machines, logs);

  // 9. Compute evidence quality metrics
  const quality = computeEvidenceQuality(deduplicated, queryContext);

  const result = {
    summary: buildEvidenceSummary(deduplicated, queryContext),
    topics: grouped,
    procedures,
    warnings,
    machineContext,
    historySummary,
    references,
    quality,
    metadata: {
      totalChunks: docResults.length,
      uniqueEvidence: deduplicated.length,
      duplicatesRemoved: rawEvidence.length - deduplicated.length,
      topicsIdentified: Object.keys(grouped).length,
      warningsFound: warnings.length,
      processingTimeMs: Date.now() - startTime
    }
  };

  if (EVIDENCE_CONFIG.enableLogging) {
    console.log(`[Evidence Aggregator] ${docResults.length} chunks → ${deduplicated.length} unique evidence items | Topics: ${Object.keys(grouped).length} | Warnings: ${warnings.length} | ${result.metadata.processingTimeMs}ms`);
  }

  return result;
}

// ─── Evidence Extraction ────────────────────────────────────────────────

/**
 * Extract individual evidence items from document chunks
 */
function extractDocumentEvidence(docResults) {
  if (!docResults || docResults.length === 0) return [];

  return docResults
    .filter(doc => doc.content && doc.content.trim().length >= EVIDENCE_CONFIG.minContentLength)
    .map((doc, index) => ({
      id: doc.id || `ev-${index}`,
      content: doc.content.trim(),
      heading: doc.heading || '',
      fileName: doc.fileName || '',
      sectionIndex: doc.sectionIndex || 0,
      score: doc.score || 0,
      _metadata: doc._metadata || null,
      topics: [],        // Will be populated during classification
      hasWarning: false,  // Will be checked
      isProcedural: false // Will be checked
    }));
}

// ─── Deduplication ──────────────────────────────────────────────────────

/**
 * Remove duplicate and near-duplicate evidence items
 */
function deduplicateEvidence(evidence) {
  if (evidence.length <= 1) return evidence;

  const kept = [];

  for (const item of evidence) {
    const isDuplicate = kept.some(existing =>
      computeJaccard(existing.content, item.content) > EVIDENCE_CONFIG.duplicateThreshold
    );

    if (!isDuplicate) {
      kept.push(item);
    }
  }

  return kept.slice(0, EVIDENCE_CONFIG.maxEvidenceItems);
}

/**
 * Jaccard similarity on word sets
 */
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

// ─── Topic Classification ───────────────────────────────────────────────

/**
 * Group evidence items by detected topic
 */
function groupByTopic(evidence, queryContext) {
  const groups = {};

  for (const item of evidence) {
    const topics = classifyTopics(item);
    item.topics = topics;

    // Primary topic (first detected or fallback to 'general')
    const primaryTopic = topics.length > 0 ? topics[0] : 'general';

    if (!groups[primaryTopic]) {
      groups[primaryTopic] = [];
    }
    groups[primaryTopic].push(item);
  }

  // Sort within each group by relevance score
  for (const topic of Object.keys(groups)) {
    groups[topic].sort((a, b) => (b.score || 0) - (a.score || 0));
  }

  return groups;
}

/**
 * Classify an evidence item into one or more topics
 */
function classifyTopics(item) {
  const text = `${item.heading} ${item.content}`.toLowerCase();
  const matched = [];

  for (const [topic, keywords] of Object.entries(TOPIC_CLASSIFIERS)) {
    const matchCount = keywords.filter(kw => text.includes(kw)).length;
    if (matchCount >= 2 || (matchCount === 1 && keywords.some(kw => item.heading.toLowerCase().includes(kw)))) {
      matched.push(topic);
    }
  }

  return matched;
}

// ─── Warning Extraction ─────────────────────────────────────────────────

/**
 * Extract safety warnings and cautions from evidence
 */
function extractWarnings(evidence) {
  const warnings = [];
  const seenWarnings = new Set();

  for (const item of evidence) {
    const lines = item.content.split('\n');

    for (const line of lines) {
      const isWarning = WARNING_PATTERNS.some(pattern => pattern.test(line));
      if (isWarning && line.trim().length > 10) {
        const normalized = line.trim().toLowerCase().replace(/[^a-z\s]/g, '');
        if (!seenWarnings.has(normalized)) {
          seenWarnings.add(normalized);
          warnings.push({
            text: line.trim(),
            source: item.fileName,
            heading: item.heading,
            severity: detectWarningSeverity(line)
          });
        }
      }
    }

    // Also check heading-level safety sections
    if (/safety|caution|warning|danger/i.test(item.heading)) {
      item.hasWarning = true;
      // Extract all content as safety-related
      const safetyText = item.content.trim();
      if (safetyText.length > 20 && !seenWarnings.has(safetyText.toLowerCase().substring(0, 50))) {
        seenWarnings.add(safetyText.toLowerCase().substring(0, 50));
        warnings.push({
          text: safetyText,
          source: item.fileName,
          heading: item.heading,
          severity: 'high',
          isFullSection: true
        });
      }
    }
  }

  return warnings;
}

/**
 * Detect warning severity level
 */
function detectWarningSeverity(text) {
  const textLower = text.toLowerCase();
  if (/danger|critical|immediate|life.?threaten/i.test(textLower)) return 'critical';
  if (/warning|high voltage|pressurized|hot|moving parts/i.test(textLower)) return 'high';
  if (/caution|care|attention/i.test(textLower)) return 'medium';
  return 'low';
}

// ─── Procedure Extraction ───────────────────────────────────────────────

/**
 * Extract ordered procedural steps from evidence
 */
function extractProcedures(evidence) {
  const procedures = [];

  for (const item of evidence) {
    const steps = detectOrderedSteps(item.content);
    if (steps.length >= 2) {
      item.isProcedural = true;
      procedures.push({
        title: item.heading,
        steps,
        source: item.fileName,
        sectionIndex: item.sectionIndex
      });
    }
  }

  return procedures;
}

/**
 * Detect numbered or sequential steps in content
 */
function detectOrderedSteps(content) {
  const lines = content.split('\n').map(l => l.trim()).filter(Boolean);
  const steps = [];

  // Pattern 1: Numbered steps (1. Step, 2. Step, etc.)
  const numberedPattern = /^(\d+)[\.\)]\s+(.+)/;
  for (const line of lines) {
    const match = line.match(numberedPattern);
    if (match) {
      steps.push({
        number: parseInt(match[1]),
        text: match[2].trim()
      });
    }
  }

  if (steps.length >= 2) return steps;

  // Pattern 2: Bullet points with action verbs (likely procedural)
  const actionVerbs = /^(press|turn|check|verify|inspect|apply|remove|connect|disconnect|open|close|switch|set|adjust|clean|replace|tighten|loosen|install|align)/i;
  const bulletSteps = [];
  for (const line of lines) {
    const stripped = line.replace(/^[-•*]\s*/, '');
    if (actionVerbs.test(stripped)) {
      bulletSteps.push({
        number: bulletSteps.length + 1,
        text: stripped
      });
    }
  }

  return bulletSteps.length >= 2 ? bulletSteps : [];
}

// ─── Machine Context ────────────────────────────────────────────────────

/**
 * Build structured machine context from machine records
 */
function buildMachineContext(machines) {
  if (!machines || machines.length === 0) return null;

  return machines.map(m => ({
    id: m.Machine_ID,
    name: m.Machine_Name,
    type: m.Machine_Type,
    status: m.Status,
    location: m.Location,
    manufacturer: m.Manufacturer || 'N/A',
    criticality: m.Criticality || 'N/A',
    installDate: m.Installation_Date || null
  }));
}

// ─── History Summary ────────────────────────────────────────────────────

/**
 * Build structured maintenance history summary
 */
function buildHistorySummary(logs) {
  if (!logs || logs.length === 0) return null;

  // Compute summary statistics
  const totalEvents = logs.length;
  const totalDowntime = logs.reduce((sum, l) => sum + (parseFloat(l.Repair_Duration_Hours || l.Downtime_Hours || 0)), 0);
  const avgDowntime = totalEvents > 0 ? totalDowntime / totalEvents : 0;

  // Failure category breakdown
  const categories = {};
  logs.forEach(log => {
    const cat = log.Failure_Category || log.Issue || 'Unknown';
    categories[cat] = (categories[cat] || 0) + 1;
  });

  // Severity breakdown
  const severities = {};
  logs.forEach(log => {
    const sev = log.Severity || 'Unknown';
    severities[sev] = (severities[sev] || 0) + 1;
  });

  // Recent events (last 5)
  const recent = logs.slice(0, 5).map(log => ({
    date: log.Date,
    issue: log.Issue,
    type: log.Maintenance_Type,
    severity: log.Severity,
    duration: log.Repair_Duration_Hours || log.Downtime_Hours,
    rootCause: log.Root_Cause,
    recommendation: log.AI_Recommendation,
    machineName: log._machineName || ''
  }));

  return {
    totalEvents,
    totalDowntimeHours: parseFloat(totalDowntime.toFixed(1)),
    avgDowntimeHours: parseFloat(avgDowntime.toFixed(1)),
    failureCategories: categories,
    severityBreakdown: severities,
    recentEvents: recent,
    dateRange: {
      earliest: logs[logs.length - 1]?.Date || null,
      latest: logs[0]?.Date || null
    }
  };
}

// ─── References ─────────────────────────────────────────────────────────

/**
 * Build source reference list with friendly names
 */
function buildReferences(docResults, machines, logs) {
  const refs = [];
  const seen = new Set();

  // Document references
  if (docResults && docResults.length > 0) {
    for (const doc of docResults) {
      const key = doc.fileName;
      if (key && !seen.has(key)) {
        seen.add(key);
        refs.push({
          type: 'SOP Document',
          fileName: doc.fileName,
          friendlyName: getFriendlyDocName(doc.fileName),
          sections: docResults
            .filter(d => d.fileName === key)
            .map(d => d.heading)
            .filter(Boolean)
        });
      }
    }
  }

  // Machine data reference
  if (machines && machines.length > 0 && !seen.has('machines')) {
    seen.add('machines');
    refs.push({
      type: 'Machine Inventory',
      fileName: 'machines.xlsx',
      friendlyName: 'Machine Inventory',
      sections: machines.map(m => m.Machine_Name || m.Machine_ID)
    });
  }

  // Maintenance log reference
  if (logs && logs.length > 0 && !seen.has('logs')) {
    seen.add('logs');
    refs.push({
      type: 'Maintenance Records',
      fileName: 'maintenance_logs.xlsx',
      friendlyName: 'Maintenance Records',
      sections: [`${logs.length} maintenance events`]
    });
  }

  return refs;
}

/**
 * Convert filename to user-friendly name
 */
function getFriendlyDocName(fileName) {
  if (!fileName) return 'Unknown Document';
  const nameMap = {
    'SOP-001_Hydraulic_Press_Maintenance.docx': 'Hydraulic Press Maintenance SOP',
    'SOP-002_CNC_Machine_Maintenance.docx': 'CNC Machine Maintenance SOP',
    'SOP-003_Conveyor_Belt.docx': 'Conveyor Belt Maintenance SOP'
  };
  return nameMap[fileName] || fileName.replace(/\.docx$/i, '').replace(/[-_]/g, ' ');
}

// ─── Evidence Quality ───────────────────────────────────────────────────

/**
 * Compute quality metrics for the aggregated evidence
 */
function computeEvidenceQuality(evidence, queryContext) {
  if (evidence.length === 0) {
    return { score: 0, level: 'none', factors: [] };
  }

  let score = 0;
  const factors = [];

  // Factor 1: Number of evidence items
  if (evidence.length >= 3) {
    score += 0.2;
    factors.push('Multiple supporting documents');
  } else if (evidence.length >= 1) {
    score += 0.1;
    factors.push('Single supporting document');
  }

  // Factor 2: Relevance scores
  const avgScore = evidence.reduce((sum, e) => sum + (e.score || 0), 0) / evidence.length;
  if (avgScore > 0.7) {
    score += 0.3;
    factors.push('High relevance scores');
  } else if (avgScore > 0.4) {
    score += 0.2;
    factors.push('Moderate relevance scores');
  } else {
    score += 0.05;
    factors.push('Low relevance scores');
  }

  // Factor 3: Source diversity
  const uniqueSources = new Set(evidence.map(e => e.fileName)).size;
  if (uniqueSources > 1) {
    score += 0.15;
    factors.push('Multiple source documents');
  }

  // Factor 4: Procedural content found
  const hasProcedural = evidence.some(e => e.isProcedural);
  if (hasProcedural) {
    score += 0.15;
    factors.push('Structured procedures available');
  }

  // Factor 5: Query intent alignment
  if (queryContext?.intent && evidence.some(e => e.topics.length > 0)) {
    score += 0.2;
    factors.push('Content aligns with query intent');
  }

  const normalizedScore = Math.min(score, 1.0);
  const level = normalizedScore >= 0.7 ? 'high' : normalizedScore >= 0.4 ? 'moderate' : 'low';

  return {
    score: parseFloat(normalizedScore.toFixed(2)),
    level,
    factors
  };
}

// ─── Evidence Summary ───────────────────────────────────────────────────

/**
 * Build a brief textual summary of available evidence
 */
function buildEvidenceSummary(evidence, queryContext) {
  if (evidence.length === 0) return 'No relevant evidence found for this query.';

  const sources = [...new Set(evidence.map(e => getFriendlyDocName(e.fileName)))];
  const topics = [...new Set(evidence.flatMap(e => e.topics))];

  let summary = `Found ${evidence.length} relevant evidence item${evidence.length > 1 ? 's' : ''}`;
  if (sources.length > 0) summary += ` from ${sources.join(', ')}`;
  if (topics.length > 0) summary += ` covering ${topics.join(', ')}`;

  return summary;
}

export { EVIDENCE_CONFIG };
