import { MACHINE_STATUS, QUERY_LIMITS } from '../models.js';

let _machines = [];
let _logs = [];

/**
 * Initialize the data service with loaded data
 * @param {Array} machines - Parsed machine records
 * @param {Array} logs - Parsed maintenance log records
 */
export function initDataService(machines, logs) {
  _machines = machines;
  _logs = logs;
}

/**
 * Get all machines
 * @returns {Array} All machine records
 */
export function getMachines() {
  return _machines;
}

/**
 * Get a machine by its ID
 * @param {string} id - Machine identifier
 * @returns {Object|null} Machine record or null
 */
export function getMachineById(id) {
  return _machines.find(m =>
    String(m.Machine_ID || '') === String(id) ||
    String(m.machine_id || '') === String(id) ||
    String(m.id || '') === String(id) ||
    String(m.ID || '') === String(id)
  ) || null;
}

/**
 * Get maintenance logs with optional filters
 * @param {{ machineId?: string, startDate?: string, endDate?: string }} filters
 * @returns {Array} Filtered maintenance logs
 */
export function getMaintenanceLogs(filters = {}) {
  let results = [..._logs];

  if (filters.machineId) {
    results = results.filter(log => {
      const logMachineId = String(log.Machine_ID || log.machineId || log.machine_id || '');
      return logMachineId === String(filters.machineId);
    });
  }

  if (filters.startDate) {
    const start = new Date(filters.startDate);
    results = results.filter(log => {
      const logDate = new Date(log.Date || log.date || log.maintenance_date || '');
      return !isNaN(logDate.getTime()) && logDate >= start;
    });
  }

  if (filters.endDate) {
    const end = new Date(filters.endDate);
    results = results.filter(log => {
      const logDate = new Date(log.Date || log.date || log.maintenance_date || '');
      return !isNaN(logDate.getTime()) && logDate <= end;
    });
  }

  return results;
}

/**
 * Get the N most recent logs for a specific machine
 * @param {string} machineId - Machine identifier
 * @param {number} limit - Maximum entries to return
 * @returns {Array} Recent maintenance log entries sorted by date descending
 */
export function getRecentLogs(machineId, limit = QUERY_LIMITS.RECENT_LOGS_LIMIT) {
  const machineLogs = getMaintenanceLogs({ machineId });

  return machineLogs
    .sort((a, b) => {
      const dateA = new Date(a.Date || a.date || a.maintenance_date || 0);
      const dateB = new Date(b.Date || b.date || b.maintenance_date || 0);
      return dateB - dateA;
    })
    .slice(0, limit);
}

/**
 * Compute dashboard KPIs from maintenance data
 * @returns {Object} KPI data
 */
export function computeKPIs() {
  const totalMachines = _machines.length;

  // Count machines by status
  const operational = _machines.filter(m => {
    const status = (m.Status || m.status || '').toLowerCase();
    return status === 'operational' || status === 'active' || status === 'running';
  }).length;

  const underMaintenance = _machines.filter(m => {
    const status = (m.Status || m.status || '').toLowerCase();
    return status === 'under maintenance' || status === 'maintenance';
  }).length;

  const faulted = _machines.filter(m => {
    const status = (m.Status || m.status || '').toLowerCase();
    return status === 'faulted' || status === 'fault' || status === 'down' || status === 'broken' || status === 'stopped';
  }).length;

  const totalEvents = _logs.length;

  // Calculate average MTTR (Mean Time To Repair)
  let avgMTTR = 0;
  if (_logs.length > 0) {
    const durations = _logs
      .map(log => parseFloat(log.Repair_Duration_Hours || log.MTTR_Hours || log.Downtime_Hours || log.duration || log.Duration || 0))
      .filter(d => !isNaN(d) && d > 0);

    if (durations.length > 0) {
      avgMTTR = parseFloat((durations.reduce((sum, d) => sum + d, 0) / durations.length).toFixed(1));
    }
  }

  // Calculate average MTBF (Mean Time Between Failures)
  let avgMTBF = 0;
  if (_logs.length > 1) {
    // Group logs by machine and calculate time between failures
    const machineGroups = {};
    _logs.forEach(log => {
      const mId = String(log.Machine_ID || log.machineId || log.machine_id || '');
      if (!machineGroups[mId]) machineGroups[mId] = [];
      machineGroups[mId].push(log);
    });

    const mtbfValues = [];
    Object.values(machineGroups).forEach(machineLogs => {
      if (machineLogs.length < 2) return;

      const sorted = machineLogs
        .map(l => new Date(l.Date || l.date || l.maintenance_date || ''))
        .filter(d => !isNaN(d.getTime()))
        .sort((a, b) => a - b);

      for (let i = 1; i < sorted.length; i++) {
        const diff = (sorted[i] - sorted[i - 1]) / (1000 * 60 * 60); // hours
        if (diff > 0) mtbfValues.push(diff);
      }
    });

    if (mtbfValues.length > 0) {
      avgMTBF = parseFloat((mtbfValues.reduce((sum, v) => sum + v, 0) / mtbfValues.length).toFixed(1));
    }
  }

  return {
    totalMachines,
    operational,
    underMaintenance,
    faulted,
    totalEvents,
    avgMTTR,
    avgMTBF
  };
}

/**
 * Get all logs (for use by other services)
 * @returns {Array} All maintenance logs
 */
export function getAllLogs() {
  return _logs;
}
