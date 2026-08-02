/**
 * Viewer Intelligence Service — Sprint 3
 * 
 * Generates intelligence for the Enterprise Document Viewer:
 * - Section summaries (key points, purpose, prerequisites)
 * - Checklist generation from procedural content
 * - AI insights (why it matters, common mistakes, best practices)
 * - Safety extraction (PPE, hazards, LOTO)
 * - Table of contents generation
 * - Compare mode data
 * 
 * Does NOT modify retrieval. Only enhances document viewing experience.
 */

// ─── Section Summary ────────────────────────────────────────────────────

/**
 * Generate a structured summary for a document section
 * @param {Object} result - Document section { heading, content, fileName }
 * @returns {Object} Summary with key points, purpose, prerequisites, time
 */
export function generateSectionSummary(result) {
  if (!result || !result.content) return null;

  const content = result.content;
  const heading = result.heading || '';

  return {
    purpose: generatePurpose(heading, content),
    keyPoints: extractKeyPoints(content),
    prerequisites: extractPrerequisites(content),
    safetyNotes: extractSafetyNotes(content),
    estimatedTime: estimateCompletionTime(content),
    expectedOutcome: generateOutcome(heading, content)
  };
}

function generatePurpose(heading, content) {
  const lower = heading.toLowerCase();
  if (lower.includes('emergency')) return 'Defines the emergency stop procedure to safely halt machine operation during unsafe conditions.';
  if (lower.includes('startup')) return 'Provides step-by-step startup instructions to safely bring the machine to operational status.';
  if (lower.includes('shutdown')) return 'Describes the proper shutdown sequence to safely power down equipment.';
  if (lower.includes('preventive')) return 'Outlines scheduled maintenance activities to prevent unplanned downtime and extend equipment life.';
  if (lower.includes('troubleshoot')) return 'Provides a systematic diagnostic approach to identify and resolve equipment issues.';
  if (lower.includes('safety')) return 'Defines safety requirements and precautions to protect personnel and equipment.';
  if (lower.includes('inspection')) return 'Describes inspection procedures to verify equipment condition and identify wear or damage.';
  if (lower.includes('lubrication')) return 'Specifies lubrication points, intervals, and correct lubricant types for optimal operation.';
  if (lower.includes('tool')) return 'Lists required tools and equipment needed to perform maintenance activities.';
  if (lower.includes('coolant')) return 'Covers coolant system maintenance including level checks, quality testing, and replacement.';
  return `Provides detailed information about ${heading.toLowerCase()}.`;
}

function extractKeyPoints(content) {
  const points = [];
  const lines = content.split('\n').map(l => l.trim()).filter(Boolean);

  // Extract numbered steps or bullet points
  for (const line of lines) {
    const stripped = line.replace(/^\d+[\.\)]\s*/, '').replace(/^[-•*]\s*/, '');
    if (stripped.length > 15 && stripped.length < 150) {
      points.push(stripped);
    }
    if (points.length >= 5) break;
  }

  // Fallback: first meaningful sentences
  if (points.length === 0) {
    const sentences = content.split(/[.!?]\s+/).filter(s => s.trim().length > 20);
    return sentences.slice(0, 4).map(s => s.trim());
  }

  return points;
}

function extractPrerequisites(content) {
  const prereqs = [];
  const lower = content.toLowerCase();

  if (lower.includes('ppe') || lower.includes('protective')) prereqs.push('Appropriate PPE required');
  if (lower.includes('loto') || lower.includes('lock-out')) prereqs.push('LOTO procedure must be applied');
  if (lower.includes('supervisor') || lower.includes('approval')) prereqs.push('Supervisor approval required');
  if (lower.includes('trained') || lower.includes('qualified')) prereqs.push('Trained personnel only');
  if (lower.includes('power off') || lower.includes('de-energize')) prereqs.push('Equipment must be de-energized');
  if (lower.includes('cool') || lower.includes('temperature')) prereqs.push('Allow equipment to cool');

  return prereqs;
}

