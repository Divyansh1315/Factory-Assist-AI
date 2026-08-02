/**
 * Intent-Based Answer Template Engine — Phase 9
 * 
 * Selects the appropriate response structure based on detected intent.
 * Each template defines the sections, ordering, and formatting rules
 * for a specific type of answer.
 * 
 * This is NOT the LLM prompt template (that's in promptOrchestrator/templates.js).
 * This defines the STRUCTURAL template for the final composed answer — what
 * sections to include, in what order, and how to format them.
 * 
 * Input: queryContext (intent, entities), evidence object
 * Output: Template specification that guides the Answer Composer
 */

/**
 * Answer section types
 */
const SECTIONS = {
  EXECUTIVE_SUMMARY: 'executive_summary',
  PROCEDURE_STEPS: 'procedure_steps',
  SAFETY_NOTES: 'safety_notes',
  PPE_REQUIREMENTS: 'ppe_requirements',
  REQUIRED_TOOLS: 'required_tools',
  PROBLEM_STATEMENT: 'problem_statement',
  POSSIBLE_CAUSES: 'possible_causes',
  DIAGNOSTIC_STEPS: 'diagnostic_steps',
  RECOMMENDED_FIX: 'recommended_fix',
  ESCALATION_GUIDANCE: 'escalation_guidance',
  MACHINE_OVERVIEW: 'machine_overview',
  RECENT_MAINTENANCE: 'recent_maintenance',
  FAILURE_TRENDS: 'failure_trends',
  DOWNTIME_SUMMARY: 'downtime_summary',
  RECOMMENDATIONS: 'recommendations',
  RISK_ASSESSMENT: 'risk_assessment',
  BUSINESS_IMPACT: 'business_impact',
  PRIORITY_LEVEL: 'priority_level',
  COMPARISON_TABLE: 'comparison_table',
  KEY_POINTS: 'key_points',
  ACTION_ITEMS: 'action_items',
  RELATED_SOPS: 'related_sops',
  NEXT_ACTIONS: 'next_actions',
  CONFLICT_NOTE: 'conflict_note',
  SUPPORTING_EVIDENCE: 'supporting_evidence'
};

/**
 * Template definitions for each intent type
 */
