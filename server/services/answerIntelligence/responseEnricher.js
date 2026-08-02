/**
 * Response Enricher — Phase 9
 * 
 * Enriches the validated response with:
 * 1. Contextual follow-up questions (intelligent, based on current answer)
 * 2. Confidence explanation (why the AI is confident/uncertain)
 * 3. Interactive actions (contextual buttons/links for next steps)
 * 
 * Runs AFTER validation, BEFORE UI rendering.
 * Does not modify the answer text — only appends metadata for the UI.
 */

// ─── Follow-up Question Generator ──────────────────────────────────────

/**
 * Intent-specific follow-up question templates
 * Each entry maps intent → set of contextual follow-up patterns
 */
const FOLLOWUP_PATTERNS = {
  emergency_procedure: {
    patterns: [
      { template: 'What is the startup procedure after emergency stop on {machine}?', requires: 'machine' },
      { template: 'Explain the LOTO procedure for {machine}', requires: 'machine' },
      { template: 'What PPE is required when working on {machine}?', requires: 'machine' },
      { template: 'Show the safety checklist for {machine}', requires: 'machine' },
      { template: 'What should I report after an emergency stop?', requires: null }
    ]
  },
  sop_lookup: {
    patterns: [
      { template: 'Show the troubleshooting guide for {machine}', requires: 'machine' },
      { template: 'What is the preventive maintenance schedule for {machine}?', requires: 'machine' },
      { template: 'What tools are needed for this procedure?', requires: null },
      { template: 'Show safety precautions for {machine}', requires: 'machine' },
      { template: 'What are common issues with {machine}?', requires: 'machine' }
    ]
  },
  troubleshooting: {
    patterns: [
      { template: 'Show maintenance history for {machine}', requires: 'machine' },
      { template: 'What is the corrective action for {component} failure?', requires: 'component' },
      { template: 'When was {machine} last serviced?', requires: 'machine' },
      { template: 'Is this a recurring issue on {machine}?', requires: 'machine' },
      { template: 'What spare parts are needed?', requires: null }
    ]
  },
  maintenance_history: {
    patterns: [
      { template: 'What are the most common failures on {machine}?', requires: 'machine' },
      { template: 'Show downtime trends for {machine}', requires: 'machine' },
      { template: 'What preventive maintenance is recommended?', requires: null },
      { template: 'Compare {machine} reliability with similar machines', requires: 'machine' },
      { template: 'What is the MTBF for {machine}?', requires: 'machine' }
    ]
  },
  machine_status: {
    patterns: [
      { template: 'Show maintenance history for {machine}', requires: 'machine' },
      { template: 'What is the next scheduled maintenance?', requires: null },
      { template: 'Show the SOP for {machine}', requires: 'machine' },
      { template: 'Are there any open issues on {machine}?', requires: 'machine' },
      { template: 'What is the failure trend for this machine type?', requires: null }
    ]
  },
  preventive_maintenance: {
    patterns: [
      { template: 'Show the full SOP for {machine}', requires: 'machine' },
      { template: 'What spare parts should be stocked?', requires: null },
      { template: 'Generate a maintenance checklist for {machine}', requires: 'machine' },
      { template: 'When was the last preventive maintenance done?', requires: 'machine' },
      { template: 'What is the recommended lubrication schedule?', requires: null }
    ]
  },
  safety: {
    patterns: [
      { template: 'Show the emergency stop procedure for {machine}', requires: 'machine' },
      { template: 'What PPE is required in this area?', requires: null },
      { template: 'Explain the LOTO procedure', requires: null },
      { template: 'What are the electrical safety precautions?', requires: null },
      { template: 'Show the safety audit checklist', requires: null }
    ]
  },
  startup_shutdown: {
    patterns: [
      { template: 'What is the emergency stop procedure for {machine}?', requires: 'machine' },
      { template: 'Show the warm-up sequence for {machine}', requires: 'machine' },
      { template: 'What checks should be done before startup?', requires: null },
      { template: 'What is the cooldown procedure?', requires: null },
      { template: 'Show safety precautions for {machine}', requires: 'machine' }
    ]
  },
  failure_analysis: {
    patterns: [
      { template: 'What preventive actions can reduce these failures?', requires: null },
      { template: 'Show failure trends by month', requires: null },
      { template: 'Which machine has the highest failure rate?', requires: null },
      { template: 'What is the cost impact of these failures?', requires: null },
      { template: 'Recommend a maintenance improvement plan', requires: null }
    ]
  },
  recommendation: {
    patterns: [
      { template: 'How do I implement this recommendation?', requires: null },
      { template: 'What is the estimated cost?', requires: null },
      { template: 'Show similar improvements done previously', requires: null },
      { template: 'What is the expected downtime for implementation?', requires: null },
      { template: 'Schedule this maintenance activity', requires: null }
    ]
  },
  statistics: {
    patterns: [
      { template: 'Show breakdown by machine type', requires: null },
      { template: 'What are the failure trends this month?', requires: null },
      { template: 'Which machines need attention?', requires: null },
      { template: 'Compare with last month', requires: null },
      { template: 'Generate a summary report', requires: null }
    ]
  },
  general: {
    patterns: [
      { template: 'Tell me more about {machine}', requires: 'machine' },
      { template: 'Show maintenance history', requires: null },
      { template: 'What are the common issues?', requires: null },
      { template: 'Show factory overview', requires: null },
      { template: 'What machines need attention?', requires: null }
    ]
  }
};

