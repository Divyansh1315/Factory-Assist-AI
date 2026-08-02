/**
 * Conflict Resolver — Phase 9
 * 
 * Detects conflicts and contradictions across evidence sources before
 * the answer is composed. When conflicts exist, they are surfaced
 * explicitly — never silently resolved.
 * 
 * Detects:
 * - Conflicting procedures (different steps for the same task)
 * - Multiple document revisions (newer vs older)
 * - Contradicting maintenance intervals
 * - Duplicate instructions with different details
 * 
 * Resolution Priority:
 * 1. Latest revision
 * 2. Highest confidence/relevance score
 * 3. Official SOP
 * 4. Maintenance Manual
 * 5. Historical Notes
 */

const CONFLICT_CONFIG = {
  // Similarity threshold to consider two items as covering the same topic
  topicOverlapThreshold: 0.4,
  // Minimum difference in content to flag as conflicting (vs just redundant)
  conflictDifferenceThreshold: 0.3,
  // Source priority (higher = more authoritative)
  sourcePriority: {
    'SOP': 5,
    'maintenance_manual': 4,
    'official_procedure': 4,
    'maintenance_log': 2,
    'historical_note': 1,
    'unknown': 0
  },
  enableLogging: true
};

// Maintenance interval patterns
const INTERVAL_PATTERNS = [
  /every\s+(\d+)\s+(hour|day|week|month|year)s?/gi,
  /(\d+)\s*(hr|h|hours?|days?|weeks?|months?|yearly|annually)/gi,
  /(daily|weekly|monthly|quarterly|semi-annually|annually|yearly)/gi,
  /every\s+(day|week|month|quarter|year)/gi,
  /frequency[:\s]+(\w+)/gi
];

// Numeric value patterns (for specifications)
const NUMERIC_PATTERNS = [
  /(\d+(?:\.\d+)?)\s*(psi|bar|kpa|mpa)/gi,          // Pressure
  /(\d+(?:\.\d+)?)\s*(°?[cf]|celsius|fahrenheit)/gi, // Temperature
  /(\d+(?:\.\d+)?)\s*(rpm|rev\/min)/gi,              // Speed
  /(\d+(?:\.\d+)?)\s*(nm|ft-lb|lb-ft)/gi,           // Torque
  /(\d+(?:\.\d+)?)\s*(v|volt|amp|a|watt|w|kw)/gi,   // Electrical
  /(\d+(?:\.\d+)?)\s*(mm|cm|m|in|inch|ft)/gi,       // Dimensions
  /(\d+(?:\.\d+)?)\s*(ml|l|liter|gallon|gal)/gi     // Volume
];

/**
 * Resolve conflicts across aggregated evidence
 * 
 * @param {Object} evidence - Output from Evidence Aggregator
 * @param {Object} queryContext - Query Understanding context
 * @returns {Object} Conflict resolution result
 */
export function resolveConflicts(evidence, queryContext) {
  const startTime = Date.now();

  const conflicts = [];
  const resolutions = [];

  // 1. Detect procedural conflicts (different steps for same task)
  const proceduralConflicts = detectProceduralConflicts(evidence.procedures);
  conflicts.push(...proceduralConflicts);

  // 2. Detect interval/frequency conflicts
  const intervalConflicts = detectIntervalConflicts(evidence.topics);
  conflicts.push(...intervalConflicts);

  // 3. Detect specification conflicts (different numeric values)
  const specConflicts = detectSpecificationConflicts(evidence.topics);
  conflicts.push(...specConflicts);

  // 4. Detect source revision conflicts
  const revisionConflicts = detectRevisionConflicts(evidence.references);
  conflicts.push(...revisionConflicts);

  // 5. Resolve each conflict using priority hierarchy
  for (const conflict of conflicts) {
    const resolution = resolveConflict(conflict);
    resolutions.push(resolution);
  }

  const result = {
    hasConflicts: conflicts.length > 0,
    conflicts,
    resolutions,
    resolvedEvidence: applyResolutions(evidence, resolutions),
    metadata: {
      conflictsDetected: conflicts.length,
      conflictTypes: [...new Set(conflicts.map(c => c.type))],
      processingTimeMs: Date.now() - startTime
    }
  };

  if (CONFLICT_CONFIG.enableLogging) {
    if (conflicts.length > 0) {
      console.log(`[Conflict Resolver] ${conflicts.length} conflict(s) detected: ${result.metadata.conflictTypes.join(', ')} | ${result.metadata.processingTimeMs}ms`);
    } else {
      console.log(`[Conflict Resolver] No conflicts detected | ${result.metadata.processingTimeMs}ms`);
    }
  }

  return result;
}

