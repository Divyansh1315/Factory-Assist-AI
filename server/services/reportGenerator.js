import { v4 as uuidv4 } from 'uuid';
import PDFDocument from 'pdfkit';
import { getMaintenanceLogs, getMachines } from './dataService.js';

const reportCache = new Map();
const MAX_CACHED_REPORTS = 100;

export const REPORT_TYPES = Object.freeze([
  'weekly',
  'monthly',
  'downtime',
  'health',
  'preventive',
  'performance'
]);

const REPORT_TITLES = Object.freeze({
  weekly: 'Weekly Maintenance Summary',
  monthly: 'Monthly Executive Report',
  downtime: 'Downtime Analysis',
  health: 'Machine Health Assessment',
  preventive: 'Preventive Maintenance Summary',
  performance: 'Maintenance Performance Report'
});

const number = value => {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const round = (value, digits = 1) => Number(value.toFixed(digits));
const machineIdOf = record => String(record.Machine_ID || record.machineId || record.machine_id || record.id || record.ID || 'Unknown');
const machineNameOf = machine => machine?.Machine_Name || machine?.machine_name || machine?.name || machine?.Name || machineIdOf(machine || {});
const dateOf = log => String(log.Date || log.date || log.maintenance_date || '');
const issueOf = log => String(log.Issue || log.issue || log.Fault_Type || log.faultType || log.Failure_Category || log.type || 'Unspecified issue');
const categoryOf = log => String(log.Failure_Category || log.failureCategory || log.Fault_Type || log.faultType || 'Uncategorized');
const durationOf = log => number(log.Repair_Duration_Hours || log.MTTR_Hours || log.duration || log.Duration || log.repair_time);
const downtimeOf = log => number(log.Downtime_Hours || log.downtime || log.downtime_hours);
const costOf = log => number(log.Cost_INR || log.cost || log.Cost);
const maintenanceTypeOf = log => String(log.Maintenance_Type || log.maintenanceType || log.type || 'Unspecified');
const riskOf = log => String(log.Predicted_Failure_Risk || log.failureRisk || log.risk || 'Unknown');
const isResolved = log => ['yes', 'true', 'resolved', 'closed', '1'].includes(String(log.Resolved ?? log.resolved ?? '').toLowerCase());
const isPreventive = log => /preventive|planned|scheduled/i.test(maintenanceTypeOf(log));

function machineLookup(machines) {
  return new Map(machines.map(machine => [machineIdOf(machine), machine]));
}

function countBy(items, selector) {
  const counts = new Map();
  for (const item of items) {
    const key = selector(item);
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]);
}

function calculateMtbf(logs) {
  const datesByMachine = new Map();
  for (const log of logs) {
    const date = new Date(dateOf(log));
    if (Number.isNaN(date.getTime())) continue;
    const id = machineIdOf(log);
    if (!datesByMachine.has(id)) datesByMachine.set(id, []);
    datesByMachine.get(id).push(date);
  }

  const intervals = [];
  for (const dates of datesByMachine.values()) {
    dates.sort((a, b) => a - b);
    for (let index = 1; index < dates.length; index += 1) {
      const hours = (dates[index] - dates[index - 1]) / 3_600_000;
      if (hours > 0) intervals.push(hours);
    }
  }

  return intervals.length
    ? round(intervals.reduce((sum, value) => sum + value, 0) / intervals.length)
    : 0;
}

function buildMachineStats(logs, machines) {
  const lookup = machineLookup(machines);
  const stats = new Map();

  for (const log of logs) {
    const id = machineIdOf(log);
    if (!stats.has(id)) {
      const machine = lookup.get(id);
      stats.set(id, {
        machineId: id,
        machineName: machineNameOf(machine || { Machine_ID: id }),
        machine,
        eventCount: 0,
        totalDuration: 0,
        totalDowntime: 0,
        totalCost: 0,
        resolvedCount: 0,
        preventiveCount: 0,
        highRiskCount: 0,
        faultTypes: new Set(),
        maintenanceTypes: new Set()
      });
    }

    const stat = stats.get(id);
    stat.eventCount += 1;
    stat.totalDuration += durationOf(log);
    stat.totalDowntime += downtimeOf(log);
    stat.totalCost += costOf(log);
    if (isResolved(log)) stat.resolvedCount += 1;
    if (isPreventive(log)) stat.preventiveCount += 1;
    if (/high|critical/i.test(riskOf(log))) stat.highRiskCount += 1;
    stat.faultTypes.add(issueOf(log));
    stat.maintenanceTypes.add(maintenanceTypeOf(log));
  }

  return [...stats.values()].map(stat => ({
    ...stat,
    avgDuration: stat.eventCount ? round(stat.totalDuration / stat.eventCount) : 0,
    totalDowntime: round(stat.totalDowntime),
    totalCost: round(stat.totalCost, 0),
    resolvedRate: stat.eventCount ? round((stat.resolvedCount / stat.eventCount) * 100, 0) : 0,
    faultTypes: [...stat.faultTypes],
    maintenanceTypes: [...stat.maintenanceTypes]
  }));
}

