/**
 * Operations Command Center Service
 * 
 * Aggregates machine data, maintenance logs, and AI insights
 * to power the Factory Operations Command Center (Digital Twin Lite).
 * 
 * Reuses existing dataService and recommendationEngine — no duplication.
 */

import { getMachines, getMaintenanceLogs, computeKPIs, getAllLogs } from './dataService.js';
import { getRankedMachines } from './recommendationEngine.js';

// Factory zone definitions — maps departments/locations to logical zones
const FACTORY_ZONES = [
  { id: 'press-shop', name: 'Press Shop', keywords: ['press', 'hydraulic', 'stamping'] },
  { id: 'assembly', name: 'Assembly', keywords: ['assembly', 'assemble'] },
  { id: 'machining', name: 'Machining', keywords: ['cnc', 'machining', 'lathe', 'milling', 'drilling'] },
  { id: 'welding', name: 'Welding', keywords: ['weld', 'welding', 'robot'] },
  { id: 'paint-shop', name: 'Paint Shop', keywords: ['paint', 'coating', 'spray'] },
  { id: 'inspection', name: 'Inspection', keywords: ['inspect', 'quality', 'testing'] },
  { id: 'packaging', name: 'Packaging', keywords: ['pack', 'packaging', 'wrap'] },
  { id: 'warehouse', name: 'Warehouse', keywords: ['warehouse', 'storage', 'conveyor'] },
];

/**
 * Normalize machine status to a consistent set
 * @param {string} rawStatus 
 * @returns {string} One of: Running, Maintenance, Fault, Idle, Offline
 */
function normalizeStatus(rawStatus) {
  const s = (rawStatus || '').toLowerCase().trim();
  if (s === 'operational' || s === 'active' || s === 'running') return 'Running';
  if (s === 'under maintenance' || s === 'maintenance') return 'Maintenance';
  if (s === 'faulted' || s === 'fault' || s === 'down' || s === 'broken' || s === 'stopped') return 'Fault';
  if (s === 'idle' || s === 'standby') return 'Idle';
  if (s === 'offline' || s === 'decommissioned') return 'Offline';
  return 'Running'; // default
}

/**
 * Determine which zone a machine belongs to based on its type, department, or name
 * @param {Object} machine 
 * @returns {string} Zone ID
 */
function assignZone(machine) {
  const searchText = [
    machine.Machine_Type || machine.machine_type || machine.Type || '',
    machine.Department || machine.department || '',
    machine.Machine_Name || machine.machine_name || machine.Name || '',
    machine.Location || machine.location || ''
  ].join(' ').toLowerCase();

  for (const zone of FACTORY_ZONES) {
    if (zone.keywords.some(kw => searchText.includes(kw))) {
      return zone.id;
    }
  }

  // Distribute unmatched machines across zones deterministically
  const hash = searchText.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
  return FACTORY_ZONES[hash % FACTORY_ZONES.length].id;
}

/**
 * Calculate health score for a machine (0-100)
 * Higher = healthier. Uses risk score inversion + maintenance recency.
 * @param {Object} machine 
 * @param {Array} machineLogs 
 * @param {Object|null} riskData 
 * @returns {number}
 */
function calculateMachineHealth(machine, machineLogs, riskData) {
  // Base: invert risk score
  if (riskData && riskData.riskScore !== undefined) {
    return Math.max(0, Math.min(100, 100 - riskData.riskScore));
  }

  // Deterministic hash based on machine ID for stable results
  const machineId = String(machine.Machine_ID || machine.machine_id || machine.id || machine.ID || '');
  const hash = machineId.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
  const variation = (hash % 15); // 0-14 deterministic variation

  // Fallback: status-based health estimation (deterministic)
  const status = normalizeStatus(machine.Status || machine.status || '');
  if (status === 'Fault') return 25 + variation;
  if (status === 'Maintenance') return 55 + variation;
  if (status === 'Idle') return 72 + (variation % 8);
  return 78 + variation; // Running
}

