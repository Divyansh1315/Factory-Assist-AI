/**
 * Workspace Generators Service — Sprint 4
 * 
 * Transforms retrieved document content into practical outputs:
 * - Training Notes
 * - Quiz Questions
 * - Toolbox Talk (safety briefing)
 * - Risk Assessment
 * - Maintenance Plan
 * - Workflow Steps
 * 
 * All generators work from already-retrieved content (no extra LLM calls).
 * Outputs are structured for UI rendering and export.
 */

// ─── Training Notes Generator ───────────────────────────────────────────

/**
 * Generate training notes from a document section
 * @param {Object} result - Document section { heading, content, fileName }
 * @returns {Object} Structured training material
 */
export function generateTrainingNotes(result) {
  if (!result || !result.content) return null;

  const heading = result.heading || 'Procedure';
  const content = result.content;
  const lower = content.toLowerCase();

  return {
    title: `Training Notes: ${heading}`,
    document: getFriendlyDocName(result.fileName),
    generatedAt: new Date().toISOString().split('T')[0],
    learningObjectives: generateLearningObjectives(heading, content),
    overview: generateOverview(heading, content),
    keyConcepts: extractKeyConcepts(content),
    importantSteps: extractImportantSteps(content),
    commonMistakes: generateCommonMistakes(heading),
    knowledgeCheck: generateKnowledgeCheck(heading, content),
    summary: generateTrainingSummary(heading, content)
  };
}

function generateLearningObjectives(heading, content) {
  const objectives = [];
  const lower = heading.toLowerCase();

  objectives.push(`Understand the purpose and scope of the ${heading} procedure`);

  if (lower.includes('emergency')) {
    objectives.push('Identify when to activate the emergency stop');
    objectives.push('Execute the emergency stop sequence correctly');
    objectives.push('Understand post-emergency reporting requirements');
  } else if (lower.includes('preventive') || lower.includes('maintenance')) {
    objectives.push('Identify required tools and materials');
    objectives.push('Execute maintenance steps in correct sequence');
    objectives.push('Document completed maintenance activities');
  } else if (lower.includes('startup') || lower.includes('shutdown')) {
    objectives.push('Perform pre-operation safety checks');
    objectives.push('Execute the startup/shutdown sequence safely');
    objectives.push('Verify system readiness before handover');
  } else if (lower.includes('safety')) {
    objectives.push('Identify potential hazards in the work area');
    objectives.push('Select and use appropriate PPE');
    objectives.push('Apply safety protocols consistently');
  } else {
    objectives.push('Follow documented steps accurately');
    objectives.push('Identify safety requirements');
    objectives.push('Know when to escalate issues');
  }

  return objectives.slice(0, 4);
}

function generateOverview(heading, content) {
  const words = content.split(/\s+/).length;
  const steps = (content.match(/^\d+[\.\)]/gm) || []).length;
  return `This section covers "${heading}" and contains ${steps > 0 ? `${steps} procedural steps` : 'detailed guidance'} across approximately ${words} words. Complete understanding of this material is essential for safe and effective operations.`;
}

function extractKeyConcepts(content) {
  const concepts = [];
  const lower = content.toLowerCase();

  if (lower.includes('loto') || lower.includes('lock-out')) concepts.push({ term: 'LOTO', definition: 'Lock-Out/Tag-Out procedure to isolate energy sources before maintenance' });
  if (lower.includes('ppe')) concepts.push({ term: 'PPE', definition: 'Personal Protective Equipment required for the task' });
  if (lower.includes('emergency stop') || lower.includes('e-stop')) concepts.push({ term: 'E-Stop', definition: 'Emergency stop mechanism to immediately halt machine operation' });
  if (lower.includes('preventive')) concepts.push({ term: 'PM', definition: 'Preventive Maintenance — scheduled activities to prevent failures' });
  if (lower.includes('corrective')) concepts.push({ term: 'CM', definition: 'Corrective Maintenance — repair activities after a failure occurs' });
  if (lower.includes('inspection')) concepts.push({ term: 'Inspection', definition: 'Systematic examination to identify wear, damage, or deterioration' });
  if (lower.includes('torque')) concepts.push({ term: 'Torque', definition: 'Rotational force applied to fasteners — must match specifications' });
  if (lower.includes('coolant')) concepts.push({ term: 'Coolant', definition: 'Fluid used to control temperature during machining operations' });

  if (concepts.length === 0) {
    concepts.push({ term: 'SOP', definition: 'Standard Operating Procedure — documented work instructions' });
    concepts.push({ term: 'Compliance', definition: 'Adherence to documented procedures and safety requirements' });
  }

  return concepts.slice(0, 5);
}

