import { useAIContext } from '../../context/AIContextEngine';

/**
 * Machine Digital Twin Panel — persistent context panel
 * Shows current machine: status, health, history, quick actions.
 * Auto-updates when user navigates between machines.
 */
export default function MachineDigitalTwin({ onAction }) {
  const { currentMachine } = useAIContext();

  if (!currentMachine) return null;

  const m = currentMachine;
  const name = m.Machine_Name || m.name || 'Unknown';
  const status = m.Status || m.status || 'Unknown';
  const type = m.Machine_Type || m.type || '';
  const location = m.Location || m.location || '';
  const id = m.Machine_ID || m.id || '';

  return (
    <div className="digital-twin">
      <div className="digital-twin-header">
        <span className="digital-twin-icon">{getStatusIcon(status)}</span>
        <div className="digital-twin-info">
          <h4 className="digital-twin-name">{name}</h4>
          <span className="digital-twin-id">{id} • {type}</span>
        </div>
        <span className={`digital-twin-status dt-status--${status.toLowerCase()}`}>{status}</span>
      </div>

      <div className="digital-twin-body">
        <div className="digital-twin-metrics">
          <DTMetric label="Location" value={location} />
          <DTMetric label="Type" value={type} />
          <DTMetric label="Criticality" value={m.Criticality || 'Medium'} />
        </div>

        <div className="digital-twin-actions">
          <button className="dt-action" onClick={() => onAction?.('sop', m)}>📘 View SOP</button>
          <button className="dt-action" onClick={() => onAction?.('history', m)}>🔧 History</button>
          <button className="dt-action" onClick={() => onAction?.('report', m)}>📊 Report</button>
          <button className="dt-action" onClick={() => onAction?.('ask', m)}>🤖 Ask AI</button>
        </div>
      </div>
    </div>
  );
}

function DTMetric({ label, value }) {
  return (
    <div className="dt-metric">
      <span className="dt-metric-label">{label}</span>
      <span className="dt-metric-value">{value || '—'}</span>
    </div>
  );
}

function getStatusIcon(status) {
  const s = (status || '').toLowerCase();
  if (s === 'running') return '✅';
  if (s === 'maintenance') return '🔧';
  if (s === 'stopped') return '❌';
  return '⚪';
}