// ─── Procedural Conflict Detection ──────────────────────────────────────

/**
 * Detect when multiple procedures exist for the same task with different steps
 */
function detectProceduralConflicts(procedures) {
  if (!procedures || procedures.length < 2) return [];

  const conflicts = [];

  for (let i = 0; i < procedures.length; i++) {
    for (let j = i + 1; j < procedures.length; j++) {
      const procA = procedures[i];
      const procB = procedures[j];

      // Check if they cover the same topic (similar headings)
      const topicSimilarity = computeHeadingSimilarity(procA.title, procB.title);

      if (topicSimilarity > CONFLICT_CONFIG.topicOverlapThreshold) {
        // Same topic — check if steps differ
        const stepSimilarity = computeStepSimilarity(procA.steps, procB.steps);

        if (stepSimilarity < (1 - CONFLICT_CONFIG.conflictDifferenceThreshold)) {
          conflicts.push({
            type: 'procedural',
            severity: 'medium',
            description: `Different procedures found for "${procA.title}"`,
            sourceA: {
              title: procA.title,
              source: procA.source,
              stepCount: procA.steps.length,
              steps: procA.steps
            },
            sourceB: {
              title: procB.title,
              source: procB.source,
              stepCount: procB.steps.length,
              steps: procB.steps
            },
            similarity: parseFloat(stepSimilarity.toFixed(2))
          });
        }
      }
    }
  }

  return conflicts;
}

// ─── Interval Conflict Detection ────────────────────────────────────────

/**
 * Detect contradicting maintenance intervals (e.g., "every 30 days" vs "weekly")
 */
function detectIntervalConflicts(topics) {
  if (!topics) return [];

  const conflicts = [];
  const allEvidence = Object.values(topics).flat();

  // Extract intervals from all evidence
  const intervalsFound = [];

  for (const item of allEvidence) {
    const text = `${item.heading} ${item.content}`;
    const intervals = extractIntervals(text);

    if (intervals.length > 0) {
      intervalsFound.push({
        intervals,
        source: item.fileName,
        heading: item.heading,
        content: item.content.substring(0, 200)
      });
    }
  }

  // Compare intervals for the same activity
  for (let i = 0; i < intervalsFound.length; i++) {
    for (let j = i + 1; j < intervalsFound.length; j++) {
      const a = intervalsFound[i];
      const b = intervalsFound[j];

      // Only conflict if from different sources and covering similar topic
      if (a.source !== b.source) {
        const headingSimilarity = computeHeadingSimilarity(a.heading, b.heading);
        if (headingSimilarity > 0.3) {
          // Check if intervals differ
          const intervalsDiffer = a.intervals.some(ia =>
            b.intervals.some(ib => ia.normalized !== ib.normalized)
          );

          if (intervalsDiffer) {
            conflicts.push({
              type: 'interval',
              severity: 'low',
              description: `Different maintenance intervals specified for similar tasks`,
              sourceA: {
                interval: a.intervals.map(i => i.raw).join(', '),
                source: a.source,
                context: a.heading
              },
              sourceB: {
                interval: b.intervals.map(i => i.raw).join(', '),
                source: b.source,
                context: b.heading
              }
            });
          }
        }
      }
    }
  }

  return conflicts;
}

/**
 * Extract maintenance intervals from text
 */
function extractIntervals(text) {
  const intervals = [];
  const textLower = text.toLowerCase();

  for (const pattern of INTERVAL_PATTERNS) {
    // Reset regex state
    pattern.lastIndex = 0;
    let match;
    while ((match = pattern.exec(textLower)) !== null) {
      intervals.push({
        raw: match[0],
        normalized: normalizeInterval(match[0])
      });
    }
  }

  return intervals;
}

/**
 * Normalize interval to comparable form (days)
 */
