import { useState, useEffect } from 'react';
import { useApi } from '../../hooks/useApi';

/**
 * Machine Details Drawer
 * 
 * Right-side sliding panel that displays comprehensive machine information:
 * - Machine metadata (ID, name, department, plant, manufacturer, etc.)
 * - Health & risk scores with visual indicators
 * - AI-generated assessment narrative and recommendation
 * - Maintenance history timeline
 * - Recommended action buttons (View SOP, Ask AI, Generate Report, etc.)
 * - AI Copilot quick prompts
 */

const STATUS_COLORS = {
  Running: '#059669',
  Maintenance: '#d97706',
  Fault: '#dc2626',
  Idle: '#3b82f6',
  Offline: '#9ca3af',
};

export default function MachineDetailsDrawer({ machineId, onClose, onAskAI, navigate }) {
  const [machineData, setMachineData] = useState(null);
  const { loading, error, get } = useApi();

  useEffect(() => {
    if (!machineId) return;
    async function fetchDetail() {
      const data = await get(`/operations/machine/${machineId}`);
      if (data) setMachineData(data);
    }
    fetchDetail();
  }, [machineId]);

  // Close on Escape key
  useEffect(() => {
    const handleKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const healthColor = (score) => {
    if (score >= 80) return '#059669';
    if (score >= 60) return '#d97706';
    if (score >= 40) return '#ea580c';
    return '#dc2626';
  };

  const riskColor = (score) => {
    if (score >= 70) return '#dc2626';
    if (score >= 50) return '#ea580c';
    if (score >= 30) return '#d97706';
    return '#059669';
  };

  return (
    <>
      {/* Backdrop */}
      <div className="ops-drawer-backdrop" onClick={onClose} aria-hidden="true" />

      {/* Drawer */}
      <aside className="ops-drawer" role="complementary" aria-label="Machine Details">
        {/* Close button */}
        <button className="ops-drawer-close" onClick={onClose} aria-label="Close details panel">
          ✕
        </button>

        {loading && !machineData && (
          <div className="ops-drawer-loading">
            <div className="ops-drawer-loading-spinner" />
            <span>Loading machine intelligence...</span>
          </div>
        )}

        {error && (
          <div className="ops-drawer-error">
            <span>⚠️ {error}</span>
          </div>
        )}

        {machineData && (
          <div className="ops-drawer-content">
            {/* ─── Machine Header ────────────────────────── */}
            <div className="ops-drawer-header">
              <div className="ops-drawer-header-top">
                <span
                  className="ops-drawer-status-indicator"
                  style={{ backgroundColor: STATUS_COLORS[machineData.status] || '#9ca3af' }}
                />
                <span className="ops-drawer-machine-id">{machineData.id}</span>
                <span className={`ops-drawer-risk-badge ops-drawer-risk--${machineData.riskLevel?.toLowerCase()}`}>
                  {machineData.riskLevel} Risk
                </span>
              </div>
              <h2 className="ops-drawer-machine-name">{machineData.name}</h2>
              <span className="ops-drawer-machine-type">{machineData.type} &middot; {machineData.department || machineData.location}</span>
            </div>

            {/* ─── Health & Risk Gauges ───────────────────── */}
            <div className="ops-drawer-gauges">
              <div className="ops-drawer-gauge">
                <svg viewBox="0 0 80 80" className="ops-drawer-gauge-svg">
                  <circle cx="40" cy="40" r="34" fill="none" stroke="#e5e7eb" strokeWidth="6" />
                  <circle
                    cx="40" cy="40" r="34" fill="none"
                    stroke={healthColor(machineData.healthScore)}
                    strokeWidth="6"
                    strokeDasharray={`${machineData.healthScore * 2.14} 214`}
                    strokeLinecap="round"
                    transform="rotate(-90 40 40)"
                  />
                </svg>
                <div className="ops-drawer-gauge-inner">
                  <span className="ops-drawer-gauge-value">{machineData.healthScore}%</span>
                  <span className="ops-drawer-gauge-label">Health</span>
                </div>
              </div>
              <div className="ops-drawer-gauge">
                <svg viewBox="0 0 80 80" className="ops-drawer-gauge-svg">
                  <circle cx="40" cy="40" r="34" fill="none" stroke="#e5e7eb" strokeWidth="6" />
                  <circle
                    cx="40" cy="40" r="34" fill="none"
                    stroke={riskColor(machineData.riskScore)}
                    strokeWidth="6"
                    strokeDasharray={`${machineData.riskScore * 2.14} 214`}
                    strokeLinecap="round"
                    transform="rotate(-90 40 40)"
                  />
                </svg>
                <div className="ops-drawer-gauge-inner">
                  <span className="ops-drawer-gauge-value">{machineData.riskScore}%</span>
                  <span className="ops-drawer-gauge-label">Risk</span>
                </div>
              </div>
            </div>

            {/* ─── Machine Details Grid ──────────────────── */}
            <div className="ops-drawer-details-grid">
              <DetailRow label="Status" value={machineData.status} color={STATUS_COLORS[machineData.status]} />
              <DetailRow label="Department" value={machineData.department || 'N/A'} />
              <DetailRow label="Plant" value={machineData.plant || 'Plant A'} />
              <DetailRow label="Location" value={machineData.location} />
              <DetailRow label="Manufacturer" value={machineData.manufacturer} />
              <DetailRow label="Commission Date" value={machineData.commissionDate || 'N/A'} />
              <DetailRow label="Last Maintenance" value={machineData.lastMaintenance || 'N/A'} />
              <DetailRow label="Next Maintenance" value={machineData.nextMaintenance || 'N/A'} />
              <DetailRow label="MTBF" value={machineData.mtbf ? `${machineData.mtbf} hrs` : 'N/A'} />
              <DetailRow label="MTTR" value={machineData.mttr ? `${machineData.mttr} hrs` : 'N/A'} />
              <DetailRow label="Downtime" value={machineData.downtime ? `${machineData.downtime} hrs` : '0 hrs'} />
              <DetailRow label="Failure Count" value={machineData.failureCount || 0} />
              {machineData.rul && <DetailRow label="Remaining Useful Life" value={`~${machineData.rul} days`} />}
            </div>

            {/* ─── AI Assessment ─────────────────────────── */}
            {machineData.aiAssessment && (
              <div className="ops-drawer-ai-section">
                <h4 className="ops-drawer-section-title">
                  <span className="ops-drawer-ai-icon">🧠</span>
                  AI Analysis
                </h4>
                <p className="ops-drawer-ai-narrative">{machineData.aiAssessment.narrative}</p>
                <div className="ops-drawer-ai-recommendation">
                  <strong>Recommendation</strong>
                  <p>{machineData.aiAssessment.recommendation}</p>
                </div>
              </div>
            )}

            {/* ─── Maintenance Timeline ──────────────────── */}
            {machineData.maintenanceTimeline && machineData.maintenanceTimeline.length > 0 && (
              <div className="ops-drawer-timeline-section">
                <h4 className="ops-drawer-section-title">Maintenance Timeline</h4>
                <div className="ops-drawer-timeline">
                  {machineData.maintenanceTimeline.map((entry, i) => (
                    <div key={i} className="ops-drawer-timeline-item">
                      <div className="ops-drawer-timeline-dot" />
                      {i < machineData.maintenanceTimeline.length - 1 && (
                        <div className="ops-drawer-timeline-line" />
                      )}
                      <div className="ops-drawer-timeline-content">
                        <span className="ops-drawer-timeline-date">{entry.date}</span>
                        <span className="ops-drawer-timeline-type">{entry.type}</span>
                        {entry.description && (
                          <span className="ops-drawer-timeline-desc">{entry.description}</span>
                        )}
                        {entry.duration > 0 && (
                          <span className="ops-drawer-timeline-duration">{entry.duration} hrs</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ─── Recommended Actions ────────────────────── */}
            <div className="ops-drawer-actions-section">
              <h4 className="ops-drawer-section-title">Recommended Actions</h4>
              <div className="ops-drawer-actions">
                <button className="ops-drawer-action-btn" onClick={() => navigate('/documents')}>
                  <span>📄</span> View SOP
                </button>
                <button className="ops-drawer-action-btn ops-drawer-action-btn--primary" onClick={() => onAskAI(machineId)}>
                  <span>🧠</span> Ask AI
                </button>
                <button className="ops-drawer-action-btn" onClick={() => navigate('/reports')}>
                  <span>📊</span> Generate Report
                </button>
                <button className="ops-drawer-action-btn" onClick={() => navigate('/recommendations')}>
                  <span>🔧</span> Schedule Maintenance
                </button>
                <button className="ops-drawer-action-btn" onClick={() => navigate('/recommendations')}>
                  <span>📋</span> Create Work Order
                </button>
                <button className="ops-drawer-action-btn" onClick={() => navigate('/reports')}>
                  <span>📥</span> Export Summary
                </button>
              </div>
            </div>

            {/* ─── AI Copilot Quick Prompts ────────────────── */}
            <div className="ops-drawer-copilot-section">
              <h4 className="ops-drawer-section-title">
                <span>💬</span> Ask AI about this Machine
              </h4>
              <div className="ops-drawer-copilot-prompts">
                {getQuickPrompts(machineData).map((prompt, i) => (
                  <button
                    key={i}
                    className="ops-drawer-copilot-prompt"
                    onClick={() => navigate('/chat', { state: { prefill: prompt } })}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </aside>
    </>
  );
}

function DetailRow({ label, value, color }) {
  return (
    <div className="ops-drawer-detail-row">
      <span className="ops-drawer-detail-label">{label}</span>
      <span className="ops-drawer-detail-value" style={color ? { color } : undefined}>
        {value}
      </span>
    </div>
  );
}

function getQuickPrompts(machine) {
  const name = machine.name || machine.id;
  return [
    `Explain why ${name} has ${machine.riskLevel?.toLowerCase()} risk.`,
    `Predict possible failures for ${name}.`,
    `Suggest preventive maintenance for ${name}.`,
    `Show related SOP for ${name}.`,
    `Generate executive summary for ${name}.`,
  ];
}