function extractSafetyNotes(content) {
  const notes = [];
  const lines = content.split('\n');

  for (const line of lines) {
    const lower = line.toLowerCase();
    if (/warning|caution|danger|safety|ppe|loto|hazard/i.test(lower) && line.trim().length > 10) {
      notes.push(line.trim().replace(/^[-•*]\s*/, ''));
    }
    if (notes.length >= 4) break;
  }

  return notes;
}

function estimateCompletionTime(content) {
  const steps = (content.match(/^\d+[\.\)]/gm) || []).length;
  if (steps >= 10) return '15-20 min';
  if (steps >= 5) return '8-12 min';
  if (steps >= 3) return '5-8 min';

  const words = content.split(/\s+/).length;
  if (words > 500) return '10-15 min';
  if (words > 200) return '5-8 min';
  return '2-5 min';
}

function generateOutcome(heading, content) {
  const lower = heading.toLowerCase();
  if (lower.includes('emergency')) return 'Machine safely stopped, hazard contained, incident recorded.';
  if (lower.includes('startup')) return 'Machine operational and ready for production.';
  if (lower.includes('shutdown')) return 'Machine safely powered down and secured.';
  if (lower.includes('preventive')) return 'Equipment maintained to manufacturer specifications, extending service life.';
  if (lower.includes('inspection')) return 'Equipment condition verified, issues identified and documented.';
  if (lower.includes('troubleshoot')) return 'Root cause identified, corrective action taken, machine restored.';
  return 'Procedure completed successfully as documented.';
}

// ─── Checklist Generation ───────────────────────────────────────────────

/**
 * Generate an actionable checklist from procedural content
 * @param {Object} result - Document section
 * @returns {Object} Checklist with items, safety reminders, sign-off
 */
export function generateChecklist(result) {
  if (!result || !result.content) return null;

  const content = result.content;
  const heading = result.heading || '';
  const items = [];

  // Extract steps from numbered lists
  const lines = content.split('\n').map(l => l.trim()).filter(Boolean);
  for (const line of lines) {
    const numberedMatch = line.match(/^\d+[\.\)]\s+(.+)/);
    if (numberedMatch) {
      items.push({ text: numberedMatch[1], checked: false, critical: isCriticalStep(numberedMatch[1]) });
      continue;
    }

    // Extract from bullet points with action verbs
    const bulletMatch = line.match(/^[-•*]\s+(.+)/);
    if (bulletMatch && /^(press|turn|check|verify|inspect|apply|remove|connect|disconnect|open|close|switch|set|clean|replace|tighten|record|inform|ensure|confirm)/i.test(bulletMatch[1])) {
      items.push({ text: bulletMatch[1], checked: false, critical: isCriticalStep(bulletMatch[1]) });
    }
  }

  // If no structured steps, create from sentences with action verbs
  if (items.length === 0) {
    const sentences = content.split(/[.!?]\s+/);
    for (const sentence of sentences) {
      if (/^(press|turn|check|verify|inspect|apply|remove|switch|set|clean|replace|ensure|confirm)/i.test(sentence.trim())) {
        items.push({ text: sentence.trim(), checked: false, critical: isCriticalStep(sentence) });
      }
      if (items.length >= 10) break;
    }
  }

  // Safety reminders
  const safetyReminders = [];
  if (content.toLowerCase().includes('ppe')) safetyReminders.push('Wear required PPE');
  if (content.toLowerCase().includes('loto')) safetyReminders.push('Verify LOTO is applied');
  if (content.toLowerCase().includes('supervisor')) safetyReminders.push('Inform supervisor');

  return {
    title: `Checklist: ${heading}`,
    items: items.slice(0, 12),
    safetyReminders,
    totalSteps: items.length,
    document: getFriendlyDocName(result.fileName),
    generatedAt: new Date().toISOString().split('T')[0]
  };
}

function isCriticalStep(text) {
  return /emergency|loto|lock-out|safety|power off|disconnect|danger|warning|critical/i.test(text);
}

