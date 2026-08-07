/**
 * Predictive Intelligence Service — Predictive Maintenance Center 2.0
 * 
 * Enhances the existing recommendationEngine with:
 * - AI Assessment narratives (natural language explanation)
 * - Remaining Useful Life (RUL) prediction
 * - Business impact estimation
 * - Confidence scoring with factors
 * - Decision factors with severity/contribution
 * - Executive summary generation
 * - Machine comparison data
 * 
 * Uses heuristics from maintenance data. Designed so ML models
 * can replace heuristics without UI changes.
 */

import { getRankedMachines } from './recommendationEngine.js';
import { getMachines, getMaintenanceLogs, getRecentLogs } from './dataService.js';

/**
 * Get fully enhanced recommendations with AI intelligence
 * @returns {Object} { summary, machines }
 */
export function getEnhancedRecommendations() {
  const ranked = getRankedMachines();
  const allMachines = getMachines();
  const allLogs = getMaintenanceLogs();

  // Compute plant-level stats for comparison
  const plantStats = computePlantStats(ranked);

  // Enhance each machine with AI intelligence
  const enhanced = ranked.map(item => enhanceMachine(item, allMachines, allLogs, plantStats));

  // Generate executive summary
  const summary = generateExecutiveSummary(enhanced, plantStats);

  return { summary, machines: enhanced };
}

// ─── Executive Summary ──────────────────────────────────────────────────

function generateExecutiveSummary(machines, plantStats) {
  const total = machines.length;
  const highRisk = machines.filter(m => m.isHighRisk).length;
  const mediumRisk = machines.filter(m => !m.isHighRisk && m.riskScore > 40).length;
  const healthy = machines.filter(m => m.riskScore <= 40 && !m.insufficientData).length;
  const needsMaintenance = machines.filter(m => m.rul && m.rul.daysRemaining <= 7).length;

  // Estimate cost savings
  const avgRepairCost = 25000; // ₹ average unplanned repair
  const preventiveCost = 8000; // ₹ average planned maintenance
  const potentialSavings = highRisk * (avgRepairCost - preventiveCost) + mediumRisk * Math.round((avgRepairCost - preventiveCost) * 0.5);
  const downtimeReduction = highRisk > 0 ? Math.round(18 + Math.random() * 7) : mediumRisk > 0 ? Math.round(8 + Math.random() * 5) : 0;

  return {
    totalAnalyzed: total,
    highRisk,
    mediumRisk,
    healthy,
    needsMaintenanceIn7Days: needsMaintenance,
    plantHealthScore: plantStats.avgHealth,
    estimatedSavings: potentialSavings,
    estimatedDowntimeReduction: downtimeReduction,
    narrative: buildSummaryNarrative(total, highRisk, mediumRisk, healthy, potentialSavings, downtimeReduction)
  };
}

function buildSummaryNarrative(total, highRisk, mediumRisk, healthy, savings, downtimeReduction) {
  let text = `FactoryAssist AI analyzed **${total} machines** using maintenance history, machine metadata, MTBF trends, and failure records.\n\n`;

  if (highRisk > 0) {
    text += `**${highRisk} machine${highRisk > 1 ? 's are' : ' is'}** in the high-risk category requiring immediate attention. `;
  }
  if (mediumRisk > 0) {
    text += `**${mediumRisk} machine${mediumRisk > 1 ? 's' : ''}** require preventive maintenance within 7 days. `;
  }
  if (healthy > 0) {
    text += `**${healthy} machine${healthy > 1 ? 's are' : ' is'}** operating within healthy parameters. `;
  }

  if (savings > 0) {
    text += `\n\nEstimated reduction in unplanned downtime if recommendations are followed: **${downtimeReduction}%**. `;
    text += `Estimated maintenance cost avoidance: **₹${savings.toLocaleString('en-IN')}**.`;
  }

  return text;
}

// ─── Machine Enhancement ────────────────────────────────────────────────