/**
 * Generate contextual follow-up questions based on the current answer context
 * 
 * @param {Object} queryContext - Query Understanding context
 * @param {Object} evidence - Structured evidence
 * @param {number} count - Number of follow-ups to generate (default: 3)
 * @returns {Array<{ text: string, intent: string }>}
 */
export function generateFollowUps(queryContext, evidence, count = 3) {
  const intent = queryContext?.intent || 'general';
  const patterns = FOLLOWUP_PATTERNS[intent] || FOLLOWUP_PATTERNS.general;

  // Extract context for template filling
  const machine = extractMachineContext(queryContext, evidence);
  const component = extractComponentContext(queryContext, evidence);

  // Generate questions by filling templates
  const questions = [];

  for (const pattern of patterns.patterns) {
    // Skip if required context is missing
    if (pattern.requires === 'machine' && !machine) continue;
    if (pattern.requires === 'component' && !component) continue;

    let text = pattern.template;
    if (machine) text = text.replace(/\{machine\}/g, machine);
    if (component) text = text.replace(/\{component\}/g, component);

    // Don't suggest the same question that was just asked
    if (queryContext?.originalQuery && isSimilarToQuery(text, queryContext.originalQuery)) continue;

    questions.push({
      text,
      intent: intent,
      contextual: true
    });

    if (questions.length >= count) break;
  }

  // If we didn't get enough, fill with general suggestions
  if (questions.length < count) {
    const generalPatterns = FOLLOWUP_PATTERNS.general.patterns;
    for (const pattern of generalPatterns) {
      if (questions.length >= count) break;
      if (pattern.requires === 'machine' && !machine) continue;

      let text = pattern.template;
      if (machine) text = text.replace(/\{machine\}/g, machine);

      if (!questions.some(q => q.text === text)) {
        questions.push({ text, intent: 'general', contextual: false });
      }
    }
  }

  return questions.slice(0, count);
}

// ─── Confidence Explanation Engine ──────────────────────────────────────

/**
 * Generate a human-readable confidence explanation
 * 
 * @param {Object} evidence - Structured evidence with quality metrics
 * @param {Object} validationResult - From Response Validator
 * @param {Object} queryContext - Query Understanding context
 * @returns {Object} Confidence explanation
 */