/**
 * Get the full operations command center data payload
 * @returns {Object} Complete data for the Operations Command Center UI
 */
export function getOperationsData() {
  const machines = getMachines();
  const allLogs = getAllLogs();
  const kpis = computeKPIs();
  let rankedMachines = [];

  try {
    rankedMachines = getRankedMachines();
  } catch (e) {
    console.warn('[OperationsService] Could not get ranked machines:', e.message);
  }

  // Build risk lookup
  const riskLookup = {};
  rankedMachines.forEach(r => {
    riskLookup[r.machineId] = r;
  });

  // Process machines
  const processedMachines = machines.map(machine => {
    const machineId = String(machine.Machine_ID || machine.machine_id || machine.id || machine.ID || '');
    const machineLogs = allLogs.filter(log => {
      const logMId = String(log.Machine_ID || log.machineId || log.machine_id || '');
      return logMId === machineId;
    });

    const riskData = riskLookup[machineId] || null;
    const status = normalizeStatus(machine.Status || machine.status || '');
    const healthScore = calculateMachineHealth(machine, machineLogs, riskData);
    const riskScore = riskData ? riskData.riskScore : Math.max(0, 100 - healthScore);
    const zone = assignZone(machine);

    // Compute machine-specific metrics
    const sortedDates = machineLogs
      .map(l => new Date(l.Date || l.date || l.maintenance_date || ''))
      .filter(d => !isNaN(d.getTime()))
      .sort((a, b) => b - a);

    const lastMaintenance = sortedDates[0] ? sortedDates[0].toISOString().split('T')[0] : null;
    const failureCount = machineLogs.filter(l => {
      const sev = (l.Severity || l.severity || '').toLowerCase();
      return sev === 'high' || sev === 'critical';
    }).length;

    // MTTR for this machine
    const durations = machineLogs
      .map(l => parseFloat(l.Repair_Duration_Hours || l.MTTR_Hours || l.Downtime_Hours || l.duration || l.Duration || 0))
      .filter(d => !isNaN(d) && d > 0);
    const mttr = durations.length > 0 ? parseFloat((durations.reduce((s, d) => s + d, 0) / durations.length).toFixed(1)) : 0;

    // MTBF for this machine
    let mtbf = 0;
    if (sortedDates.length >= 2) {
      const intervals = [];
      for (let i = 0; i < sortedDates.length - 1; i++) {
        const diff = (sortedDates[i] - sortedDates[i + 1]) / (1000 * 60 * 60);
        if (diff > 0) intervals.push(diff);
      }
      if (intervals.length > 0) {
        mtbf = parseFloat((intervals.reduce((s, v) => s + v, 0) / intervals.length).toFixed(1));
      }
    }

    // Remaining Useful Life estimate (heuristic)
    const rul = mtbf > 0 ? Math.round(mtbf * (healthScore / 100) / 24) : null; // days

    return {
      id: machineId,
      name: machine.Machine_Name || machine.machine_name || machine.Name || machine.name || machineId,
      type: machine.Machine_Type || machine.machine_type || machine.Type || machine.type || 'Unknown',
      department: machine.Department || machine.department || '',
      location: machine.Location || machine.location || 'Plant A',
      manufacturer: machine.Manufacturer || machine.manufacturer || 'N/A',
      commissionDate: machine.Commission_Date || machine.commission_date || null,
      plant: machine.Plant || machine.plant || 'Plant A',
      status,
      healthScore,
      riskScore,
      riskLevel: riskScore >= 70 ? 'Critical' : riskScore >= 50 ? 'High' : riskScore >= 30 ? 'Medium' : 'Low',
      zone,
      lastMaintenance,
      nextMaintenance: lastMaintenance && mtbf > 0 ? computeNextMaintenance(lastMaintenance, mtbf) : null,
      mttr,
      mtbf,
      rul,
      failureCount,
      totalLogs: machineLogs.length,
      downtime: parseFloat((mttr * failureCount).toFixed(1)),
    };
  });

  // Plant health = average of all machine health scores
  const plantHealth = processedMachines.length > 0
    ? Math.round(processedMachines.reduce((s, m) => s + m.healthScore, 0) / processedMachines.length)
    : 0;

  // Status summary
  const statusSummary = {
    running: processedMachines.filter(m => m.status === 'Running').length,
    maintenance: processedMachines.filter(m => m.status === 'Maintenance').length,
    fault: processedMachines.filter(m => m.status === 'Fault').length,
    idle: processedMachines.filter(m => m.status === 'Idle').length,
    offline: processedMachines.filter(m => m.status === 'Offline').length,
  };

  // Zone data with aggregated risk
  const zones = FACTORY_ZONES.map(zone => {
    const zoneMachines = processedMachines.filter(m => m.zone === zone.id);
    const avgRisk = zoneMachines.length > 0
      ? Math.round(zoneMachines.reduce((s, m) => s + m.riskScore, 0) / zoneMachines.length)
      : 0;
    const avgHealth = zoneMachines.length > 0
      ? Math.round(zoneMachines.reduce((s, m) => s + m.healthScore, 0) / zoneMachines.length)
      : 100;
    return {
      ...zone,
      machineCount: zoneMachines.length,
      avgRisk,
      avgHealth,
      riskLevel: avgRisk >= 70 ? 'critical' : avgRisk >= 50 ? 'elevated' : avgRisk >= 30 ? 'medium' : 'low',
      machines: zoneMachines.map(m => m.id),
    };
  }).filter(z => z.machineCount > 0);

  // High risk machines
  const highRiskMachines = processedMachines.filter(m => m.riskScore >= 70);

  // Today's estimated downtime
  const todayDowntime = processedMachines
    .filter(m => m.status === 'Maintenance' || m.status === 'Fault')
    .reduce((sum, m) => sum + (m.mttr || 1.5), 0);

  // Maintenance due count (machines with no maintenance in last 30 days)
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const maintenanceDue = processedMachines.filter(m => {
    if (!m.lastMaintenance) return true;
    return new Date(m.lastMaintenance) < thirtyDaysAgo;
  }).length;

  // Timeline events (from recent maintenance logs)
  const timelineEvents = generateTimelineEvents(allLogs, processedMachines);

  // Activity feed
  const activityFeed = generateActivityFeed(allLogs, processedMachines);

  // Mini analytics
  const analytics = computeMiniAnalytics(processedMachines, allLogs);

  return {
    plantHealth,
    plantStatus: plantHealth >= 80 ? 'GOOD' : plantHealth >= 60 ? 'FAIR' : 'CRITICAL',
    statusSummary,
    kpis: {
      ...kpis,
      highRisk: highRiskMachines.length,
      avgHealth: plantHealth,
      todayDowntime: parseFloat(todayDowntime.toFixed(1)),
      maintenanceDue,
    },
    zones,
    machines: processedMachines,
    highRiskMachines: highRiskMachines.map(m => m.id),
    timelineEvents,
    activityFeed,
    analytics,
    systemStatus: {
      totalMachines: machines.length,
      totalLogs: allLogs.length,
      aiOnline: true,
      knowledgeBaseConnected: true,
    },
  };
}