const ANSWER_TEMPLATES = {
  // ─── Procedure / SOP Lookup ─────────────────────────────────────────
  sop_lookup: {
    name: 'Procedure Response',
    description: 'Structured step-by-step procedure with safety and context',
    sections: [
      { type: SECTIONS.EXECUTIVE_SUMMARY, required: true, maxLength: 150 },
      { type: SECTIONS.SAFETY_NOTES, required: false, condition: 'hasWarnings' },
      { type: SECTIONS.PPE_REQUIREMENTS, required: false, condition: 'hasPPE' },
      { type: SECTIONS.REQUIRED_TOOLS, required: false, condition: 'hasTools' },
      { type: SECTIONS.PROCEDURE_STEPS, required: true },
      { type: SECTIONS.CONFLICT_NOTE, required: false, condition: 'hasConflicts' },
      { type: SECTIONS.SUPPORTING_EVIDENCE, required: false },
      { type: SECTIONS.RELATED_SOPS, required: false },
      { type: SECTIONS.NEXT_ACTIONS, required: true }
    ],
    style: {
      tone: 'instructional',
      verbosity: 'detailed',
      useNumberedSteps: true,
      highlightWarnings: true
    }
  },

  // ─── Emergency Procedure ────────────────────────────────────────────
  emergency_procedure: {
    name: 'Emergency Procedure Response',
    description: 'Urgent, clear emergency instructions with prominent safety warnings',
    sections: [
      { type: SECTIONS.EXECUTIVE_SUMMARY, required: true, maxLength: 100 },
      { type: SECTIONS.SAFETY_NOTES, required: true },
      { type: SECTIONS.PROCEDURE_STEPS, required: true },
      { type: SECTIONS.PPE_REQUIREMENTS, required: false, condition: 'hasPPE' },
      { type: SECTIONS.ESCALATION_GUIDANCE, required: true },
      { type: SECTIONS.NEXT_ACTIONS, required: true }
    ],
    style: {
      tone: 'urgent',
      verbosity: 'concise',
      useNumberedSteps: true,
      highlightWarnings: true,
      prioritizeSafety: true
    }
  },

  // ─── Troubleshooting ────────────────────────────────────────────────
  troubleshooting: {
    name: 'Troubleshooting Response',
    description: 'Diagnostic workflow with causes, solutions, and escalation path',
    sections: [
      { type: SECTIONS.PROBLEM_STATEMENT, required: true, maxLength: 150 },
      { type: SECTIONS.POSSIBLE_CAUSES, required: true },
      { type: SECTIONS.DIAGNOSTIC_STEPS, required: true },
      { type: SECTIONS.RECOMMENDED_FIX, required: true },
      { type: SECTIONS.SAFETY_NOTES, required: false, condition: 'hasWarnings' },
      { type: SECTIONS.ESCALATION_GUIDANCE, required: false },
      { type: SECTIONS.SUPPORTING_EVIDENCE, required: false },
      { type: SECTIONS.NEXT_ACTIONS, required: true }
    ],
    style: {
      tone: 'diagnostic',
      verbosity: 'detailed',
      useNumberedSteps: true,
      useTables: true,
      highlightWarnings: true
    }
  },

  // ─── Maintenance History ────────────────────────────────────────────
  maintenance_history: {
    name: 'Maintenance History Response',
    description: 'Historical summary with trends, patterns, and recommendations',
    sections: [
      { type: SECTIONS.MACHINE_OVERVIEW, required: true },
      { type: SECTIONS.RECENT_MAINTENANCE, required: true },
      { type: SECTIONS.FAILURE_TRENDS, required: false, condition: 'hasHistory' },
      { type: SECTIONS.DOWNTIME_SUMMARY, required: false, condition: 'hasHistory' },
      { type: SECTIONS.RECOMMENDATIONS, required: true },
      { type: SECTIONS.NEXT_ACTIONS, required: true }
    ],
    style: {
      tone: 'analytical',
      verbosity: 'balanced',
      useTables: true,
      useCharts: false,
      highlightTrends: true
    }
  },

  // ─── Machine Status ─────────────────────────────────────────────────
  machine_status: {
    name: 'Machine Status Response',
    description: 'Current machine state with health indicators',
    sections: [
      { type: SECTIONS.MACHINE_OVERVIEW, required: true },
      { type: SECTIONS.RECENT_MAINTENANCE, required: false, condition: 'hasHistory' },
      { type: SECTIONS.RISK_ASSESSMENT, required: false },
      { type: SECTIONS.RECOMMENDATIONS, required: false },
      { type: SECTIONS.NEXT_ACTIONS, required: true }
    ],
    style: {
      tone: 'informational',
      verbosity: 'concise',
      useTables: true
    }
  },

  // ─── Preventive Maintenance ─────────────────────────────────────────
  preventive_maintenance: {
    name: 'Preventive Maintenance Response',
    description: 'Schedule, checklist, and best practices',
    sections: [
      { type: SECTIONS.EXECUTIVE_SUMMARY, required: true, maxLength: 150 },
      { type: SECTIONS.PROCEDURE_STEPS, required: true },
      { type: SECTIONS.REQUIRED_TOOLS, required: false, condition: 'hasTools' },
      { type: SECTIONS.SAFETY_NOTES, required: false, condition: 'hasWarnings' },
      { type: SECTIONS.RECOMMENDATIONS, required: true },
      { type: SECTIONS.RELATED_SOPS, required: false },
      { type: SECTIONS.NEXT_ACTIONS, required: true }
    ],
    style: {
      tone: 'instructional',
      verbosity: 'detailed',
      useNumberedSteps: true,
      useTables: true,
      highlightWarnings: true
    }
  },

  // ─── Safety ─────────────────────────────────────────────────────────
  safety: {
    name: 'Safety Information Response',
    description: 'Safety procedures, PPE requirements, and precautions',
    sections: [
      { type: SECTIONS.EXECUTIVE_SUMMARY, required: true, maxLength: 120 },
      { type: SECTIONS.SAFETY_NOTES, required: true },
      { type: SECTIONS.PPE_REQUIREMENTS, required: true },
      { type: SECTIONS.PROCEDURE_STEPS, required: false },
      { type: SECTIONS.ESCALATION_GUIDANCE, required: false },
      { type: SECTIONS.RELATED_SOPS, required: false },
      { type: SECTIONS.NEXT_ACTIONS, required: true }
    ],
    style: {
      tone: 'authoritative',
      verbosity: 'balanced',
      prioritizeSafety: true,
      highlightWarnings: true
    }
  },

  // ─── Startup/Shutdown ───────────────────────────────────────────────
  startup_shutdown: {
    name: 'Startup/Shutdown Response',
    description: 'Sequential operational procedure',
    sections: [
      { type: SECTIONS.EXECUTIVE_SUMMARY, required: true, maxLength: 100 },
      { type: SECTIONS.SAFETY_NOTES, required: true },
      { type: SECTIONS.REQUIRED_TOOLS, required: false, condition: 'hasTools' },
      { type: SECTIONS.PROCEDURE_STEPS, required: true },
      { type: SECTIONS.CONFLICT_NOTE, required: false, condition: 'hasConflicts' },
      { type: SECTIONS.NEXT_ACTIONS, required: true }
    ],
    style: {
      tone: 'instructional',
      verbosity: 'detailed',
      useNumberedSteps: true,
      highlightWarnings: true
    }
  },

  // ─── Failure Analysis ───────────────────────────────────────────────
  failure_analysis: {
    name: 'Failure Analysis Response',
    description: 'Data-driven failure analysis with patterns and recommendations',
    sections: [
      { type: SECTIONS.EXECUTIVE_SUMMARY, required: true },
      { type: SECTIONS.FAILURE_TRENDS, required: true },
      { type: SECTIONS.POSSIBLE_CAUSES, required: true },
      { type: SECTIONS.RISK_ASSESSMENT, required: false },
      { type: SECTIONS.RECOMMENDATIONS, required: true },
      { type: SECTIONS.BUSINESS_IMPACT, required: false },
      { type: SECTIONS.NEXT_ACTIONS, required: true }
    ],
    style: {
      tone: 'analytical',
      verbosity: 'detailed',
      useTables: true,
      highlightTrends: true
    }
  },

  // ─── Recommendation ─────────────────────────────────────────────────
  recommendation: {
    name: 'Recommendation Response',
    description: 'Actionable recommendation with risk context and priority',
    sections: [
      { type: SECTIONS.RISK_ASSESSMENT, required: true },
      { type: SECTIONS.RECOMMENDATIONS, required: true },
      { type: SECTIONS.BUSINESS_IMPACT, required: false },
      { type: SECTIONS.PRIORITY_LEVEL, required: true },
      { type: SECTIONS.ACTION_ITEMS, required: true },
      { type: SECTIONS.NEXT_ACTIONS, required: true }
    ],
    style: {
      tone: 'advisory',
      verbosity: 'balanced',
      useTables: false,
      highlightPriority: true
    }
  },

  // ─── Statistics ─────────────────────────────────────────────────────
  statistics: {
    name: 'Statistics Response',
    description: 'Data summary with key metrics',
    sections: [
      { type: SECTIONS.EXECUTIVE_SUMMARY, required: true },
      { type: SECTIONS.KEY_POINTS, required: true },
      { type: SECTIONS.FAILURE_TRENDS, required: false, condition: 'hasHistory' },
      { type: SECTIONS.RECOMMENDATIONS, required: false },
      { type: SECTIONS.NEXT_ACTIONS, required: true }
    ],
    style: {
      tone: 'informational',
      verbosity: 'concise',
      useTables: true
    }
  },

  // ─── Checklist Generation ───────────────────────────────────────────
  checklist_generation: {
    name: 'Checklist Response',
    description: 'Actionable checklist with priorities',
    sections: [
      { type: SECTIONS.EXECUTIVE_SUMMARY, required: true, maxLength: 100 },
      { type: SECTIONS.PROCEDURE_STEPS, required: true },
      { type: SECTIONS.SAFETY_NOTES, required: false, condition: 'hasWarnings' },
      { type: SECTIONS.REQUIRED_TOOLS, required: false, condition: 'hasTools' },
      { type: SECTIONS.NEXT_ACTIONS, required: true }
    ],
    style: {
      tone: 'instructional',
      verbosity: 'concise',
      useNumberedSteps: true,
      useCheckboxes: true
    }
  },

  // ─── General / Fallback ─────────────────────────────────────────────
  general: {
    name: 'General Response',
    description: 'Balanced informational response',
    sections: [
      { type: SECTIONS.EXECUTIVE_SUMMARY, required: true },
      { type: SECTIONS.KEY_POINTS, required: true },
      { type: SECTIONS.SAFETY_NOTES, required: false, condition: 'hasWarnings' },
      { type: SECTIONS.RECOMMENDATIONS, required: false },
      { type: SECTIONS.NEXT_ACTIONS, required: true }
    ],
    style: {
      tone: 'informational',
      verbosity: 'balanced',
      useTables: false
    }
  }
};