// ─── AI Insights ────────────────────────────────────────────────────────

/**
 * Generate AI insights for a document section
 * @param {Object} result - Document section
 * @returns {Object} Insights object
 */
export function generateAIInsights(result) {
  if (!result) return null;

  const heading = (result.heading || '').toLowerCase();
  const content = result.content || '';

  return {
    whyItMatters: generateWhyItMatters(heading),
    commonMistakes: generateCommonMistakes(heading, content),
    bestPractices: generateBestPractices(heading, content),
    typicalTime: estimateCompletionTime(content),
    frequency: inferFrequency(content),
    businessImpact: generateBusinessImpact(heading)
  };
}

function generateWhyItMatters(heading) {
  if (heading.includes('emergency')) return 'Proper emergency stop execution prevents injuries and equipment damage. Incorrect procedure can lead to trapped energy release.';
  if (heading.includes('preventive')) return 'Preventive maintenance reduces unplanned downtime by 40-60% and extends equipment lifespan significantly.';
  if (heading.includes('safety')) return 'Safety procedures protect personnel from equipment hazards. Non-compliance can result in injuries and regulatory penalties.';
  if (heading.includes('startup')) return 'Correct startup sequence prevents mechanical shock, ensures proper warm-up, and verifies all safety systems are active.';
  if (heading.includes('lubrication')) return 'Proper lubrication reduces friction and wear, preventing premature bearing and component failures.';
  if (heading.includes('inspection')) return 'Regular inspections catch developing issues before they cause failures, reducing repair costs and downtime.';
  if (heading.includes('troubleshoot')) return 'Systematic troubleshooting reduces mean time to repair (MTTR) and prevents recurring failures.';
  return 'Following documented procedures ensures consistency, safety, and equipment reliability.';
}

function generateCommonMistakes(heading, content) {
  const mistakes = [];
  if (heading.includes('emergency')) {
    mistakes.push('Not applying LOTO after emergency stop');
    mistakes.push('Attempting to restart without supervisor clearance');
    mistakes.push('Failing to record the incident');
  } else if (heading.includes('preventive') || heading.includes('maintenance')) {
    mistakes.push('Skipping steps to save time');
    mistakes.push('Using incorrect lubricant type or grade');
    mistakes.push('Not documenting findings');
  } else if (heading.includes('startup')) {
    mistakes.push('Skipping warm-up period');
    mistakes.push('Not verifying safety interlocks');
    mistakes.push('Starting under load without gradual ramp-up');
  } else {
    mistakes.push('Incomplete procedure execution');
    mistakes.push('Missing safety precautions');
    mistakes.push('Inadequate documentation');
  }
  return mistakes.slice(0, 3);
}

function generateBestPractices(heading, content) {
  const practices = [];
  practices.push('Always complete all steps in documented order');
  if (content.toLowerCase().includes('ppe') || content.toLowerCase().includes('safety')) {
    practices.push('Verify PPE before starting any procedure');
  }
  practices.push('Document any deviations or observations');
  practices.push('Report abnormalities to the maintenance supervisor');
  return practices.slice(0, 4);
}

function inferFrequency(content) {
  const lower = content.toLowerCase();
  if (lower.includes('daily')) return 'Daily';
  if (lower.includes('weekly')) return 'Weekly';
  if (lower.includes('monthly')) return 'Monthly';
  if (lower.includes('quarterly')) return 'Quarterly';
  if (lower.includes('annual')) return 'Annually';
  if (lower.includes('every shift')) return 'Every Shift';
  return 'As needed';
}

function generateBusinessImpact(heading) {
  if (heading.includes('emergency')) return 'Critical — directly impacts personnel safety and regulatory compliance.';
  if (heading.includes('preventive')) return 'High — prevents costly unplanned downtime and extends asset life.';
  if (heading.includes('safety')) return 'Critical — non-compliance risks injuries, fines, and production stoppages.';
  if (heading.includes('troubleshoot')) return 'High — reduces MTTR and production losses from equipment failures.';
  return 'Medium — supports operational efficiency and equipment reliability.';
}