function extractImportantSteps(content) {
  const lines = content.split('\n').map(l => l.trim()).filter(Boolean);
  const steps = [];

  for (const line of lines) {
    const match = line.match(/^\d+[\.\)]\s+(.+)/);
    if (match && match[1].length > 15) {
      steps.push(match[1]);
    }
    if (steps.length >= 6) break;
  }

  if (steps.length === 0) {
    const bullets = lines.filter(l => /^[-•*]\s/.test(l)).map(l => l.replace(/^[-•*]\s*/, ''));
    return bullets.slice(0, 5);
  }

  return steps;
}

function generateCommonMistakes(heading) {
  const lower = heading.toLowerCase();
  if (lower.includes('emergency')) return ['Not applying LOTO after E-Stop', 'Restarting without supervisor clearance', 'Failing to record the incident', 'Skipping equipment inspection before restart'];
  if (lower.includes('preventive')) return ['Skipping steps to save time', 'Using incorrect lubricant type', 'Not documenting observations', 'Ignoring minor abnormalities'];
  if (lower.includes('startup')) return ['Skipping warm-up period', 'Not verifying safety interlocks', 'Starting under load', 'Ignoring abnormal sounds'];
  if (lower.includes('safety')) return ['Wearing incomplete PPE', 'Bypassing safety interlocks', 'Working alone on high-risk tasks', 'Not reporting near-misses'];
  return ['Incomplete procedure execution', 'Missing safety precautions', 'Inadequate documentation', 'Not verifying completion'];
}

function generateKnowledgeCheck(heading, content) {
  const questions = [];
  const lower = heading.toLowerCase();

  if (lower.includes('emergency')) {
    questions.push({ q: 'What is the first action when an emergency occurs?', hint: 'Look at step 1 of the procedure' });
    questions.push({ q: 'What must be applied before any inspection after E-Stop?', hint: 'Think about energy isolation' });
  } else if (lower.includes('preventive')) {
    questions.push({ q: 'What tools are required for this maintenance?', hint: 'Check the required tools section' });
    questions.push({ q: 'How often should this maintenance be performed?', hint: 'Look for frequency indicators' });
  } else {
    questions.push({ q: `What is the main purpose of the "${heading}" procedure?`, hint: 'Think about the expected outcome' });
    questions.push({ q: 'What safety precautions must be taken?', hint: 'Look for PPE and LOTO requirements' });
  }

  return questions;
}

function generateTrainingSummary(heading, content) {
  const steps = (content.match(/^\d+[\.\)]/gm) || []).length;
  return `This training covered the "${heading}" procedure. ${steps > 0 ? `It contains ${steps} key steps that must be followed in sequence.` : 'All documented requirements must be followed.'} Always prioritize safety and consult a supervisor if uncertain.`;
}

// ─── Quiz Generator ─────────────────────────────────────────────────────

/**
 * Generate quiz questions from document content
 * @param {Object} result - Document section
 * @returns {Object} Quiz with questions, answers, explanations
 */
export function generateQuiz(result) {
  if (!result || !result.content) return null;

  const heading = result.heading || '';
  const content = result.content;
  const questions = [];

  // Generate Multiple Choice questions
  questions.push(...generateMCQuestions(heading, content));

  // Generate True/False questions
  questions.push(...generateTFQuestions(heading, content));

  return {
    title: `Knowledge Check: ${heading}`,
    document: getFriendlyDocName(result.fileName),
    section: heading,
    totalQuestions: questions.length,
    passingScore: Math.ceil(questions.length * 0.7),
    questions,
    generatedAt: new Date().toISOString().split('T')[0]
  };
}