export function identifyRecurringFailures(logs) {
  const machines = getMachines();
  const lookup = machineLookup(machines);
  const pairs = new Map();

  for (const log of logs) {
    const machineId = machineIdOf(log);
    const faultType = issueOf(log);
    const key = `${machineId}::${faultType.toLowerCase()}`;
    const existing = pairs.get(key) || { machineId, faultType, occurrences: 0, lastOccurrence: '' };
    existing.occurrences += 1;
    if (dateOf(log) > existing.lastOccurrence) existing.lastOccurrence = dateOf(log);
    pairs.set(key, existing);
  }

  return [...pairs.values()]
    .filter(pair => pair.occurrences > 1)
    .map(pair => ({
      ...pair,
      machineName: machineNameOf(lookup.get(pair.machineId) || { Machine_ID: pair.machineId })
    }))
    .sort((a, b) => b.occurrences - a.occurrences || b.lastOccurrence.localeCompare(a.lastOccurrence));
}

function buildRecommendations(logs, reportType, stats) {
  const uploaded = countBy(
    logs.filter(log => String(log.AI_Recommendation || '').trim()),
    log => String(log.AI_Recommendation).trim()
  ).slice(0, 4).map(([recommendation, occurrences]) => ({
    text: recommendation,
    source: `${occurrences} uploaded maintenance record${occurrences === 1 ? '' : 's'}`
  }));

  const contextual = [];
  if (reportType === 'downtime') {
    const worst = [...stats].sort((a, b) => b.totalDowntime - a.totalDowntime)[0];
    if (worst?.totalDowntime > 0) contextual.push({
      text: `Prioritize downtime reduction on ${worst.machineName}, which recorded ${worst.totalDowntime} hours in this period.`,
      source: 'Calculated from uploaded downtime records'
    });
  }
  if (reportType === 'preventive') {
    const preventive = logs.filter(isPreventive);
    if (preventive.length === 0 && logs.length > 0) contextual.push({
      text: 'No preventive or planned maintenance entries were recorded in this period; review the maintenance schedule and data capture.',
      source: 'Calculated from uploaded maintenance types'
    });
  }
  if (reportType === 'health') {
    const highRisk = logs.filter(log => /high|critical/i.test(riskOf(log))).length;
    if (highRisk > 0) contextual.push({
      text: `Review the ${highRisk} high-risk maintenance event${highRisk === 1 ? '' : 's'} and confirm mitigation actions are assigned.`,
      source: 'Calculated from uploaded failure-risk values'
    });
  }

  return [...contextual, ...uploaded].slice(0, 5);
}

function topIssueInsights(logs) {
  const downtimeByIssue = new Map();
  for (const log of logs) {
    const issue = issueOf(log);
    downtimeByIssue.set(issue, (downtimeByIssue.get(issue) || 0) + downtimeOf(log));
  }

  return countBy(logs, issueOf).slice(0, 5).map(([issue, events]) => ({
    title: issue,
    detail: `${events} event${events === 1 ? '' : 's'} · ${round(downtimeByIssue.get(issue) || 0)} hours downtime`
  }));
}