/**
 * Select the appropriate answer template based on intent and evidence
 * 
 * @param {Object} queryContext - From Query Understanding layer
 * @param {Object} evidence - From Evidence Aggregator
 * @param {Object} conflictResult - From Conflict Resolver
 * @returns {Object} Selected template with resolved section list
 */
export function selectTemplate(queryContext, evidence, conflictResult) {
  const intent = queryContext?.intent || 'general';

  // Get base template
  const template = ANSWER_TEMPLATES[intent] || ANSWER_TEMPLATES.general;

  // Resolve conditional sections based on evidence content
  const resolvedSections = resolveSections(template.sections, evidence, conflictResult);

  // Compute dynamic verbosity based on evidence complexity
  const adjustedStyle = adjustStyle(template.style, evidence, queryContext);

  return {
    name: template.name,
    description: template.description,
    intent,
    sections: resolvedSections,
    style: adjustedStyle,
    metadata: {
      totalSections: resolvedSections.length,
      requiredSections: resolvedSections.filter(s => s.required).length,
      optionalSections: resolvedSections.filter(s => !s.required).length,
      templateName: template.name
    }
  };
}

/**
 * Resolve conditional sections — include/exclude based on evidence content
 */
function resolveSections(sections, evidence, conflictResult) {
  return sections.filter(section => {
    // Always include required sections
    if (section.required) return true;

    // Evaluate conditions for optional sections
    if (!section.condition) return true;

    switch (section.condition) {
      case 'hasWarnings':
        return evidence?.warnings?.length > 0;
      case 'hasPPE':
        return hasPPEContent(evidence);
      case 'hasTools':
        return hasToolsContent(evidence);
      case 'hasHistory':
        return evidence?.historySummary?.totalEvents > 0;
      case 'hasConflicts':
        return conflictResult?.hasConflicts === true;
      default:
        return true;
    }
  });
}