function generateMCQuestions(heading, content) {
  const questions = [];
  const lower = heading.toLowerCase();

  if (lower.includes('emergency') || lower.includes('stop')) {
    questions.push({
      type: 'multiple_choice',
      question: 'What is the correct first response during an equipment emergency?',
      options: ['Continue operating and observe', 'Press the Emergency Stop button immediately', 'Call a meeting to discuss', 'Turn off the lights'],
      correct: 1,
      explanation: 'The Emergency Stop must be activated immediately to prevent injury or equipment damage.'
    });
    questions.push({
      type: 'multiple_choice',
      question: 'What must be applied after an emergency stop before any inspection?',
      options: ['Fresh paint', 'Lock-Out/Tag-Out (LOTO)', 'A new label', 'Nothing — proceed immediately'],
      correct: 1,
      explanation: 'LOTO prevents accidental restart while personnel are performing inspection or repairs.'
    });
  } else if (lower.includes('preventive') || lower.includes('maintenance')) {
    questions.push({
      type: 'multiple_choice',
      question: 'What is the primary goal of preventive maintenance?',
      options: ['Reduce spare parts inventory', 'Prevent unplanned failures and extend equipment life', 'Increase operator workload', 'Reduce documentation'],
      correct: 1,
      explanation: 'Preventive maintenance addresses potential failures before they occur, reducing downtime and costs.'
    });
  } else if (lower.includes('safety')) {
    questions.push({
      type: 'multiple_choice',
      question: 'When is PPE required?',
      options: ['Only during emergencies', 'Only when the supervisor is watching', 'Whenever entering the work area or performing tasks as specified', 'Only on Mondays'],
      correct: 2,
      explanation: 'PPE must be worn as specified in the procedure, regardless of other circumstances.'
    });
  } else {
    questions.push({
      type: 'multiple_choice',
      question: `What is the purpose of the "${heading}" procedure?`,
      options: ['Optional reference only', 'Mandatory steps for safe and correct execution', 'Historical documentation', 'Supplier marketing material'],
      correct: 1,
      explanation: 'SOPs define mandatory procedures that ensure safety, quality, and consistency.'
    });
  }

  return questions;
}

function generateTFQuestions(heading, content) {
  const questions = [];
  const lower = content.toLowerCase();

  if (lower.includes('loto') || lower.includes('lock-out')) {
    questions.push({
      type: 'true_false',
      question: 'LOTO (Lock-Out/Tag-Out) is optional for routine maintenance.',
      correct: false,
      explanation: 'LOTO is mandatory whenever there is risk of unexpected energization during maintenance.'
    });
  }

  if (lower.includes('supervisor') || lower.includes('approval')) {
    questions.push({
      type: 'true_false',
      question: 'Supervisor approval is required before certain maintenance activities.',
      correct: true,
      explanation: 'Some procedures require supervisor clearance to ensure proper authorization and safety oversight.'
    });
  }

  questions.push({
    type: 'true_false',
    question: 'It is acceptable to skip steps in a procedure if you are experienced.',
    correct: false,
    explanation: 'All documented steps must be followed regardless of experience level to ensure safety and consistency.'
  });

  return questions;
}

// ─── Toolbox Talk Generator ─────────────────────────────────────────────

/**
 * Generate a toolbox talk (5-minute safety briefing) from content
 * @param {Object} result - Document section
 * @returns {Object} Toolbox talk structure
 */
export function generateToolboxTalk(result) {
  if (!result || !result.content) return null;

  const heading = result.heading || '';
  const content = result.content;

  return {
    title: `Toolbox Talk: ${heading}`,
    duration: '5 minutes',
    document: getFriendlyDocName(result.fileName),
    date: new Date().toLocaleDateString(),
    topic: heading,
    keyHazards: extractHazards(content),
    requiredPPE: extractPPE(content),
    keyReminders: generateReminders(heading, content),
    discussionPoints: generateDiscussionPoints(heading),
    closingMessage: `Remember: safety is everyone's responsibility. If you see something unsafe, stop and report it immediately.`,
    generatedAt: new Date().toISOString().split('T')[0]
  };
}

function extractHazards(content) {
  const hazards = [];
  const lower = content.toLowerCase();
  if (lower.includes('electrical') || lower.includes('voltage')) hazards.push('Electrical hazard');
  if (lower.includes('moving parts') || lower.includes('rotating')) hazards.push('Moving/rotating machinery');
  if (lower.includes('pressure') || lower.includes('hydraulic')) hazards.push('High-pressure systems');
  if (lower.includes('hot') || lower.includes('temperature') || lower.includes('burn')) hazards.push('Hot surfaces');
  if (lower.includes('slip') || lower.includes('fall')) hazards.push('Slip/trip/fall hazard');
  if (lower.includes('noise') || lower.includes('loud')) hazards.push('Noise exposure');
  if (lower.includes('chemical') || lower.includes('coolant')) hazards.push('Chemical/fluid exposure');
  if (hazards.length === 0) hazards.push('General machine operation hazards');
  return hazards.slice(0, 4);
}