function normalizeInterval(intervalStr) {
  const lower = intervalStr.toLowerCase();
  if (lower.includes('daily') || lower.includes('every day')) return 'daily';
  if (lower.includes('weekly') || lower.includes('every week')) return 'weekly';
  if (lower.includes('monthly') || lower.includes('every month')) return 'monthly';
  if (lower.includes('quarterly') || lower.includes('every quarter')) return 'quarterly';
  if (lower.includes('semi-annual')) return 'semi-annually';
  if (lower.includes('annually') || lower.includes('yearly') || lower.includes('every year')) return 'annually';
  return lower.trim();
}

// ─── Specification Conflict Detection ───────────────────────────────────

/**
 * Detect contradicting numeric values (different pressures, temperatures, etc.)
 */
function detectSpecificationConflicts(topics) {
  if (!topics) return [];

  const conflicts = [];
  const allEvidence = Object.values(topics).flat();

  // Extract specs from evidence
  const specsFound = [];

  for (const item of allEvidence) {
    const text = `${item.heading} ${item.content}`;
    const specs = extractSpecifications(text);

    if (specs.length > 0) {
      specsFound.push({
        specs,
        source: item.fileName,
        heading: item.heading
      });
    }
  }

  // Compare specifications from different sources
  for (let i = 0; i < specsFound.length; i++) {
    for (let j = i + 1; j < specsFound.length; j++) {
      const a = specsFound[i];
      const b = specsFound[j];

      if (a.source !== b.source) {
        // Check for same unit type with different values
        for (const specA of a.specs) {
          for (const specB of b.specs) {
            if (specA.unit === specB.unit && specA.value !== specB.value) {
              // Same unit, different value from different sources
              const headingSim = computeHeadingSimilarity(a.heading, b.heading);
              if (headingSim > 0.2) {
                conflicts.push({
                  type: 'specification',
                  severity: 'high',
                  description: `Conflicting ${specA.unit} values: ${specA.raw} vs ${specB.raw}`,
                  sourceA: { value: specA.raw, source: a.source, context: a.heading },
                  sourceB: { value: specB.raw, source: b.source, context: b.heading }
                });
              }
            }
          }
        }
      }
    }
  }

  return conflicts;
}

/**
 * Extract numeric specifications from text
 */
function extractSpecifications(text) {
  const specs = [];

  for (const pattern of NUMERIC_PATTERNS) {
    pattern.lastIndex = 0;
    let match;
    while ((match = pattern.exec(text)) !== null) {
      specs.push({
        raw: match[0],
        value: parseFloat(match[1]),
        unit: match[2].toLowerCase()
      });
    }
  }

  return specs;
}

// ─── Revision Conflict Detection ────────────────────────────────────────

/**
 * Detect when multiple document revisions exist
 */
function detectRevisionConflicts(references) {
  if (!references || references.length < 2) return [];

  // For now, flag if same document type appears multiple times
  // In production, this would check actual revision metadata
  const conflicts = [];
  const sopRefs = references.filter(r => r.type === 'SOP Document');

  if (sopRefs.length > 1) {
    // Multiple SOPs referenced — check if they might be different revisions of same doc
    const fileGroups = {};
    for (const ref of sopRefs) {
      const baseFile = ref.fileName.replace(/_v\d+/i, '').replace(/_rev\d+/i, '');
      if (!fileGroups[baseFile]) fileGroups[baseFile] = [];
      fileGroups[baseFile].push(ref);
    }

    for (const [base, refs] of Object.entries(fileGroups)) {
      if (refs.length > 1) {
        conflicts.push({
          type: 'revision',
          severity: 'low',
          description: `Multiple versions of ${refs[0].friendlyName} found`,
          sources: refs.map(r => ({
            fileName: r.fileName,
            friendlyName: r.friendlyName
          }))
        });
      }
    }
  }

  return conflicts;
}

// ─── Conflict Resolution ────────────────────────────────────────────────

/**
 * Resolve a single conflict using the priority hierarchy
 */