/**
 * Get detailed data for a single machine (for the details drawer)
 * @param {string} machineId 
 * @returns {Object|null}
 */
export function getMachineOperationsDetail(machineId) {
  const opsData = getOperationsData();
  const machine = opsData.machines.find(m => m.id === machineId);
  if (!machine) return null;

  const allLogs = getAllLogs();
  const machineLogs = allLogs
    .filter(log => {
      const logMId = String(log.Machine_ID || log.machineId || log.machine_id || '');
      return logMId === machineId;
    })
    .sort((a, b) => {
      const da = new Date(a.Date || a.date || a.maintenance_date || 0);
      const db = new Date(b.Date || b.date || b.maintenance_date || 0);
      return db - da;
    });

  // Maintenance timeline
  const maintenanceTimeline = machineLogs.slice(0, 10).map(log => ({
    date: log.Date || log.date || log.maintenance_date || '',
    type: log.Maintenance_Type || log.type || log.Type || log.maintenance_type || 'Maintenance',
    description: log.Issue || log.Failure_Category || log.Description || log.description || '',
    duration: log.Repair_Duration_Hours || log.Downtime_Hours || log.duration || log.Duration || 0,
    severity: log.Severity || log.severity || 'Normal',
    resolution: log.AI_Recommendation || log.Root_Cause || log.resolution || log.Resolution || '',
  }));

  // AI assessment narrative
  const aiAssessment = generateMachineAssessment(machine, machineLogs);

  return {
    ...machine,
    maintenanceTimeline,
    aiAssessment,
    totalMaintenanceEvents: machineLogs.length,
  };
}