// ─── Safety Extraction ──────────────────────────────────────────────────

/**
 * Extract structured safety information from content
 * @param {Object} result - Document section
 * @returns {Object|null} Safety card data or null if no safety content
 */
export function extractSafetyCard(result) {
  if (!result || !result.content) return null;

  const content = result.content.toLowerCase();
  const hasSafety = /safety|ppe|hazard|loto|lock-out|danger|warning|caution|protective/i.test(content);

  if (!hasSafety) return null;

  const ppeItems = [];
  if (content.includes('helmet') || content.includes('hard hat')) ppeItems.push('Safety Helmet');
  if (content.includes('gloves') || content.includes('hand protection')) ppeItems.push('Safety Gloves');
  if (content.includes('goggles') || content.includes('eye protection')) ppeItems.push('Safety Goggles');
  if (content.includes('ear') || content.includes('hearing')) ppeItems.push('Ear Protection');
  if (content.includes('boots') || content.includes('safety shoes')) ppeItems.push('Safety Boots');
  if (content.includes('apron') || content.includes('coverall')) ppeItems.push('Protective Clothing');
  if (content.includes('face shield')) ppeItems.push('Face Shield');
  if (content.includes('respirator') || content.includes('mask')) ppeItems.push('Respirator/Mask');
  if (ppeItems.length === 0) ppeItems.push('Standard PPE as per plant requirements');

  const hazards = [];
  if (content.includes('high voltage') || content.includes('electrical')) hazards.push('Electrical hazard');
  if (content.includes('moving parts') || content.includes('rotating')) hazards.push('Moving/rotating parts');
  if (content.includes('pressurized') || content.includes('pressure')) hazards.push('Pressurized systems');
  if (content.includes('hot') || content.includes('temperature') || content.includes('burn')) hazards.push('Hot surfaces/fluids');
  if (content.includes('pinch') || content.includes('crush')) hazards.push('Pinch/crush points');
  if (content.includes('chemical') || content.includes('toxic')) hazards.push('Chemical exposure');
  if (hazards.length === 0) hazards.push('General machine hazards');

  return {
    requiredPPE: ppeItems,
    hazards,
    lotoRequired: content.includes('loto') || content.includes('lock-out') || content.includes('tag-out'),
    supervisorApproval: content.includes('supervisor') || content.includes('approval'),
    warnings: extractSafetyNotes(result.content).slice(0, 3)
  };
}

// ─── Table of Contents ──────────────────────────────────────────────────

/**
 * Generate a table of contents from document content
 * @param {Array} allResults - All search results from the same document
 * @param {string} fileName - Current document filename
 * @returns {Array} TOC entries
 */
export function generateTableOfContents(allResults, fileName) {
  if (!allResults || allResults.length === 0) return [];

  // Filter to same document and sort by section index
  const sameDoc = allResults
    .filter(r => r.fileName === fileName)
    .sort((a, b) => (a.sectionIndex || 0) - (b.sectionIndex || 0));

  return sameDoc.map(section => ({
    id: section.id,
    heading: section.heading,
    sectionIndex: section.sectionIndex,
    hasSteps: /\d+[\.\)]\s/.test(section.content || ''),
    hasSafety: /safety|warning|caution|ppe|loto/i.test(section.content || ''),
    wordCount: (section.content || '').split(/\s+/).length
  }));
}

// ─── Utility ────────────────────────────────────────────────────────────

function getFriendlyDocName(fileName) {
  if (!fileName) return 'Unknown Document';
  if (fileName.includes('SOP-001') || fileName.includes('Hydraulic')) return 'Hydraulic Press Maintenance SOP';
  if (fileName.includes('SOP-002') || fileName.includes('CNC')) return 'CNC Machine Maintenance SOP';
  if (fileName.includes('SOP-003') || fileName.includes('Conveyor')) return 'Conveyor Belt Maintenance SOP';
  return fileName.replace('.docx', '').replace(/_/g, ' ');
}