function resolveConflict(conflict) {
  const resolution = {
    conflict,
    strategy: 'explain_both',  // Default: explain both to user
    preferred: null,
    explanation: ''
  };

  // Determine source priorities
  const priorityA = getSourcePriority(conflict.sourceA?.source || '');
  const priorityB = getSourcePriority(conflict.sourceB?.source || '');

  if (priorityA > priorityB) {
    resolution.strategy = 'prefer_a';
    resolution.preferred = 'sourceA';
    resolution.explanation = `Using ${getFriendlySource(conflict.sourceA?.source)} as the primary reference (higher authority).`;
  } else if (priorityB > priorityA) {
    resolution.strategy = 'prefer_b';
    resolution.preferred = 'sourceB';
    resolution.explanation = `Using ${getFriendlySource(conflict.sourceB?.source)} as the primary reference (higher authority).`;
  } else {
    // Same priority — explain both and let user decide
    resolution.strategy = 'explain_both';
    resolution.explanation = `Multiple sources provide different information. Both are presented for your review.`;
  }

  // Override: specification conflicts are always surfaced
  if (conflict.type === 'specification') {
    resolution.strategy = 'explain_both';
    resolution.explanation = `Different values found across sources. Verify the correct specification with the most recent document revision.`;
  }

  return resolution;
}

/**
 * Get source priority score
 */
function getSourcePriority(source) {
  const sourceLower = (source || '').toLowerCase();

  if (sourceLower.includes('sop')) return CONFLICT_CONFIG.sourcePriority['SOP'];
  if (sourceLower.includes('manual')) return CONFLICT_CONFIG.sourcePriority['maintenance_manual'];
  if (sourceLower.includes('log')) return CONFLICT_CONFIG.sourcePriority['maintenance_log'];
  return CONFLICT_CONFIG.sourcePriority['unknown'];
}

/**
 * Get friendly source name
 */
function getFriendlySource(source) {
  if (!source) return 'Unknown source';
  const nameMap = {
    'SOP-001_Hydraulic_Press_Maintenance.docx': 'Hydraulic Press SOP',
    'SOP-002_CNC_Machine_Maintenance.docx': 'CNC Machine SOP',
    'SOP-003_Conveyor_Belt.docx': 'Conveyor Belt SOP'
  };
  return nameMap[source] || source.replace(/\.docx$/i, '').replace(/[-_]/g, ' ');
}

// ─── Apply Resolutions ──────────────────────────────────────────────────

/**
 * Apply conflict resolutions to the evidence object
 * Annotates evidence with resolution metadata but preserves all data
 */
function applyResolutions(evidence, resolutions) {
  // Attach resolution context to the evidence for the Answer Composer
  return {
    ...evidence,
    _conflictResolutions: resolutions,
    _conflictAnnotations: resolutions.map(r => ({
      type: r.conflict.type,
      strategy: r.strategy,
      explanation: r.explanation
    }))
  };
}

// ─── Utility Functions ──────────────────────────────────────────────────

/**
 * Compute heading similarity (word overlap)
 */
function computeHeadingSimilarity(heading1, heading2) {
  if (!heading1 || !heading2) return 0;
  const words1 = new Set(heading1.toLowerCase().split(/\s+/).filter(w => w.length > 2));
  const words2 = new Set(heading2.toLowerCase().split(/\s+/).filter(w => w.length > 2));
  if (words1.size === 0 || words2.size === 0) return 0;

  let intersection = 0;
  for (const w of words1) {
    if (words2.has(w)) intersection++;
  }
  const union = words1.size + words2.size - intersection;
  return union > 0 ? intersection / union : 0;
}

/**
 * Compute step-level similarity between two procedures
 */
function computeStepSimilarity(stepsA, stepsB) {
  if (!stepsA || !stepsB || stepsA.length === 0 || stepsB.length === 0) return 0;

  // Compare step text content
  const textsA = stepsA.map(s => s.text.toLowerCase());
  const textsB = stepsB.map(s => s.text.toLowerCase());

  let matches = 0;
  for (const textA of textsA) {
    const hasMatch = textsB.some(textB => {
      const wordsA = new Set(textA.split(/\s+/).filter(w => w.length > 3));
      const wordsB = new Set(textB.split(/\s+/).filter(w => w.length > 3));
      let overlap = 0;
      for (const w of wordsA) {
        if (wordsB.has(w)) overlap++;
      }
      return wordsA.size > 0 ? (overlap / wordsA.size) > 0.5 : false;
    });
    if (hasMatch) matches++;
  }

  return matches / Math.max(textsA.length, textsB.length);
}

export { CONFLICT_CONFIG };