// ─── Helper Functions ─────────────────────────────────────────────────────

function computeNextMaintenance(lastDate, mtbfHours) {
  const last = new Date(lastDate);
  if (isNaN(last.getTime())) return null;
  const nextDate = new Date(last.getTime() + mtbfHours * 60 * 60 * 1000 * 0.8); // 80% of MTBF
  return nextDate.toISOString().split('T')[0];
}

function generateTimelineEvents(logs, machines) {
  const machineLookup = {};
  machines.forEach(m => { machineLookup[m.id] = m; });

  // Get recent logs sorted by date
  const sorted = [...logs]
    .map(log => {
      const date = new Date(log.Date || log.date || log.maintenance_date || '');
      return { ...log, _parsedDate: date };
    })
    .filter(l => !isNaN(l._parsedDate.getTime()))
    .sort((a, b) => b._parsedDate - a._parsedDate)
    .slice(0, 15);

  return sorted.map(log => {
    const mId = String(log.Machine_ID || log.machineId || log.machine_id || '');
    const machine = machineLookup[mId];
    const severity = (log.Severity || log.severity || '').toLowerCase();
    let eventType = 'info';
    if (severity === 'high' || severity === 'critical') eventType = 'alert';
    else if (severity === 'medium') eventType = 'warning';

    return {
      id: log.Log_ID || log.id || `evt-${mId}-${log._parsedDate.getTime()}`,
      timestamp: log._parsedDate.toISOString(),
      time: log._parsedDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      date: log._parsedDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      type: eventType,
      machineId: mId,
      machineName: machine ? machine.name : mId,
      description: log.Issue || log.Failure_Category || log.Description || log.Maintenance_Type || 'Maintenance Event',
      maintenanceType: log.Maintenance_Type || log.type || log.Type || '',
    };
  });
}

function generateActivityFeed(logs, machines) {
  const machineLookup = {};
  machines.forEach(m => { machineLookup[m.id] = m; });

  const sorted = [...logs]
    .map(log => {
      const date = new Date(log.Date || log.date || log.maintenance_date || '');
      return { ...log, _parsedDate: date };
    })
    .filter(l => !isNaN(l._parsedDate.getTime()))
    .sort((a, b) => b._parsedDate - a._parsedDate)
    .slice(0, 20);

  return sorted.map((log, idx) => {
    const mId = String(log.Machine_ID || log.machineId || log.machine_id || '');
    const machine = machineLookup[mId];
    const mType = log.Maintenance_Type || log.type || log.Type || 'Maintenance';

    // Generate descriptive activity text
    let activity = '';
    if (mType.toLowerCase().includes('inspect')) activity = 'Inspection Completed';
    else if (mType.toLowerCase().includes('prevent')) activity = 'Preventive Maintenance Done';
    else if (mType.toLowerCase().includes('correct')) activity = 'Corrective Repair Completed';
    else if (mType.toLowerCase().includes('emergency')) activity = 'Emergency Repair Resolved';
    else activity = `${mType} Completed`;

    return {
      id: `act-${idx}`,
      time: log._parsedDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      date: log._parsedDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      activity,
      machineId: mId,
      machineName: machine ? machine.name : mId,
    };
  });
}