/**
 * Adjust response style based on evidence complexity
 */
function adjustStyle(baseStyle, evidence, queryContext) {
  const style = { ...baseStyle };

  // Adjust verbosity based on evidence richness
  if (evidence) {
    const evidenceCount = Object.values(evidence.topics || {}).flat().length;

    if (evidenceCount <= 1) {
      // Limited evidence — keep concise
      style.verbosity = 'concise';
    } else if (evidenceCount >= 5) {
      // Rich evidence — allow detailed response
      style.verbosity = 'detailed';
    }

    // If procedures are found, ensure numbered steps
    if (evidence.procedures?.length > 0) {
      style.useNumberedSteps = true;
    }

    // If history is available, allow tables
    if (evidence.historySummary?.totalEvents > 3) {
      style.useTables = true;
    }
  }

  return style;
}

/**
 * Check if evidence contains PPE-related content
 */
function hasPPEContent(evidence) {
  if (!evidence) return false;
  const allText = JSON.stringify(evidence.topics || {}).toLowerCase();
  return /\b(ppe|helmet|gloves|goggles|ear\s*protection|safety\s*boots|face\s*shield|apron|respirator)\b/.test(allText);
}

/**
 * Check if evidence contains tools/equipment requirements
 */
function hasToolsContent(evidence) {
  if (!evidence) return false;
  const allText = JSON.stringify(evidence.topics || {}).toLowerCase();
  return /\b(required\s*tools|tools\s*needed|equipment|wrench|screwdriver|gauge|multimeter|torque|calibrat)\b/.test(allText);
}

