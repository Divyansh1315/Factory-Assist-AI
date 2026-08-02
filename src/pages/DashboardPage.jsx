import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApi } from '../hooks/useApi';
import MachineList from '../components/MachineList';
import MachineDetail from '../components/MachineDetail';

export default function DashboardPage() {
  const [machines, setMachines] = useState([]);
  const [kpis, setKpis] = useState(null);
  const [logs, setLogs] = useState([]);
  const [selectedMachineId, setSelectedMachineId] = useState(null);
  const [statusFilter, setStatusFilter] = useState('');
  const { loading, error, get } = useApi();
  const navigate = useNavigate();

  async function loadData() {
    const [machineData, kpiData, logData] = await Promise.all([
      get('/machines'),
      get('/machines/kpis'),
      get('/logs')
    ]);
    if (machineData) setMachines(machineData);
    if (kpiData) setKpis(kpiData);
    if (logData) setLogs(Array.isArray(logData) ? logData : logData?.logs || []);
  }

  useEffect(() => { loadData(); }, []);

  // Compute derived metrics
  const healthScore = kpis ? Math.round(((kpis.operational || 0) / (kpis.totalMachines || 1)) * 100) : 0;
  const maintenanceDue = kpis?.underMaintenance || 0;
  const stopped = kpis?.faulted || 0;

  // Generate executive brief dynamically
  const getExecutiveBrief = () => {
    if (!kpis) return [];
    const brief = [];
    brief.push(`Factory availability is ${healthScore}% with ${kpis.operational} of ${kpis.totalMachines} machines running.`);
    if (kpis.underMaintenance > 0) brief.push(`${kpis.underMaintenance} machine${kpis.underMaintenance > 1 ? 's' : ''} currently under maintenance.`);
    if (kpis.faulted > 0) brief.push(`⚠️ ${kpis.faulted} machine${kpis.faulted > 1 ? 's' : ''} stopped — requires immediate attention.`);
    if (kpis.avgMTTR > 0) brief.push(`Average repair time is ${kpis.avgMTTR} hours (MTTR).`);
    if (kpis.totalEvents > 0) brief.push(`${kpis.totalEvents} maintenance events recorded in the system.`);
    return brief;
  };

  // Alerts
  const getAlerts = () => {
    const alerts = [];
    if (kpis?.faulted > 0) alerts.push({ type: 'danger', icon: '🚨', text: `${kpis.faulted} machine${kpis.faulted > 1 ? 's' : ''} currently stopped` });
    if (kpis?.underMaintenance > 0) alerts.push({ type: 'warning', icon: '⚠️', text: `${kpis.underMaintenance} machine${kpis.underMaintenance > 1 ? 's' : ''} under maintenance` });
    if (healthScore >= 80) alerts.push({ type: 'success', icon: '✅', text: `Factory health at ${healthScore}% — operating normally` });
    return alerts;
  };

  // Compute failure trends from maintenance logs
  const getFailureTrends = () => {
    if (!logs || logs.length === 0) return { bySeverity: [], byMachine: [], recentFailures: [] };

    // Count by severity
    const severityMap = {};
    logs.forEach(log => {
      const severity = log.Severity || log.severity || 'Unknown';
      severityMap[severity] = (severityMap[severity] || 0) + 1;
    });
    const bySeverity = Object.entries(severityMap)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

    // Top 5 machines by failure count
    const machineMap = {};
    logs.forEach(log => {
      const name = log.Machine_Name || log.machine_name || log.Machine_ID || 'Unknown';
      machineMap[name] = (machineMap[name] || 0) + 1;
    });
    const byMachine = Object.entries(machineMap)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    // Most recent 5 failures
    const recentFailures = logs
      .filter(l => (l.Severity || '').toLowerCase() === 'high' || (l.Severity || '').toLowerCase() === 'critical')
      .slice(0, 5)
      .map(l => ({
        date: l.Date || l.date || '',
        machine: l.Machine_Name || l.machine_name || l.Machine_ID || '',
        issue: l.Issue || l.issue || l.Description || '',
        severity: l.Severity || l.severity || ''
      }));

    const total = logs.length;
    return { bySeverity, byMachine, recentFailures, total };
  };

  if (loading && !kpis) {
    return (
      <div className="dash-page">
        <div className="dash-hero"><h2>🧠 AI Command Center</h2><p>Loading factory intelligence...</p></div>
        <div className="dash-loading">
          <div className="dash-loading-stage active"><span>📂</span> Loading machine inventory...</div>
          <div className="dash-loading-stage"><span>📊</span> Calculating KPIs...</div>
          <div className="dash-loading-stage"><span>🧠</span> Generating executive brief...</div>
        </div>
      </div>
    );
  }

  const brief = getExecutiveBrief();
  const alerts = getAlerts();
  const failureTrends = getFailureTrends();

  return (
    <div className="dash-page">
      {/* AI Command Center Hero */}
      <div className="dash-hero">
        <div className="dash-hero-left">
          <h2>🧠 AI Command Center</h2>
          <p className="dash-hero-sub">Factory Operations Intelligence • Plant A</p>
          <div className="dash-hero-brief">
            <span className="dash-brief-label">Executive Brief</span>
            <ul className="dash-brief-list">
              {brief.map((item, i) => <li key={i}>{item}</li>)}
            </ul>
          </div>
        </div>
        <div className="dash-hero-right">
          <div className="dash-health-widget">
            <svg viewBox="0 0 80 80" className="dash-health-ring">
              <circle cx="40" cy="40" r="34" fill="none" stroke="#e5e7eb" strokeWidth="6" />
              <circle cx="40" cy="40" r="34" fill="none" stroke={healthScore >= 80 ? '#059669' : healthScore >= 50 ? '#d97706' : '#dc2626'} strokeWidth="6" strokeDasharray={`${healthScore * 2.14} 214`} strokeLinecap="round" transform="rotate(-90 40 40)" />
            </svg>
            <div className="dash-health-inner">
              <span className="dash-health-value">{healthScore}</span>
              <span className="dash-health-label">Health</span>
            </div>
          </div>
        </div>
      </div>

      {/* Alerts Ribbon */}
      {alerts.length > 0 && (
        <div className="dash-alerts">
          {alerts.map((alert, i) => (
            <div key={i} className={`dash-alert dash-alert-${alert.type}`}>
              <span>{alert.icon}</span> <span>{alert.text}</span>
            </div>
          ))}
        </div>
      )}

      {/* Quick Actions */}
      <div className="dash-quick-actions">
        <button className="dash-action-btn" onClick={() => navigate('/chat')}>💬 Ask AI</button>
        <button className="dash-action-btn" onClick={() => navigate('/reports')}>📊 Generate Report</button>
        <button className="dash-action-btn" onClick={() => navigate('/recommendations')}>🎯 Recommendations</button>
        <button className="dash-action-btn" onClick={() => navigate('/documents')}>📄 Search SOPs</button>
      </div>

      {/* KPI Grid */}
      {kpis && (
        <div className="dash-kpi-grid">
          <div className="dash-kpi dash-kpi-blue dash-kpi-clickable" onClick={() => setStatusFilter(statusFilter === '' ? '' : '')} title="Show all machines"><span className="dash-kpi-val">{kpis.totalMachines}</span><span className="dash-kpi-lbl">Total Machines</span></div>
          <div className="dash-kpi dash-kpi-green dash-kpi-clickable" onClick={() => setStatusFilter(statusFilter === 'Running' ? '' : 'Running')} title="Filter: Running"><span className="dash-kpi-val">{kpis.operational}</span><span className="dash-kpi-lbl">Operational</span></div>
          <div className="dash-kpi dash-kpi-orange dash-kpi-clickable" onClick={() => setStatusFilter(statusFilter === 'Maintenance' ? '' : 'Maintenance')} title="Filter: Maintenance"><span className="dash-kpi-val">{kpis.underMaintenance}</span><span className="dash-kpi-lbl">Maintenance</span></div>
          <div className="dash-kpi dash-kpi-red dash-kpi-clickable" onClick={() => setStatusFilter(statusFilter === 'Stopped' ? '' : 'Stopped')} title="Filter: Stopped"><span className="dash-kpi-val">{kpis.faulted}</span><span className="dash-kpi-lbl">Stopped</span></div>
          <div className="dash-kpi"><span className="dash-kpi-val">{kpis.avgMTTR}h</span><span className="dash-kpi-lbl">Avg MTTR</span></div>
          <div className="dash-kpi"><span className="dash-kpi-val">{kpis.avgMTBF}h</span><span className="dash-kpi-lbl">Avg MTBF</span></div>
          <div className="dash-kpi dash-kpi-clickable" onClick={() => navigate('/reports')} title="View reports"><span className="dash-kpi-val">{kpis.totalEvents}</span><span className="dash-kpi-lbl">Total Events</span></div>
          <div className="dash-kpi dash-kpi-green dash-kpi-clickable" onClick={() => setStatusFilter('')} title="Show all machines"><span className="dash-kpi-val">{healthScore}%</span><span className="dash-kpi-lbl">Availability</span></div>
        </div>
      )}

      {/* Failure Trends & Patterns */}
      {failureTrends.total > 0 && (
        <div className="dash-trends">
          <div className="dash-trends-header">
            <h3>📈 Failure Trends & Patterns</h3>
            <span className="dash-trends-total">{failureTrends.total} events analyzed</span>
          </div>
          <div className="dash-trends-grid">
            {/* Severity Breakdown */}
            <div className="dash-trend-card">
              <h4>By Severity</h4>
              <div className="dash-trend-bars">
                {failureTrends.bySeverity.map(item => (
                  <div key={item.name} className="dash-trend-bar-row">
                    <span className="dash-trend-bar-label">{item.name}</span>
                    <div className="dash-trend-bar-track">
                      <div
                        className={`dash-trend-bar-fill dash-trend-bar--${item.name.toLowerCase()}`}
                        style={{ width: `${Math.min((item.count / failureTrends.total) * 100, 100)}%` }}
                      />
                    </div>
                    <span className="dash-trend-bar-count">{item.count}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Top Machines by Failures */}
            <div className="dash-trend-card">
              <h4>Top Machines by Events</h4>
              <div className="dash-trend-bars">
                {failureTrends.byMachine.map(item => {
                  const maxCount = failureTrends.byMachine[0]?.count || 1;
                  return (
                    <div key={item.name} className="dash-trend-bar-row">
                      <span className="dash-trend-bar-label">{item.name}</span>
                      <div className="dash-trend-bar-track">
                        <div
                          className="dash-trend-bar-fill dash-trend-bar--machine"
                          style={{ width: `${(item.count / maxCount) * 100}%` }}
                        />
                      </div>
                      <span className="dash-trend-bar-count">{item.count}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Recent Critical Failures */}
            {failureTrends.recentFailures.length > 0 && (
              <div className="dash-trend-card dash-trend-card--wide">
                <h4>Recent Critical/High Severity Events</h4>
                <div className="dash-trend-events">
                  {failureTrends.recentFailures.map((evt, i) => (
                    <div key={i} className="dash-trend-event">
                      <span className={`dash-trend-event-severity dash-trend-sev--${evt.severity.toLowerCase()}`}>{evt.severity}</span>
                      <span className="dash-trend-event-machine">{evt.machine}</span>
                      <span className="dash-trend-event-issue">{evt.issue}</span>
                      <span className="dash-trend-event-date">{evt.date}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Machine Inventory + Detail */}
      <div className="dash-content">
        <div className="dash-left">
          <h3>Machine Inventory</h3>
          <MachineList machines={machines} selectedId={selectedMachineId} onSelect={setSelectedMachineId} initialStatus={statusFilter} />
        </div>
        <div className="dash-right">
          <h3>Recent Maintenance History</h3>
          <MachineDetail machineId={selectedMachineId} />
        </div>
      </div>
    </div>
  );
}