function detailForType(reportType, stats, machines) {
  const sortedByEvents = [...stats].sort((a, b) => b.eventCount - a.eventCount);

  if (reportType === 'downtime') {
    return {
      title: 'Downtime by Machine',
      columns: [
        { key: 'machine', label: 'Machine' },
        { key: 'events', label: 'Events' },
        { key: 'downtime', label: 'Downtime' },
        { key: 'average', label: 'Avg / Event' },
        { key: 'issues', label: 'Issues' }
      ],
      rows: [...stats].sort((a, b) => b.totalDowntime - a.totalDowntime).map(stat => ({
        machine: stat.machineName,
        events: stat.eventCount,
        downtime: `${stat.totalDowntime}h`,
        average: `${stat.eventCount ? round(stat.totalDowntime / stat.eventCount) : 0}h`,
        issues: stat.faultTypes.join(', ')
      }))
    };
  }

  if (reportType === 'health') {
    const statsById = new Map(stats.map(stat => [stat.machineId, stat]));
    return {
      title: 'Machine Health Indicators',
      columns: [
        { key: 'machine', label: 'Machine' },
        { key: 'status', label: 'Current Status' },
        { key: 'criticality', label: 'Criticality' },
        { key: 'events', label: 'Events' },
        { key: 'highRisk', label: 'High-Risk Events' },
        { key: 'resolution', label: 'Resolved' }
      ],
      rows: machines.map(machine => {
        const stat = statsById.get(machineIdOf(machine));
        return {
          machine: machineNameOf(machine),
          status: machine.Status || machine.status || 'Unknown',
          criticality: machine.Criticality || machine.criticality || 'Unknown',
          events: stat?.eventCount || 0,
          highRisk: stat?.highRiskCount || 0,
          resolution: stat?.eventCount ? `${stat.resolvedRate}%` : 'No events'
        };
      }).sort((a, b) => b.highRisk - a.highRisk || b.events - a.events)
    };
  }

  if (reportType === 'preventive') {
    return {
      title: 'Preventive Maintenance by Machine',
      columns: [
        { key: 'machine', label: 'Machine' },
        { key: 'preventive', label: 'PM Events' },
        { key: 'allEvents', label: 'All Events' },
        { key: 'share', label: 'PM Share' },
        { key: 'resolution', label: 'Overall Resolved' }
      ],
      rows: [...stats].sort((a, b) => b.preventiveCount - a.preventiveCount).map(stat => ({
        machine: stat.machineName,
        preventive: stat.preventiveCount,
        allEvents: stat.eventCount,
        share: `${round((stat.preventiveCount / stat.eventCount) * 100, 0)}%`,
        resolution: `${stat.resolvedRate}%`
      }))
    };
  }

  const includeCost = reportType === 'monthly' || reportType === 'performance';
  return {
    title: reportType === 'performance' ? 'Performance by Machine' : 'Machine Breakdown',
    columns: [
      { key: 'machine', label: 'Machine' },
      { key: 'events', label: 'Events' },
      { key: 'avgRepair', label: 'Avg Repair' },
      { key: 'downtime', label: 'Downtime' },
      ...(includeCost ? [{ key: 'cost', label: 'Cost' }] : []),
      { key: 'issues', label: 'Issues' }
    ],
    rows: sortedByEvents.map(stat => ({
      machine: stat.machineName,
      events: stat.eventCount,
      avgRepair: `${stat.avgDuration}h`,
      downtime: `${stat.totalDowntime}h`,
      cost: `INR ${stat.totalCost.toLocaleString('en-IN')}`,
      issues: stat.faultTypes.join(', ')
    }))
  };
}

function metricsForType(reportType, values) {
  const {
    totalEvents, machineCount, totalDowntime, averageRepairTime, totalCost,
    resolutionRate, mtbf, preventiveCount, preventiveRate, upcomingServices,
    highRiskEvents, unresolvedEvents, currentAttention
  } = values;

  const metrics = {
    weekly: [
      ['Maintenance Events', totalEvents], ['Machines Involved', machineCount],
      ['Total Downtime', `${totalDowntime}h`], ['Avg Repair Time', `${averageRepairTime}h`]
    ],
    monthly: [
      ['Maintenance Events', totalEvents], ['Maintenance Cost', `INR ${totalCost.toLocaleString('en-IN')}`],
      ['Resolved', `${resolutionRate}%`], ['Avg Repair Time', `${averageRepairTime}h`]
    ],
    downtime: [
      ['Total Downtime', `${totalDowntime}h`], ['Avg Downtime / Event', `${totalEvents ? round(totalDowntime / totalEvents) : 0}h`],
      ['Machines Impacted', machineCount], ['Unresolved Events', unresolvedEvents]
    ],
    health: [
      ['Machines Assessed', machineCount], ['High-Risk Events', highRiskEvents],
      ['Need Attention', currentAttention], ['Resolved', `${resolutionRate}%`]
    ],
    preventive: [
      ['Preventive Events', preventiveCount], ['PM Share', `${preventiveRate}%`],
      ['Services Due in 30d', upcomingServices], ['All Maintenance Events', totalEvents]
    ],
    performance: [
      ['MTTR', `${averageRepairTime}h`], ['MTBF', mtbf ? `${mtbf}h` : 'N/A'],
      ['Resolution Rate', `${resolutionRate}%`], ['Total Cost', `INR ${totalCost.toLocaleString('en-IN')}`]
    ]
  };

  return metrics[reportType].map(([label, value]) => ({ label, value }));
}