export function explainConfidence(evidence, validationResult, queryContext) {
  const quality = evidence?.quality || { score: 0, level: 'none', factors: [] };
  const validationScore = validationResult?.score || 0;

  // Compute combined confidence
  const combinedScore = (quality.score * 0.6) + (validationScore * 0.4);
  const percentage = Math.round(combinedScore * 100);

  // Build factor list
  const factors = [];
  const sources = [];

  // Source-based factors
  if (evidence?.references) {
    for (const ref of evidence.references) {
      if (ref.type === 'SOP Document') {
        sources.push('SOP Document');
        factors.push({ label: 'Official SOP', present: true, icon: '✓' });
      }
      if (ref.type === 'Machine Inventory') {
        sources.push('Machine Knowledge Base');
        factors.push({ label: 'Machine Knowledge Base', present: true, icon: '✓' });
      }
      if (ref.type === 'Maintenance Records') {
        sources.push('Historical Records');
        factors.push({ label: 'Historical Maintenance Records', present: true, icon: '✓' });
      }
    }
  }

  // Quality-based factors
  if (quality.factors.includes('High relevance scores')) {
    factors.push({ label: 'High relevance match', present: true, icon: '✓' });
  }
  if (quality.factors.includes('Multiple supporting documents')) {
    factors.push({ label: 'Multiple corroborating sources', present: true, icon: '✓' });
  }
  if (quality.factors.includes('Structured procedures available')) {
    factors.push({ label: 'Structured procedure found', present: true, icon: '✓' });
  }

  // Negative factors
  if (validationResult?.issues?.some(i => i.type === 'potential_hallucination')) {
    factors.push({ label: 'Some content has low grounding', present: false, icon: '⚠' });
  }
  if (quality.level === 'low') {
    factors.push({ label: 'Limited evidence available', present: false, icon: '⚠' });
  }

  // Determine confidence level label
  let level;
  if (percentage >= 85) level = 'Very High';
  else if (percentage >= 70) level = 'High';
  else if (percentage >= 50) level = 'Moderate';
  else if (percentage >= 30) level = 'Low';
  else level = 'Very Low';

  return {
    percentage,
    level,
    sources,
    factors,
    explanation: buildConfidenceExplanation(percentage, level, sources, factors)
  };
}

/**
 * Build human-readable confidence explanation text
 */
function buildConfidenceExplanation(percentage, level, sources, factors) {
  if (percentage >= 85) {
    return `This answer is well-supported by ${sources.length} authoritative source${sources.length > 1 ? 's' : ''} including official documentation.`;
  }
  if (percentage >= 70) {
    return `This answer is based on relevant documentation. ${sources.length > 1 ? 'Multiple sources corroborate the information.' : 'Single source supports the response.'}`;
  }
  if (percentage >= 50) {
    return `This answer draws from available documentation but some aspects may need verification with the latest SOP revision.`;
  }
  return `Limited documentation was found for this query. The information provided should be verified with the maintenance team.`;
}

// ─── Interactive Action Generator ───────────────────────────────────────

/**
 * Action types available in the UI
 */
const ACTION_TYPES = {
  OPEN_SOP: { id: 'open_sop', label: 'Open SOP', icon: '📄' },
  VIEW_DASHBOARD: { id: 'view_dashboard', label: 'View Machine Dashboard', icon: '📊' },
  VIEW_HISTORY: { id: 'view_history', label: 'View Maintenance History', icon: '🛠' },
  GENERATE_REPORT: { id: 'generate_report', label: 'Generate Report', icon: '📈' },
  SCHEDULE_MAINTENANCE: { id: 'schedule_maintenance', label: 'Schedule Maintenance', icon: '⚙' },
  DOWNLOAD_PROCEDURE: { id: 'download_procedure', label: 'Download Procedure', icon: '📥' },
  VIEW_CHECKLIST: { id: 'view_checklist', label: 'View Checklist', icon: '✅' },
  COMPARE_MACHINES: { id: 'compare_machines', label: 'Compare Machines', icon: '⚖' }
};

/**
 * Generate contextual interactive actions based on the response
 * 
 * @param {Object} queryContext - Query Understanding context
 * @param {Object} evidence - Structured evidence
 * @returns {Array<Object>} Actions for UI rendering
 */
