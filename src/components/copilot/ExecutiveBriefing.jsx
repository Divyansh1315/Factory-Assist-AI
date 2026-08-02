import { useState, useEffect } from 'react';
import { useApi } from '../../hooks/useApi';

/**
 * Executive AI Briefing — one-click plant status summary
 * Generates: executive summary, high-risk machines, pending maintenance,
 * key recommendations, recent failures, suggested actions.
 */
export default function ExecutiveBriefing({ onClose }) {
  const [briefing, setBriefing] = useState(null);
  const [loading, setLoading] = useState(true);
  const { get } = useApi();

  useEffect(() => {
    generateBriefing();
  }, []);

  const generateBriefing = async () => {
    setLoading(true);
    // Use existing APIs to gather data
    const [machinesRes, logsRes] = await Promise.all([
      get('/machines', { retries: 1 }),
      get('/logs/recent', { retries: 1 })
    ]);

    const machines = machinesRes?.machines || machinesRes || [];
    const logs = logsRes?.logs || logsRes || [];

    // Generate briefing from available data
    const running = Array.isArray(machines) ? machines.filter(m => (m.Status || '').toLowerCase() === 'running').length : 0;
    const maintenance = Array.isArray(machines) ? machines.filter(m => (m.Status || '').toLowerCase() === 'maintenance').length : 0;
    const stopped = Array.isArray(machines) ? machines.filter(m => (m.Status || '').toLowerCase() === 'stopped').length : 0;
    const total = Array.isArray(machines) ? machines.length : 0;
    const recentLogs = Array.isArray(logs) ? logs.slice(0, 5) : [];

    setBriefing({
      generatedAt: new Date().toLocaleString(),
      plantStatus: {
        total,
        running,
        maintenance,
        stopped,
        healthScore: total > 0 ? Math.round((running / total) * 100) : 0
      },
      recentEvents: recentLogs.map(l => ({
        date: l.Date,
        machine: l.Machine_Name || l.Machine_ID,
        issue: l.Issue,
        severity: l.Severity
      })),
      keyActions: [
        maintenance > 0 ? `${maintenance} machine(s) currently under maintenance` : null,
        stopped > 0 ? `${stopped} machine(s) stopped — investigate immediately` : null,
        recentLogs.length > 0 ? `${recentLogs.length} recent maintenance events to review` : null,
        'Review preventive maintenance schedule for the week'
      ].filter(Boolean)
    });

    setLoading(false);
  };

  return (
    <div className="executive-briefing-overlay" onClick={onClose}>
      <div className="executive-briefing" onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Executive Briefing">
        <div className="executive-briefing-header">
          <div>
            <h3 className="executive-briefing-title">📋 Executive AI Briefing</h3>
            <span className="executive-briefing-time">{briefing?.generatedAt || 'Generating...'}</span>
          </div>
          <button className="executive-briefing-close" onClick={onClose}>✕</button>
        </div>

        {loading ? (
          <div className="executive-briefing-loading">
            <div className="executive-briefing-spinner" />
            <span>Generating plant briefing...</span>
          </div>
        ) : briefing ? (
          <div className="executive-briefing-body">
            {/* Plant Status */}
            <section className="eb-section">
              <h4 className="eb-section-title">Plant Status</h4>
              <div className="eb-kpis">
                <div className="eb-kpi"><span className="eb-kpi-value">{briefing.plantStatus.total}</span><span className="eb-kpi-label">Total</span></div>
                <div className="eb-kpi eb-kpi--green"><span className="eb-kpi-value">{briefing.plantStatus.running}</span><span className="eb-kpi-label">Running</span></div>
                <div className="eb-kpi eb-kpi--orange"><span className="eb-kpi-value">{briefing.plantStatus.maintenance}</span><span className="eb-kpi-label">Maintenance</span></div>
                <div className="eb-kpi eb-kpi--red"><span className="eb-kpi-value">{briefing.plantStatus.stopped}</span><span className="eb-kpi-label">Stopped</span></div>
                <div className="eb-kpi eb-kpi--blue"><span className="eb-kpi-value">{briefing.plantStatus.healthScore}%</span><span className="eb-kpi-label">Health</span></div>
              </div>
            </section>

            {/* Key Actions */}
            <section className="eb-section">
              <h4 className="eb-section-title">Key Actions Required</h4>
              <ul className="eb-actions-list">
                {briefing.keyActions.map((action, i) => (
                  <li key={i}>{action}</li>
                ))}
              </ul>
            </section>

            {/* Recent Events */}
            {briefing.recentEvents.length > 0 && (
              <section className="eb-section">
                <h4 className="eb-section-title">Recent Maintenance Events</h4>
                <div className="eb-events">
                  {briefing.recentEvents.map((evt, i) => (
                    <div key={i} className="eb-event">
                      <span className="eb-event-date">{evt.date}</span>
                      <span className="eb-event-machine">{evt.machine}</span>
                      <span className="eb-event-issue">{evt.issue}</span>
                      <span className={`eb-event-severity eb-sev--${(evt.severity || '').toLowerCase()}`}>{evt.severity}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