function summaryForType(reportType, values, startDate, endDate) {
  const period = `${startDate} to ${endDate}`;
  const summaries = {
    weekly: `${values.totalEvents} maintenance events across ${values.machineCount} machines produced ${values.totalDowntime} hours of downtime during ${period}. Average repair time was ${values.averageRepairTime} hours.`,
    monthly: `The period ${period} recorded ${values.totalEvents} maintenance events with a total recorded cost of INR ${values.totalCost.toLocaleString('en-IN')}. ${values.resolutionRate}% of events were resolved.`,
    downtime: `Uploaded records show ${values.totalDowntime} hours of downtime across ${values.machineCount} machines during ${period}. ${values.unresolvedEvents} maintenance events remain unresolved.`,
    health: `${values.machineCount} machines had maintenance activity during ${period}; ${values.highRiskEvents} high-risk events were recorded. The uploaded machine register currently marks ${values.currentAttention} machines as maintenance, faulted, down, or stopped.`,
    preventive: `${values.preventiveCount} of ${values.totalEvents} maintenance events (${values.preventiveRate}%) were classified as preventive, planned, or scheduled. ${values.upcomingServices} recorded services fall within 30 days after the report end date.`,
    performance: `Maintenance performance for ${period}: MTTR ${values.averageRepairTime} hours, ${values.mtbf ? `MTBF ${values.mtbf} hours` : 'MTBF unavailable'}, ${values.resolutionRate}% resolution rate, and INR ${values.totalCost.toLocaleString('en-IN')} recorded cost.`
  };
  return values.totalEvents === 0
    ? `No maintenance events were found in the uploaded data for ${period}. Current machine-register values are still shown where applicable.`
    : summaries[reportType];
}

export function getReportOptions() {
  const logs = getMaintenanceLogs();
  const validDates = logs.map(dateOf).filter(value => !Number.isNaN(new Date(value).getTime())).sort();
  return {
    minDate: validDates[0] || null,
    maxDate: validDates.at(-1) || null,
    logCount: logs.length,
    machineCount: getMachines().length,
    reportTypes: REPORT_TYPES
  };
}