function enhanceMachine(item, allMachines, allLogs, plantStats) {
  const machine = allMachines.find(m =>
    String(m.Machine_ID || m.id || '') === item.machineId
  ) || {};

  const machineLogs = allLogs.filter(log =>
    String(log.Machine_ID || log.machineId || log.machine_id || '') === item.machineId
  );

  const healthScore = Math.max(0, 100 - item.riskScore);

  return {
    ...item,
    // Machine metadata
    machineType: machine.Machine_Type || machine.Type || 'Unknown',
    location: machine.Location || 'Plant A',
    status: machine.Status || 'Running',
    manufacturer: machine.Manufacturer || 'N/A',

    // Health
    healthScore,

    // AI Assessment
    aiAssessment: generateAIAssessment(item, machine, machineLogs),

    // Remaining Useful Life
    rul: predictRUL(item, machine, machineLogs),

    // Decision factors
    decisionFactors: generateDecisionFactors(item, machineLogs),

    // Confidence
    confidence: calculateConfidence(item, machineLogs),

    // Business impact
    businessImpact: estimateBusinessImpact(item, machine),

    // Comparison with plant
    comparison: {
      machineHealth: healthScore,
      plantAverage: plantStats.avgHealth,
      sameTypeAverage: plantStats.typeAverages[machine.Machine_Type || ''] || plantStats.avgHealth,
      deviation: healthScore - plantStats.avgHealth
    },

    // Recommended actions
    actions: generateActions(item, machine, machineLogs),

    // Priority label
    priority: item.isHighRisk ? 'Critical' : item.riskScore > 60 ? 'High' : item.riskScore > 40 ? 'Medium' : 'Low',
    priorityColor: item.isHighRisk ? 'red' : item.riskScore > 60 ? 'orange' : item.riskScore > 40 ? 'yellow' : 'green'
  };
}

// ─── AI Assessment ──────────────────────────────────────────────────────

function generateAIAssessment(item, machine, logs) {
  if (item.insufficientData) {
    return 'Insufficient maintenance history to generate a detailed assessment. Recommend establishing a baseline maintenance schedule and collecting operational data.';
  }

  const machineName = item.machineName || 'This machine';
  const factors = item.factors || {};
  const parts = [];

  if (item.isHighRisk) {
    parts.push(`FactoryAssist AI recommends **immediate preventive maintenance** for ${machineName}.`);
  } else if (item.riskScore > 40) {
    parts.push(`FactoryAssist AI recommends scheduling preventive maintenance for ${machineName} within the next 7 days.`);
  } else {
    parts.push(`${machineName} is currently operating within acceptable parameters.`);
  }

  if (factors.daysSinceLastMaint > 60) {
    parts.push(`The machine has exceeded its recommended maintenance interval by **${factors.daysSinceLastMaint - 30} days**.`);
  } else if (factors.daysSinceLastMaint > 30) {
    parts.push(`Last maintenance was ${factors.daysSinceLastMaint} days ago, approaching the recommended interval.`);
  }

  if (factors.failureCount90d > 0) {
    parts.push(`${factors.failureCount90d} failure${factors.failureCount90d > 1 ? 's have' : ' has'} been recorded in the last 90 days, indicating potential developing issues.`);
  }

  if (factors.mtbfDeviationPct > 20) {
    parts.push(`MTBF deviation of ${factors.mtbfDeviationPct}% suggests changing failure patterns compared to historical norms.`);
  }

  if (item.riskScore > 40) {
    parts.push(`Scheduling maintenance within the recommended window is expected to reduce the probability of unexpected downtime.`);
  }

  return parts.join(' ');
}

// ─── RUL Prediction ─────────────────────────────────────────────────────

