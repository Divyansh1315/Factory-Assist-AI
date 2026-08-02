/**
 * Machine Context Card — auto-surfaced when query references a machine
 * Shows: machine overview, status, recent maintenance, related SOPs
 */
export default function MachineContextCard({ machineContext }) {
  if (!machineContext) return null;

  const { machine, recentMaintenance, relatedSOPs, totalMaintenanceEvents } = machineContext;

  const statusIcon = getStatusIcon(machine.status);
  const statusClass = getStatusClass(machine.status);

  return (
    <div className="machine-context-card">
      <div className="machine-context-header">
        <span className="machine-context-header-icon">🏭</span>
        <span className="machine-context-header-title">Machine Context</span>
      </div>

      <div className="machine-context-body">
        {/* Machine Overview */}
        <div className="machine-context-overview">
          <div className="machine-context-name-row">
            <h4 className="machine-context-name">{machine.name}</h4>
            <span className={`machine-context-status ${statusClass}`}>
              {statusIcon} {machine.status}
            </span>
          </div>
          <div className="machine-context-details">
            <MachineDetail label="ID" value={machine.id} />
            <MachineDetail label="Type" value={machine.type} />
            <MachineDetail label="Location" value={machine.location} />
            <MachineDetail label="Criticality" value={machine.criticality} />
          </div>
        </div>

        {/* Recent Maintenance */}
        {recentMaintenance && recentMaintenance.length > 0 && (
          <div className="machine-context-maintenance">
            <span className="machine-context-section-label">
              Recent Maintenance ({totalMaintenanceEvents} total)
            </span>
            <div className="machine-context-events">
              {recentMaintenance.map((event, i) => (
                <div key={i} className="machine-context-event">
                  <span className="machine-event-date">{event.date}</span>
                  <span className="machine-event-issue">{event.issue}</span>
                  <span className={`machine-event-severity sev-${(event.severity || '').toLowerCase()}`}>
                    {event.severity}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Related SOPs */}
        {relatedSOPs && relatedSOPs.length > 0 && (
          <div className="machine-context-sops">
            <span className="machine-context-section-label">Related Documents</span>
            <div className="machine-context-sop-list">
              {relatedSOPs.map((sop, i) => (
                <span key={i} className="machine-context-sop-tag">📄 {sop}</span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function MachineDetail({ label, value }) {
  if (!value) return null;
  return (
    <div className="machine-detail">
      <span className="machine-detail-label">{label}</span>
      <span className="machine-detail-value">{value}</span>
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

function getStatusClass(status) {
  const s = (status || '').toLowerCase();
  if (s === 'running') return 'status-running';
  if (s === 'maintenance') return 'status-maintenance';
  if (s === 'stopped') return 'status-stopped';
  return '';
}