export function generateReport(startDate, endDate, reportType = 'weekly') {
  if (!REPORT_TYPES.includes(reportType)) {
    throw new RangeError(`Unsupported report type: ${reportType}`);
  }

  const logs = getMaintenanceLogs({ startDate, endDate });
  const machines = getMachines();
  const stats = buildMachineStats(logs, machines);
  const totalEvents = logs.length;
  const durations = logs.map(durationOf).filter(value => value > 0);
  const totalDowntime = round(logs.reduce((sum, log) => sum + downtimeOf(log), 0));
  const averageRepairTime = durations.length ? round(durations.reduce((sum, value) => sum + value, 0) / durations.length) : 0;
  const totalCost = round(logs.reduce((sum, log) => sum + costOf(log), 0), 0);
  const resolvedCount = logs.filter(isResolved).length;
  const preventiveLogs = logs.filter(isPreventive);
  const end = new Date(`${endDate}T23:59:59`);
  const serviceWindowEnd = new Date(end);
  serviceWindowEnd.setDate(serviceWindowEnd.getDate() + 30);
  const upcomingServices = logs.filter(log => {
    const date = new Date(log.Next_Service_Date || log.nextServiceDate || '');
    return !Number.isNaN(date.getTime()) && date > end && date <= serviceWindowEnd;
  }).length;
  const currentAttention = machines.filter(machine => /maintenance|fault|down|broken|stopped/i.test(String(machine.Status || machine.status || ''))).length;

  const values = {
    totalEvents,
    machineCount: stats.length,
    totalDowntime,
    averageRepairTime,
    totalCost,
    resolutionRate: totalEvents ? round((resolvedCount / totalEvents) * 100, 0) : 0,
    mtbf: calculateMtbf(logs),
    preventiveCount: preventiveLogs.length,
    preventiveRate: totalEvents ? round((preventiveLogs.length / totalEvents) * 100, 0) : 0,
    upcomingServices,
    highRiskEvents: logs.filter(log => /high|critical/i.test(riskOf(log))).length,
    unresolvedEvents: totalEvents - resolvedCount,
    currentAttention
  };

  const report = {
    id: uuidv4(),
    type: reportType,
    title: REPORT_TITLES[reportType],
    startDate,
    endDate,
    generatedAt: new Date().toISOString(),
    dataSource: {
      maintenanceRecords: totalEvents,
      registeredMachines: machines.length
    },
    executiveSummary: summaryForType(reportType, values, startDate, endDate),
    summary: {
      totalEvents,
      averageRepairTime,
      machineCount: stats.length,
      totalDowntime,
      totalCost,
      resolutionRate: values.resolutionRate
    },
    metrics: metricsForType(reportType, values),
    detailTable: detailForType(reportType, stats, machines),
    insights: topIssueInsights(logs),
    recurringFailures: identifyRecurringFailures(logs).slice(0, 10),
    recommendations: buildRecommendations(logs, reportType, stats)
  };

  reportCache.set(report.id, report);
  if (reportCache.size > MAX_CACHED_REPORTS) reportCache.delete(reportCache.keys().next().value);
  return report;
}

export function generatePDF(report) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 48, size: 'A4' });
      const chunks = [];
      doc.on('data', chunk => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      doc.fontSize(20).font('Helvetica-Bold').text(`FactoryAssist - ${report.title}`, { align: 'center' });
      doc.moveDown(0.5);
      doc.fontSize(10).font('Helvetica').text(`Period: ${report.startDate} to ${report.endDate}`, { align: 'center' });
      doc.text(`Generated: ${new Date(report.generatedAt).toLocaleString()}`, { align: 'center' });
      doc.moveDown();

      doc.fontSize(15).font('Helvetica-Bold').text('Executive Summary');
      doc.moveDown(0.3);
      doc.fontSize(10).font('Helvetica').text(report.executiveSummary);
      doc.moveDown();

      doc.fontSize(15).font('Helvetica-Bold').text('Key Metrics');
      doc.moveDown(0.3);
      for (const metric of report.metrics) doc.fontSize(10).font('Helvetica').text(`${metric.label}: ${metric.value}`);
      doc.moveDown();

      if (report.detailTable.rows.length) {
        doc.fontSize(15).font('Helvetica-Bold').text(report.detailTable.title);
        doc.moveDown(0.3);
        for (const row of report.detailTable.rows) {
          const values = report.detailTable.columns.map(column => `${column.label}: ${row[column.key] ?? '-'}`);
          doc.fontSize(9).font('Helvetica').text(values.join(' | '));
          doc.moveDown(0.2);
        }
        doc.moveDown();
      }

      if (report.recurringFailures.length) {
        doc.fontSize(15).font('Helvetica-Bold').text('Recurring Failures');
        doc.moveDown(0.3);
        for (const failure of report.recurringFailures) {
          doc.fontSize(9).font('Helvetica').text(`- ${failure.machineName}: ${failure.faultType} (${failure.occurrences} occurrences, last ${failure.lastOccurrence})`);
        }
        doc.moveDown();
      }

      if (report.recommendations.length) {
        doc.fontSize(15).font('Helvetica-Bold').text('Data Recommendations');
        doc.moveDown(0.3);
        for (const recommendation of report.recommendations) {
          doc.fontSize(9).font('Helvetica').text(`- ${recommendation.text}`);
          doc.fontSize(8).fillColor('#666666').text(`  Source: ${recommendation.source}`).fillColor('#000000');
          doc.moveDown(0.2);
        }
      }

      if (report.summary.totalEvents === 0) {
        doc.moveDown();
        doc.fontSize(11).font('Helvetica').text('No maintenance events were found for the selected period.', { align: 'center' });
      }

      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}

export function getReportById(reportId) {
  return reportCache.get(reportId) || null;
}