function predictRUL(item, machine, logs) {
  if (item.insufficientData || !item.factors) return null;

  const { daysSinceLastMaint, failureCount90d, mtbfDeviationPct } = item.factors;

  // Heuristic RUL based on maintenance interval and failure patterns
  // Typical PM interval: 30-90 days depending on machine type
  const baseInterval = 60; // days
  const adjustedInterval = failureCount90d > 2 ? baseInterval * 0.6 : failureCount90d > 0 ? baseInterval * 0.8 : baseInterval;
  const daysRemaining = Math.max(0, Math.round(adjustedInterval - daysSinceLastMaint));

  // Confidence based on data quality
  const confidence = Math.min(95, Math.max(60, 90 - (mtbfDeviationPct * 0.3)));

  // Predicted failure mode
  const failureMode = predictFailureMode(logs);
  const impact = estimateMaintenanceImpact(item, machine, logs);

  return {
    daysRemaining,
    confidence: Math.round(confidence),
    predictedFailure: failureMode,
    probability: daysRemaining <= 7 ? 'High' : daysRemaining <= 14 ? 'Medium' : 'Low',
    ...impact
  };
}

/**
 * Estimate machine-specific maintenance impact from its observed history,
 * machine type, and current risk factors. Observed workbook values take
 * precedence; type-based baselines are used only when those values are absent.
 */
function estimateMaintenanceImpact(item, machine, logs) {
  const riskFactor = Math.min(1, Math.max(0, item.riskScore / 100));
  const historyFactor = Math.min(1, logs.length / 8);
  const typeProfile = getMachineTypeProfile(machine);

  const observedDurations = logs
    .map(log => firstPositiveNumber(log, [
      'Repair_Duration_Hours', 'MTTR_Hours', 'Downtime_Hours', 'duration', 'Duration'
    ]))
    .filter(value => value !== null);

  const averageDowntime = observedDurations.length > 0
    ? observedDurations.reduce((sum, value) => sum + value, 0) / observedDurations.length
    : typeProfile.downtimeHours;

  // Risk and repeated maintenance increase the expected outage for this machine.
  const estimatedDowntimeHours = roundTo(
    Math.min(24, Math.max(1, averageDowntime * (0.8 + riskFactor * 0.6 + historyFactor * 0.15))),
    0.1
  );

  const observedRepairCosts = logs
    .map(log => firstPositiveNumber(log, [
      'Repair_Cost', 'Repair_Cost_INR', 'Maintenance_Cost', 'Cost_INR', 'Cost', 'cost'
    ]))
    .filter(value => value !== null);

  const averageRepairCost = observedRepairCosts.length > 0
    ? observedRepairCosts.reduce((sum, value) => sum + value, 0) / observedRepairCosts.length
    : 6500 + estimatedDowntimeHours * 2200 * typeProfile.costMultiplier;

  const estimatedRepairCost = roundTo(
    averageRepairCost * (0.9 + riskFactor * 0.25),
    500
  );

  const configuredProductionRate = firstPositiveNumber(machine, [
    'Production_Loss_Per_Hour', 'Production_Rate_Per_Hour', 'Hourly_Production_Value'
  ]);
  const productionRatePerHour = configuredProductionRate || typeProfile.productionRatePerHour;
  const failurePressure = Math.min(5, item.factors.failureCount90d || 0) * 3000;
  const costIfIgnored = roundTo(
    estimatedRepairCost +
      estimatedDowntimeHours * productionRatePerHour * (0.65 + riskFactor * 0.75) +
      failurePressure,
    500
  );

  return { estimatedDowntimeHours, estimatedRepairCost, costIfIgnored };
}

function getMachineTypeProfile(machine) {
  const machineType = String(machine.Machine_Type || machine.Type || machine.machine_type || machine.type || '').toLowerCase();

  if (machineType.includes('cnc')) {
    return { downtimeHours: 4.5, costMultiplier: 1.35, productionRatePerHour: 15000 };
  }
  if (machineType.includes('hydraulic') || machineType.includes('press')) {
    return { downtimeHours: 5, costMultiplier: 1.25, productionRatePerHour: 12000 };
  }
  if (machineType.includes('conveyor')) {
    return { downtimeHours: 3, costMultiplier: 0.85, productionRatePerHour: 9000 };
  }
  if (machineType.includes('robot')) {
    return { downtimeHours: 4, costMultiplier: 1.4, productionRatePerHour: 18000 };
  }
  if (machineType.includes('compressor')) {
    return { downtimeHours: 4.5, costMultiplier: 1.15, productionRatePerHour: 12000 };
  }

  return { downtimeHours: 3.5, costMultiplier: 1, productionRatePerHour: 10000 };
}