function extractPPE(content) {
  const ppe = [];
  const lower = content.toLowerCase();
  if (lower.includes('helmet') || lower.includes('hard hat')) ppe.push('Safety Helmet');
  if (lower.includes('gloves')) ppe.push('Safety Gloves');
  if (lower.includes('goggles') || lower.includes('eye')) ppe.push('Safety Goggles');
  if (lower.includes('ear') || lower.includes('hearing')) ppe.push('Ear Protection');
  if (lower.includes('boots') || lower.includes('shoes')) ppe.push('Safety Boots');
  if (ppe.length === 0) ppe.push('Standard PPE per plant requirements');
  return ppe;
}

function generateReminders(heading, content) {
  const reminders = [];
  reminders.push('Always follow the documented procedure — no shortcuts');
  if (content.toLowerCase().includes('loto')) reminders.push('Apply LOTO before any maintenance work');
  if (content.toLowerCase().includes('supervisor')) reminders.push('Inform your supervisor of any abnormalities');
  reminders.push('Report all near-misses and incidents immediately');
  reminders.push('When in doubt, STOP and ASK');
  return reminders.slice(0, 4);
}

function generateDiscussionPoints(heading) {
  return [
    `Has anyone experienced an issue related to "${heading}" recently?`,
    'Are there any concerns about the current procedure?',
    'Does everyone know where the nearest emergency stop is located?',
    'Any questions before we start the shift?'
  ];
}

// ─── Risk Assessment Generator ──────────────────────────────────────────

/**
 * Generate a risk assessment from document content
 * @param {Object} result - Document section
 * @returns {Object} Risk assessment matrix
 */
export function generateRiskAssessment(result) {
  if (!result || !result.content) return null;

  const heading = result.heading || '';
  const content = result.content;
  const hazards = identifyRiskHazards(heading, content);

  return {
    title: `Risk Assessment: ${heading}`,
    document: getFriendlyDocName(result.fileName),
    assessedBy: 'AI-Generated (requires review)',
    date: new Date().toISOString().split('T')[0],
    activity: heading,
    hazards,
    overallRisk: calculateOverallRisk(hazards),
    recommendations: generateRiskRecommendations(heading, content),
    reviewRequired: true,
    disclaimer: 'This AI-generated risk assessment requires validation by a qualified safety officer before implementation.'
  };
}

function identifyRiskHazards(heading, content) {
  const hazards = [];
  const lower = content.toLowerCase();

  if (lower.includes('electrical') || lower.includes('voltage') || lower.includes('power')) {
    hazards.push({ hazard: 'Electrical shock/arc flash', probability: 'Medium', severity: 'High', riskLevel: 'High', controls: 'LOTO, insulated tools, qualified personnel only' });
  }
  if (lower.includes('moving') || lower.includes('rotating') || lower.includes('spindle')) {
    hazards.push({ hazard: 'Contact with moving parts', probability: 'Medium', severity: 'High', riskLevel: 'High', controls: 'Guards in place, LOTO during maintenance, keep clear during operation' });
  }
  if (lower.includes('pressure') || lower.includes('hydraulic')) {
    hazards.push({ hazard: 'High-pressure fluid release', probability: 'Low', severity: 'High', riskLevel: 'Medium', controls: 'Depressurize before maintenance, inspect hoses regularly' });
  }
  if (lower.includes('hot') || lower.includes('temperature')) {
    hazards.push({ hazard: 'Burns from hot surfaces', probability: 'Medium', severity: 'Medium', riskLevel: 'Medium', controls: 'Allow cooling time, use thermal gloves, warning labels' });
  }
  if (lower.includes('slip') || lower.includes('oil') || lower.includes('coolant')) {
    hazards.push({ hazard: 'Slips/falls from fluid spills', probability: 'Medium', severity: 'Medium', riskLevel: 'Medium', controls: 'Clean spills immediately, non-slip footwear, absorbent materials' });
  }
  if (lower.includes('lift') || lower.includes('heavy') || lower.includes('weight')) {
    hazards.push({ hazard: 'Manual handling injury', probability: 'Medium', severity: 'Medium', riskLevel: 'Medium', controls: 'Use lifting aids, team lift for heavy items, proper technique' });
  }

  if (hazards.length === 0) {
    hazards.push({ hazard: 'General operational hazard', probability: 'Low', severity: 'Medium', riskLevel: 'Low', controls: 'Follow SOP, wear PPE, maintain awareness' });
  }

  return hazards;
}