/**
 * Get the LLM instruction block for a resolved template
 * This generates the structural guidance passed to the Answer Composer's LLM prompt
 * 
 * @param {Object} resolvedTemplate - Output from selectTemplate()
 * @returns {string} Structured instruction for LLM
 */
export function getTemplateInstructions(resolvedTemplate) {
  const { sections, style, name } = resolvedTemplate;

  const parts = [];

  parts.push(`RESPONSE STRUCTURE (${name}):`);
  parts.push(`Organize your response with the following sections in order:\n`);

  for (let i = 0; i < sections.length; i++) {
    const section = sections[i];
    const sectionName = formatSectionName(section.type);
    const required = section.required ? '(Required)' : '(Include if relevant)';
    const lengthHint = section.maxLength ? ` [max ~${section.maxLength} chars]` : '';
    parts.push(`${i + 1}. **${sectionName}** ${required}${lengthHint}`);
  }

  parts.push(`\nSTYLE GUIDELINES:`);
  parts.push(`- Tone: ${style.tone}`);
  parts.push(`- Detail level: ${style.verbosity}`);
  if (style.useNumberedSteps) parts.push(`- Use numbered steps for procedures`);
  if (style.useTables) parts.push(`- Use markdown tables where data allows`);
  if (style.highlightWarnings) parts.push(`- Highlight safety warnings prominently with ⚠️`);
  if (style.prioritizeSafety) parts.push(`- Place safety information BEFORE procedures`);
  if (style.useCheckboxes) parts.push(`- Use checkbox format: - [ ] Item`);

  return parts.join('\n');
}

/**
 * Format a section type constant into a readable heading name
 */
function formatSectionName(sectionType) {
  const nameMap = {
    [SECTIONS.EXECUTIVE_SUMMARY]: 'Executive Summary',
    [SECTIONS.PROCEDURE_STEPS]: 'Step-by-Step Procedure',
    [SECTIONS.SAFETY_NOTES]: 'Safety Considerations',
    [SECTIONS.PPE_REQUIREMENTS]: 'Required PPE',
    [SECTIONS.REQUIRED_TOOLS]: 'Required Tools & Equipment',
    [SECTIONS.PROBLEM_STATEMENT]: 'Problem Description',
    [SECTIONS.POSSIBLE_CAUSES]: 'Possible Causes',
    [SECTIONS.DIAGNOSTIC_STEPS]: 'Diagnostic Steps',
    [SECTIONS.RECOMMENDED_FIX]: 'Recommended Fix',
    [SECTIONS.ESCALATION_GUIDANCE]: 'Escalation Path',
    [SECTIONS.MACHINE_OVERVIEW]: 'Machine Overview',
    [SECTIONS.RECENT_MAINTENANCE]: 'Recent Maintenance Activity',
    [SECTIONS.FAILURE_TRENDS]: 'Failure Trends & Patterns',
    [SECTIONS.DOWNTIME_SUMMARY]: 'Downtime Summary',
    [SECTIONS.RECOMMENDATIONS]: 'Recommendations',
    [SECTIONS.RISK_ASSESSMENT]: 'Risk Assessment',
    [SECTIONS.BUSINESS_IMPACT]: 'Business Impact',
    [SECTIONS.PRIORITY_LEVEL]: 'Priority Level',
    [SECTIONS.COMPARISON_TABLE]: 'Comparison',
    [SECTIONS.KEY_POINTS]: 'Key Points',
    [SECTIONS.ACTION_ITEMS]: 'Action Items',
    [SECTIONS.RELATED_SOPS]: 'Related Documents',
    [SECTIONS.NEXT_ACTIONS]: 'Suggested Next Steps',
    [SECTIONS.CONFLICT_NOTE]: 'Note: Multiple Sources',
    [SECTIONS.SUPPORTING_EVIDENCE]: 'Supporting Evidence'
  };

  return nameMap[sectionType] || sectionType.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

export { SECTIONS, ANSWER_TEMPLATES };