export function generateActions(queryContext, evidence) {
  const intent = queryContext?.intent || 'general';
  const actions = [];

  // Always available based on evidence type
  if (evidence?.references?.some(r => r.type === 'SOP Document')) {
    const sopRef = evidence.references.find(r => r.type === 'SOP Document');
    actions.push({
      ...ACTION_TYPES.OPEN_SOP,
      data: { fileName: sopRef.fileName, friendlyName: sopRef.friendlyName }
    });
  }

  if (evidence?.machineContext?.length > 0) {
    actions.push({
      ...ACTION_TYPES.VIEW_DASHBOARD,
      data: { machineId: evidence.machineContext[0].id, machineName: evidence.machineContext[0].name }
    });
  }

  if (evidence?.historySummary?.totalEvents > 0) {
    actions.push({
      ...ACTION_TYPES.VIEW_HISTORY,
      data: { machineId: evidence.machineContext?.[0]?.id }
    });
  }

  // Intent-specific actions
  switch (intent) {
    case 'sop_lookup':
    case 'emergency_procedure':
    case 'startup_shutdown':
    case 'preventive_maintenance':
      actions.push({
        ...ACTION_TYPES.DOWNLOAD_PROCEDURE,
        data: { intent, query: queryContext.originalQuery }
      });
      break;

    case 'maintenance_history':
    case 'failure_analysis':
    case 'statistics':
      actions.push({
        ...ACTION_TYPES.GENERATE_REPORT,
        data: { intent, query: queryContext.originalQuery }
      });
      break;

    case 'recommendation':
      actions.push({
        ...ACTION_TYPES.SCHEDULE_MAINTENANCE,
        data: { machineId: evidence.machineContext?.[0]?.id }
      });
      break;

    case 'checklist_generation':
      actions.push({
        ...ACTION_TYPES.VIEW_CHECKLIST,
        data: { query: queryContext.originalQuery }
      });
      break;
  }

  // Cap at 4 actions to avoid UI clutter
  return actions.slice(0, 4);
}

// ─── Full Enrichment Pipeline ───────────────────────────────────────────

/**
 * Run the full response enrichment pipeline
 * 
 * @param {Object} params
 * @param {Object} params.queryContext - Query Understanding context
 * @param {Object} params.evidence - Structured evidence
 * @param {Object} params.validationResult - From Response Validator
 * @returns {Object} Enrichment data for UI
 */
export function enrichResponse({ queryContext, evidence, validationResult }) {
  return {
    followUps: generateFollowUps(queryContext, evidence),
    confidence: explainConfidence(evidence, validationResult, queryContext),
    actions: generateActions(queryContext, evidence)
  };
}

// ─── Utility Functions ──────────────────────────────────────────────────

/**
 * Extract machine name for template filling
 */
function extractMachineContext(queryContext, evidence) {
  // Try from query context entities
  if (queryContext?.entities?.machines?.length > 0) {
    return queryContext.entities.machines[0];
  }
  if (queryContext?.entities?.machineTypes?.length > 0) {
    // Convert type to friendly name
    const type = queryContext.entities.machineTypes[0];
    return type.charAt(0).toUpperCase() + type.slice(1);
  }
  // Try from evidence
  if (evidence?.machineContext?.length > 0) {
    return evidence.machineContext[0].name;
  }
  return null;
}

/**
 * Extract component name for template filling
 */
function extractComponentContext(queryContext, evidence) {
  if (queryContext?.entities?.components?.length > 0) {
    return queryContext.entities.components[0];
  }
  return null;
}

/**
 * Check if a follow-up question is too similar to the original query
 */
function isSimilarToQuery(followUp, originalQuery) {
  const fw = new Set(followUp.toLowerCase().split(/\s+/).filter(w => w.length > 3));
  const qw = new Set(originalQuery.toLowerCase().split(/\s+/).filter(w => w.length > 3));
  if (fw.size === 0 || qw.size === 0) return false;

  let intersection = 0;
  for (const w of fw) {
    if (qw.has(w)) intersection++;
  }

  return (intersection / Math.min(fw.size, qw.size)) > 0.7;
}