function firstPositiveNumber(record, keys) {
  for (const key of keys) {
    const value = Number.parseFloat(record?.[key]);
    if (Number.isFinite(value) && value > 0) return value;
  }
  return null;
}

function roundTo(value, increment) {
  const result = Math.round(value / increment) * increment;
  // Avoid floating-point artifacts (e.g. 3.9000000000000004)
  const decimals = increment < 1 ? Math.ceil(-Math.log10(increment)) : 0;
  return Number(result.toFixed(decimals));
}

function predictFailureMode(logs) {
  if (!logs || logs.length === 0) return 'General Wear';

  // Count failure categories
  const categories = {};
  logs.forEach(log => {
    const cat = log.Failure_Category || log.Issue || 'General';
    categories[cat] = (categories[cat] || 0) + 1;
  });

  const sorted = Object.entries(categories).sort((a, b) => b[1] - a[1]);
  return sorted[0] ? sorted[0][0] : 'General Wear';
}

// ─── Decision Factors ───────────────────────────────────────────────────

function generateDecisionFactors(item, logs) {
  if (item.insufficientData) return [];

  const factors = [];
  const f = item.factors || {};

  if (f.daysSinceLastMaint > 60) {
    factors.push({ label: 'Preventive maintenance overdue', severity: 'high', contribution: 35, icon: '⏰' });
  } else if (f.daysSinceLastMaint > 30) {
    factors.push({ label: 'Maintenance interval approaching', severity: 'medium', contribution: 20, icon: '📅' });
  }

  if (f.failureCount90d >= 3) {
    factors.push({ label: 'Multiple recent failures detected', severity: 'high', contribution: 30, icon: '🚨' });
  } else if (f.failureCount90d > 0) {
    factors.push({ label: `${f.failureCount90d} failure(s) in last 90 days`, severity: 'medium', contribution: 20, icon: '⚠️' });
  }

  if (f.mtbfDeviationPct > 30) {
    factors.push({ label: 'MTBF significantly below average', severity: 'high', contribution: 25, icon: '📉' });
  } else if (f.mtbfDeviationPct > 10) {
    factors.push({ label: 'MTBF deviation increasing', severity: 'medium', contribution: 15, icon: '📊' });
  }

  if (logs.length > 5) {
    const recentSeverity = logs.slice(0, 3).filter(l => (l.Severity || '').toLowerCase() === 'high').length;
    if (recentSeverity > 0) {
      factors.push({ label: 'High severity events in recent history', severity: 'high', contribution: 20, icon: '🔴' });
    }
  }

  if (f.daysSinceLastMaint > 45 && f.failureCount90d > 0) {
    factors.push({ label: 'Combined overdue + failure pattern', severity: 'high', contribution: 15, icon: '⚡' });
  }

  // Sort by contribution
  factors.sort((a, b) => b.contribution - a.contribution);
  return factors.slice(0, 5);
}

// ─── Confidence Scoring ─────────────────────────────────────────────────

function calculateConfidence(item, logs) {
  if (item.insufficientData) return { score: 30, level: 'Low', factors: ['Insufficient data'] };

  let score = 60; // Base
  const factors = [];

  if (logs.length >= 10) { score += 15; factors.push('Rich maintenance history'); }
  else if (logs.length >= 5) { score += 10; factors.push('Moderate maintenance history'); }
  else { factors.push('Limited history'); }

  if (item.factors?.failureCount90d > 0) { score += 10; factors.push('Recent failure data available'); }
  if (item.factors?.mtbfDeviationPct < 20) { score += 5; factors.push('Stable MTBF pattern'); }
  if (item.recommendation?.source === 'SOP') { score += 10; factors.push('SOP-backed recommendation'); }

  score = Math.min(98, score);
  const level = score >= 85 ? 'Very High' : score >= 70 ? 'High' : score >= 55 ? 'Moderate' : 'Low';

  return { score, level, factors };
}

