import { RISK_CONFIG } from '../models.js';

let _machines = [];
let _logs = [];
let _documents = [];

/**
 * Initialize the recommendation engine with data
 * @param {Array} machines - Machine records
 * @param {Array} logs - Maintenance log records
 * @param {Array} documents - Parsed document sections
 */
export function initRecommendationEngine(machines, logs, documents) {
  _machines = machines;
  _logs = logs;
  _documents = documents;
}

/**
 * Update documents reference (called after async doc loading)
 * @param {Array} documents - Parsed document sections
 */
export function updateDocuments(documents) {
  _documents = documents;
}

/**
 * Calculate risk score for a single machine
 * @param {Object} machine - Machine record
 * @param {Array} machineLogs - Maintenance logs for this machine
 * @returns {{ riskScore: number, factors: Object } | null} Risk data or null if insufficient data
 */
export function calculateRiskScore(machine, machineLogs) {
  if (machineLogs.length < RISK_CONFIG.MIN_LOG_ENTRIES) {
    return null;
  }

  const now = new Date();
  const windowStart = new Date(now.getTime() - RISK_CONFIG.WINDOW_DAYS * 24 * 60 * 60 * 1000);

  // Factor 1: Failure frequency in last 90 days
  const recentFailures = machineLogs.filter(log => {
    const logDate = new Date(log.date || log.Date || log.maintenance_date || '');
    return !isNaN(logDate.getTime()) && logDate >= windowStart;
  });
  const failureCount90d = recentFailures.length;
  const failureFrequencyScore = Math.min(failureCount90d / RISK_CONFIG.NORMALIZATION.MAX_FAILURES, 1) * 100;

  // Factor 2: Days since last maintenance
  const sortedDates = machineLogs
    .map(log => new Date(log.date || log.Date || log.maintenance_date || ''))
    .filter(d => !isNaN(d.getTime()))
    .sort((a, b) => b - a);

  const lastMaintenanceDate = sortedDates[0] || now;
  const daysSinceLastMaint = Math.floor((now - lastMaintenanceDate) / (1000 * 60 * 60 * 24));
  const maintenanceOverdueScore = Math.min(daysSinceLastMaint / RISK_CONFIG.NORMALIZATION.MAX_OVERDUE_DAYS, 1) * 100;

  // Factor 3: MTBF deviation
  let mtbfDeviationPct = 0;
  if (sortedDates.length >= 2) {
    const intervals = [];
    for (let i = 0; i < sortedDates.length - 1; i++) {
      const diff = (sortedDates[i] - sortedDates[i + 1]) / (1000 * 60 * 60); // hours
      if (diff > 0) intervals.push(diff);
    }

    if (intervals.length > 0) {
      const avgMTBF = intervals.reduce((sum, v) => sum + v, 0) / intervals.length;
      const lastInterval = intervals[0] || avgMTBF;
      mtbfDeviationPct = avgMTBF > 0 ? Math.abs((lastInterval - avgMTBF) / avgMTBF) * 100 : 0;
    }
  }
  const mtbfDeviationScore = Math.min(mtbfDeviationPct / RISK_CONFIG.NORMALIZATION.MAX_MTBF_DEVIATION, 1) * 100;

  // Weighted risk score
  const riskScore = Math.round(Math.min(Math.max(
    failureFrequencyScore * RISK_CONFIG.WEIGHTS.FAILURE_FREQUENCY +
    maintenanceOverdueScore * RISK_CONFIG.WEIGHTS.MAINTENANCE_OVERDUE +
    mtbfDeviationScore * RISK_CONFIG.WEIGHTS.MTBF_DEVIATION,
    0), 100));

  return {
    riskScore,
    factors: {
      failureCount90d,
      daysSinceLastMaint,
      mtbfDeviationPct: parseFloat(mtbfDeviationPct.toFixed(1))
    }
  };
}

/**
 * Get a recommendation for a high-risk machine
 * @param {Object} machine - Machine record
 * @param {Object} factors - Risk factors
 * @returns {Object|null} Recommendation with action and source
 */
export function getRecommendation(machine, factors) {
  const machineType = (machine.type || machine.Type || machine.machine_type || '').toLowerCase();
  const machineName = machine.name || machine.Name || machine.machine_name || '';

  // Try to match to an SOP document
  let sopMatch = null;
  for (const section of _documents) {
    const fileName = (section.fileName || '').toLowerCase();
    if (
      fileName.includes(machineType) ||
      fileName.includes(machineName.toLowerCase()) ||
      (machineType.includes('hydraulic') && fileName.includes('hydraulic')) ||
      (machineType.includes('cnc') && fileName.includes('cnc')) ||
      (machineType.includes('conveyor') && fileName.includes('conveyor'))
    ) {
      sopMatch = section;
      break;
    }
  }

  if (sopMatch) {
    return {
      action: `Follow SOP procedure: ${sopMatch.heading}. ${sopMatch.content.substring(0, 200)}...`,
      source: 'SOP',
      reference: sopMatch.fileName
    };
  }

  // Fall back to most recent resolution from logs
  const machineId = String(machine.id || machine.ID || machine.Machine_ID || '');
  const machineLogs = _logs
    .filter(log => {
      const logMachineId = String(log.machineId || log.Machine_ID || log.machine_id || '');
      return logMachineId === machineId;
    })
    .sort((a, b) => {
      const dateA = new Date(a.date || a.Date || a.maintenance_date || 0);
      const dateB = new Date(b.date || b.Date || b.maintenance_date || 0);
      return dateB - dateA;
    });

  if (machineLogs.length > 0) {
    const lastLog = machineLogs[0];
    const resolution = lastLog.resolution || lastLog.Resolution || lastLog.action_taken || 'Perform preventive maintenance inspection';
    return {
      action: resolution,
      source: 'Recent Resolution',
      reference: `Log entry from ${lastLog.date || lastLog.Date || lastLog.maintenance_date || 'unknown date'}`
    };
  }

  return {
    action: 'Schedule preventive maintenance inspection',
    source: 'Default',
    reference: 'No specific SOP or resolution available'
  };
}

/**
 * Compute risk scores for all machines and return ranked list
 * @returns {Array} Machines ranked by risk score (highest first)
 */
export function getRankedMachines() {
  const results = [];

  for (const machine of _machines) {
    const machineId = String(machine.id || machine.ID || machine.Machine_ID || machine.machine_id || '');
    const machineLogs = _logs.filter(log => {
      const logMachineId = String(log.machineId || log.Machine_ID || log.machine_id || '');
      return logMachineId === machineId;
    });

    const riskData = calculateRiskScore(machine, machineLogs);

    if (!riskData) {
      results.push({
        machineId,
        machineName: machine.name || machine.Name || machine.machine_name || machineId,
        riskScore: 0,
        isHighRisk: false,
        factors: null,
        recommendation: null,
        insufficientData: true
      });
      continue;
    }

    const isHighRisk = riskData.riskScore > RISK_CONFIG.HIGH_RISK_THRESHOLD;
    const recommendation = isHighRisk ? getRecommendation(machine, riskData.factors) : null;

    results.push({
      machineId,
      machineName: machine.name || machine.Name || machine.machine_name || machineId,
      riskScore: riskData.riskScore,
      isHighRisk,
      factors: riskData.factors,
      recommendation,
      insufficientData: false
    });
  }

  // Sort by risk score descending
  return results.sort((a, b) => b.riskScore - a.riskScore);
}