function calculateOverallRisk(hazards) {
  const levels = { 'Critical': 4, 'High': 3, 'Medium': 2, 'Low': 1 };
  const maxRisk = Math.max(...hazards.map(h => levels[h.riskLevel] || 1));
  if (maxRisk >= 4) return { level: 'Critical', color: 'red' };
  if (maxRisk >= 3) return { level: 'High', color: 'orange' };
  if (maxRisk >= 2) return { level: 'Medium', color: 'yellow' };
  return { level: 'Low', color: 'green' };
}

function generateRiskRecommendations(heading, content) {
  const recs = [];
  recs.push('Ensure all personnel are trained on this procedure before execution');
  if (content.toLowerCase().includes('loto')) recs.push('Verify LOTO is applied and tested before work begins');
  recs.push('Conduct a pre-task safety briefing');
  recs.push('Have emergency response plan readily available');
  recs.push('Review and update this assessment annually or after any incident');
  return recs;
}

// ─── Maintenance Plan Generator ─────────────────────────────────────────

/**
 * Generate a preventive maintenance plan from document content
 * @param {Object} result - Document section
 * @returns {Object} Maintenance plan
 */
export function generateMaintenancePlan(result) {
  if (!result || !result.content) return null;

  const heading = result.heading || '';
  const content = result.content;

  return {
    title: `Maintenance Plan: ${heading}`,
    document: getFriendlyDocName(result.fileName),
    machine: detectMachine(result.fileName),
    generatedAt: new Date().toISOString().split('T')[0],
    tasks: generateMaintenanceTasks(heading, content),
    requiredParts: extractParts(content),
    requiredTools: extractTools(content),
    safetyRequirements: extractPPE(content),
    estimatedTotalTime: estimateTotalTime(content),
    frequency: inferFrequency(content),
    responsibleTeam: 'Maintenance Team',
    priority: inferPriority(heading)
  };
}

function generateMaintenanceTasks(heading, content) {
  const tasks = [];
  const lines = content.split('\n').map(l => l.trim()).filter(Boolean);

  for (const line of lines) {
    const match = line.match(/^\d+[\.\)]\s+(.+)/);
    if (match) {
      tasks.push({
        task: match[1],
        frequency: 'Per schedule',
        duration: '5-10 min',
        priority: isCriticalStep(match[1]) ? 'High' : 'Medium'
      });
    }
    if (tasks.length >= 8) break;
  }

  if (tasks.length === 0) {
    tasks.push({ task: 'Perform visual inspection', frequency: 'Daily', duration: '5 min', priority: 'Medium' });
    tasks.push({ task: 'Execute procedure as documented', frequency: 'Per schedule', duration: '15-30 min', priority: 'High' });
    tasks.push({ task: 'Document findings and sign off', frequency: 'Per execution', duration: '5 min', priority: 'Medium' });
  }

  return tasks;
}

function extractParts(content) {
  const lower = content.toLowerCase();
  const parts = [];
  if (lower.includes('filter')) parts.push('Replacement filters');
  if (lower.includes('oil') || lower.includes('lubricant')) parts.push('Lubricant/oil');
  if (lower.includes('seal') || lower.includes('gasket')) parts.push('Seals/gaskets');
  if (lower.includes('belt')) parts.push('Drive belt');
  if (lower.includes('bearing')) parts.push('Bearings');
  if (lower.includes('coolant')) parts.push('Coolant fluid');
  if (parts.length === 0) parts.push('As per maintenance requirements');
  return parts;
}

function extractTools(content) {
  const lower = content.toLowerCase();
  const tools = [];
  if (lower.includes('wrench') || lower.includes('spanner')) tools.push('Wrench set');
  if (lower.includes('screwdriver')) tools.push('Screwdriver set');
  if (lower.includes('gauge') || lower.includes('pressure')) tools.push('Pressure gauge');
  if (lower.includes('multimeter') || lower.includes('electrical')) tools.push('Multimeter');
  if (lower.includes('torque')) tools.push('Torque wrench');
  if (lower.includes('clean') || lower.includes('cloth')) tools.push('Cleaning materials');
  if (tools.length === 0) tools.push('Standard maintenance toolkit');
  return tools;
}