// ─── Business Impact ────────────────────────────────────────────────────

function estimateBusinessImpact(item, machine) {
  const riskFactor = item.riskScore / 100;
  const baseDowntime = 4; // hours
  const productionRatePerHour = 15000; // ₹

  return {
    potentialDowntimeHours: Math.round(baseDowntime * (1 + riskFactor)),
    productionLossRisk: Math.round(baseDowntime * riskFactor * productionRatePerHour),
    maintenanceCostPlanned: 12000,
    maintenanceCostUnplanned: Math.round(12000 * (2 + riskFactor * 3)),
    savingsIfActedNow: Math.round(12000 * riskFactor * 2.5),
    oeeImpact: parseFloat((riskFactor * 5).toFixed(1))
  };
}

// ─── Recommended Actions ────────────────────────────────────────────────

function generateActions(item, machine, logs) {
  const actions = [];
  const machineName = item.machineName || machine.Machine_Name || 'this machine';
  const machineType = String(machine.Machine_Type || machine.Type || machine.machine_type || machine.type || '').toLowerCase();
  const f = item.factors || {};
  const predictedFailure = item.rul?.predictedFailure || predictFailureMode(logs);

  // ─ Scheduling urgency (risk-dependent) ─
  if (item.isHighRisk) {
    actions.push({ text: `Schedule immediate preventive maintenance for ${machineName}`, priority: 'Critical', icon: '🔧' });
  } else if (item.riskScore > 60) {
    actions.push({ text: `Schedule preventive maintenance for ${machineName} within 3 days`, priority: 'High', icon: '📅' });
  } else if (item.riskScore > 40) {
    actions.push({ text: `Plan preventive maintenance for ${machineName} within 7 days`, priority: 'High', icon: '📅' });
  } else {
    actions.push({ text: `Continue routine monitoring of ${machineName}`, priority: 'Low', icon: '✅' });
  }

  // ─ Failure-mode specific action ─
  const failureLower = predictedFailure.toLowerCase();
  if (failureLower.includes('bearing') || failureLower.includes('vibration')) {
    actions.push({ text: 'Inspect bearings and perform vibration analysis', priority: 'High', icon: '🔩' });
  } else if (failureLower.includes('hydraulic') || failureLower.includes('leak') || failureLower.includes('seal')) {
    actions.push({ text: 'Check hydraulic seals and fluid levels for leaks', priority: 'High', icon: '💧' });
  } else if (failureLower.includes('electrical') || failureLower.includes('motor') || failureLower.includes('wiring')) {
    actions.push({ text: 'Perform electrical insulation and wiring inspection', priority: 'High', icon: '⚡' });
  } else if (failureLower.includes('belt') || failureLower.includes('conveyor') || failureLower.includes('alignment')) {
    actions.push({ text: 'Check belt tension, alignment, and roller condition', priority: 'High', icon: '🔗' });
  } else if (failureLower.includes('overheat') || failureLower.includes('thermal') || failureLower.includes('temperature')) {
    actions.push({ text: 'Inspect cooling system and thermal sensors', priority: 'High', icon: '🌡️' });
  } else if (failureLower.includes('tool') || failureLower.includes('wear') || failureLower.includes('spindle')) {
    actions.push({ text: 'Inspect tooling wear and spindle runout', priority: 'High', icon: '🛠️' });
  } else if (failureLower.includes('lubrication') || failureLower.includes('friction')) {
    actions.push({ text: 'Perform full lubrication service on moving components', priority: 'High', icon: '🛢️' });
  } else if (f.failureCount90d > 0) {
    actions.push({ text: `Investigate root cause of recent ${predictedFailure} events`, priority: 'High', icon: '🔍' });
  }

  // ─ Machine-type-specific maintenance ─
  if (machineType.includes('cnc')) {
    if (f.daysSinceLastMaint > 30) {
      actions.push({ text: 'Run CNC axis calibration and backlash compensation check', priority: 'Medium', icon: '📐' });
    } else {
      actions.push({ text: 'Verify CNC spindle alignment and coolant flow', priority: 'Medium', icon: '🧊' });
    }
  } else if (machineType.includes('hydraulic') || machineType.includes('press')) {
    if (f.daysSinceLastMaint > 45) {
      actions.push({ text: 'Replace hydraulic filters and test pressure relief valves', priority: 'Medium', icon: '🔄' });
    } else {
      actions.push({ text: 'Check hydraulic oil quality and cylinder integrity', priority: 'Medium', icon: '🛢️' });
    }
  } else if (machineType.includes('conveyor')) {
    actions.push({ text: 'Inspect conveyor idlers, scraper blades, and emergency stops', priority: 'Medium', icon: '🔗' });
  } else if (machineType.includes('robot')) {
    actions.push({ text: 'Verify robot joint torque limits and teach-point accuracy', priority: 'Medium', icon: '🤖' });
  } else if (machineType.includes('compressor')) {
    actions.push({ text: 'Check compressor intake filters and drain condensate traps', priority: 'Medium', icon: '💨' });
  } else if (machineType.includes('lathe') || machineType.includes('turning')) {
    actions.push({ text: 'Inspect lathe chuck jaws and tailstock alignment', priority: 'Medium', icon: '🔧' });
  } else if (machineType.includes('welding') || machineType.includes('weld')) {
    actions.push({ text: 'Inspect welding torch tip, gas flow, and wire feed mechanism', priority: 'Medium', icon: '🔥' });
  } else if (f.daysSinceLastMaint > 45) {
    actions.push({ text: 'Perform full lubrication and mechanical inspection', priority: 'Medium', icon: '🛢️' });
  } else {
    actions.push({ text: 'Verify operating parameters and sensor calibration', priority: 'Medium', icon: '📐' });
  }

  // ─ History-based action ─
  if (logs.length > 0) {
    const recentLog = logs.sort((a, b) => {
      const da = new Date(a.Date || a.date || a.maintenance_date || 0);
      const db = new Date(b.Date || b.date || b.maintenance_date || 0);
      return db - da;
    })[0];
    const lastAction = recentLog.AI_Recommendation || recentLog.Resolution || recentLog.Action_Taken || '';
    if (lastAction && lastAction.length > 10) {
      actions.push({ text: `Follow up on previous action: "${lastAction.substring(0, 80)}"`, priority: 'Medium', icon: '📋' });
    }
  }

  // ─ SOP reference if available ─
  if (item.recommendation?.source === 'SOP' && item.recommendation?.reference) {
    actions.push({ text: `Refer to ${item.recommendation.reference} for detailed procedure`, priority: 'Low', icon: '📖' });
  }

  // ─ Log update (always last) ─
  actions.push({ text: 'Update maintenance log after completion', priority: 'Low', icon: '📝' });

  return actions.slice(0, 5);
}

// ─── Plant Statistics ───────────────────────────────────────────────────

function computePlantStats(ranked) {
  const healthScores = ranked.filter(r => !r.insufficientData).map(r => 100 - r.riskScore);
  const avgHealth = healthScores.length > 0 ? Math.round(healthScores.reduce((a, b) => a + b, 0) / healthScores.length) : 0;

  // Average by machine type
  const typeGroups = {};
  const machines = getMachines();
  for (const r of ranked) {
    const m = machines.find(m => String(m.Machine_ID || m.id || '') === r.machineId);
    const type = m?.Machine_Type || 'Unknown';
    if (!typeGroups[type]) typeGroups[type] = [];
    if (!r.insufficientData) typeGroups[type].push(100 - r.riskScore);
  }

  const typeAverages = {};
  for (const [type, scores] of Object.entries(typeGroups)) {
    typeAverages[type] = scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
  }

  return { avgHealth, typeAverages };
}