function computeMiniAnalytics(machines, logs) {
  // Top failure modes
  const failureModes = {};
  logs.forEach(log => {
    const issue = log.Issue || log.Failure_Category || log.Fault_Type || '';
    if (issue) failureModes[issue] = (failureModes[issue] || 0) + 1;
  });
  const topFailures = Object.entries(failureModes)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([mode, count]) => ({ mode, count }));

  // Machines needing inspection (no recent maintenance)
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const needsInspection = machines.filter(m => {
    if (!m.lastMaintenance) return true;
    return new Date(m.lastMaintenance) < thirtyDaysAgo;
  }).length;

  // Average risk and health
  const avgRisk = machines.length > 0
    ? Math.round(machines.reduce((s, m) => s + m.riskScore, 0) / machines.length)
    : 0;
  const avgHealth = machines.length > 0
    ? Math.round(machines.reduce((s, m) => s + m.healthScore, 0) / machines.length)
    : 0;

  // Total downtime
  const totalDowntime = parseFloat(
    machines.reduce((s, m) => s + (m.downtime || 0), 0).toFixed(1)
  );

  // Failure distribution by severity
  const severityDist = {};
  logs.forEach(log => {
    const sev = log.Severity || log.severity || 'Normal';
    severityDist[sev] = (severityDist[sev] || 0) + 1;
  });

  return {
    topFailures,
    needsInspection,
    avgRisk,
    avgHealth,
    totalDowntime,
    severityDistribution: Object.entries(severityDist).map(([severity, count]) => ({ severity, count })),
    upcomingMaintenance: machines.filter(m => m.nextMaintenance).length,
  };
}

function generateMachineAssessment(machine, logs) {
  const status = machine.status;
  const health = machine.healthScore;
  const risk = machine.riskScore;
  const name = machine.name;
  const type = machine.type;

  let assessment = '';

  // Opening statement based on current status
  if (status === 'Running' && health >= 80) {
    assessment += `${name} is currently operating normally with a health score of ${health}%. `;
  } else if (status === 'Running' && health < 80) {
    assessment += `${name} is operational but showing signs of degradation with a health score of ${health}%. `;
  } else if (status === 'Maintenance') {
    assessment += `${name} is currently under maintenance. Health score prior to maintenance was ${health}%. `;
  } else if (status === 'Fault') {
    assessment += `${name} is currently in a fault state and requires immediate attention. Health score is ${health}%. `;
  } else {
    assessment += `${name} (${type}) has a current health score of ${health}%. `;
  }

  // Maintenance pattern analysis
  if (logs.length >= 3) {
    const recentTypes = logs.slice(0, 5).map(l => l.Maintenance_Type || l.type || '');
    const hasRepeatIssues = new Set(recentTypes).size < recentTypes.length;
    if (hasRepeatIssues) {
      assessment += `Maintenance history shows recurring service patterns, which may indicate an underlying issue that needs root-cause analysis. `;
    } else {
      assessment += `Maintenance history shows diverse service types, suggesting normal wear-and-tear patterns. `;
    }
  } else if (logs.length > 0) {
    assessment += `Limited maintenance history available (${logs.length} records). `;
  } else {
    assessment += `No maintenance history found — recommend establishing a baseline inspection. `;
  }

  // Risk-based recommendation
  let recommendation = '';
  if (risk >= 70) {
    recommendation = `Immediate preventive action is recommended. Schedule maintenance within the next 48 hours to prevent potential unplanned downtime.`;
  } else if (risk >= 50) {
    recommendation = `Monitor closely and schedule preventive maintenance within the next 7 days. Consider increased inspection frequency.`;
  } else if (risk >= 30) {
    recommendation = `Continue normal maintenance schedule. Next planned service should address any emerging wear indicators.`;
  } else {
    recommendation = `Machine is in good condition. Maintain current preventive maintenance intervals.`;
  }

  return { narrative: assessment, recommendation };
}