function estimateTotalTime(content) {
  const steps = (content.match(/^\d+[\.\)]/gm) || []).length;
  if (steps >= 10) return '45-60 min';
  if (steps >= 5) return '25-40 min';
  if (steps >= 3) return '15-25 min';
  return '10-20 min';
}

function inferFrequency(content) {
  const lower = content.toLowerCase();
  if (lower.includes('daily')) return 'Daily';
  if (lower.includes('weekly')) return 'Weekly';
  if (lower.includes('monthly')) return 'Monthly';
  if (lower.includes('quarterly')) return 'Quarterly';
  if (lower.includes('annual')) return 'Annually';
  return 'As scheduled';
}

function inferPriority(heading) {
  const lower = heading.toLowerCase();
  if (lower.includes('emergency') || lower.includes('safety') || lower.includes('critical')) return 'Critical';
  if (lower.includes('preventive') || lower.includes('inspection')) return 'High';
  return 'Medium';
}

// ─── Workflow Generator ─────────────────────────────────────────────────

/**
 * Generate a workflow from procedural content
 * @param {Object} result - Document section
 * @returns {Object} Workflow steps
 */
export function generateWorkflow(result) {
  if (!result || !result.content) return null;

  const heading = result.heading || '';
  const content = result.content;
  const steps = [];

  const lines = content.split('\n').map(l => l.trim()).filter(Boolean);
  for (const line of lines) {
    const match = line.match(/^\d+[\.\)]\s+(.+)/);
    if (match) {
      steps.push({
        step: steps.length + 1,
        action: match[1],
        type: categorizeStep(match[1]),
        critical: isCriticalStep(match[1])
      });
    }
  }

  if (steps.length === 0) {
    const bullets = lines.filter(l => /^[-•*]\s/.test(l));
    for (const b of bullets) {
      const text = b.replace(/^[-•*]\s*/, '');
      if (text.length > 10) {
        steps.push({ step: steps.length + 1, action: text, type: categorizeStep(text), critical: isCriticalStep(text) });
      }
      if (steps.length >= 10) break;
    }
  }

  return {
    title: `Workflow: ${heading}`,
    document: getFriendlyDocName(result.fileName),
    steps,
    totalSteps: steps.length,
    estimatedTime: estimateTotalTime(content),
    generatedAt: new Date().toISOString().split('T')[0]
  };
}

function categorizeStep(text) {
  const lower = text.toLowerCase();
  if (lower.includes('check') || lower.includes('verify') || lower.includes('inspect')) return 'verification';
  if (lower.includes('safety') || lower.includes('ppe') || lower.includes('loto')) return 'safety';
  if (lower.includes('record') || lower.includes('document') || lower.includes('report')) return 'documentation';
  if (lower.includes('clean') || lower.includes('lubricate') || lower.includes('replace')) return 'maintenance';
  return 'action';
}

function isCriticalStep(text) {
  return /emergency|loto|lock-out|safety|power off|disconnect|danger|critical|warning/i.test(text);
}

// ─── Utility ────────────────────────────────────────────────────────────

function getFriendlyDocName(fileName) {
  if (!fileName) return 'Unknown Document';
  if (fileName.includes('SOP-001') || fileName.includes('Hydraulic')) return 'Hydraulic Press Maintenance SOP';
  if (fileName.includes('SOP-002') || fileName.includes('CNC')) return 'CNC Machine Maintenance SOP';
  if (fileName.includes('SOP-003') || fileName.includes('Conveyor')) return 'Conveyor Belt Maintenance SOP';
  return fileName.replace('.docx', '').replace(/_/g, ' ');
}

function detectMachine(fileName) {
  if (!fileName) return 'Unknown';
  if (fileName.includes('SOP-001') || fileName.includes('Hydraulic')) return 'Hydraulic Press';
  if (fileName.includes('SOP-002') || fileName.includes('CNC')) return 'CNC Machine';
  if (fileName.includes('SOP-003') || fileName.includes('Conveyor')) return 'Conveyor System';
  return 'General';
}
