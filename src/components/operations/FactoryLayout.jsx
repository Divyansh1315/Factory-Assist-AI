import { useState, useMemo } from 'react';

/**
 * Interactive Factory Layout
 * 
 * Displays factory zones as a grid with machine cards inside each zone.
 * All colors derived from CSS theme variables — no inline color logic.
 */

export default function FactoryLayout({ zones, machines, selectedMachineId, onMachineSelect }) {
  const [hoveredZone, setHoveredZone] = useState(null);

  // Group machines by zone
  const machinesByZone = useMemo(() => {
    const map = {};
    zones.forEach(z => { map[z.id] = []; });
    machines.forEach(m => {
      if (map[m.zone]) {
        map[m.zone].push(m);
      }
    });
    return map;
  }, [zones, machines]);

  // Only show zones that have machines
  const zoneLayout = useMemo(() => {
    return zones.filter(z => machinesByZone[z.id]?.length > 0);
  }, [zones, machinesByZone]);

  return (
    <section className="ops-factory-section">
      <h3 className="ops-section-title">
        <span className="ops-section-icon">🏭</span>
        Interactive Factory Layout
      </h3>
      <p className="ops-section-desc">Click any machine to view detailed AI-powered insights and maintenance history.</p>

      <div className="ops-factory-grid">
        {zoneLayout.map(zone => (
          <div
            key={zone.id}
            className={`ops-zone ${hoveredZone === zone.id ? 'ops-zone--hover' : ''} ops-zone--${zone.riskLevel}`}
            onMouseEnter={() => setHoveredZone(zone.id)}
            onMouseLeave={() => setHoveredZone(null)}
          >
            <div className="ops-zone-header">
              <h4 className="ops-zone-name">{zone.name}</h4>
              <div className="ops-zone-meta">
                <span className="ops-zone-count">{machinesByZone[zone.id]?.length || 0} machines</span>
                <span className={`ops-zone-risk-badge ops-zone-risk--${zone.riskLevel}`}>
                  {zone.riskLevel === 'critical' ? '🔴' : zone.riskLevel === 'elevated' ? '🟠' : zone.riskLevel === 'medium' ? '🟡' : '🟢'} {zone.avgHealth}% health
                </span>
              </div>
            </div>

            <div className="ops-zone-machines">
              {(machinesByZone[zone.id] || []).map(machine => (
                <MachineCard
                  key={machine.id}
                  machine={machine}
                  isSelected={selectedMachineId === machine.id}
                  onSelect={onMachineSelect}
                />
              ))}
            </div>
          </div>
        ))}
      </div>

      {zoneLayout.length === 0 && (
        <div className="ops-empty-layout">
          <span>No machines match the current filters.</span>
        </div>
      )}
    </section>
  );
}

/**
 * Individual machine card — uses CSS classes for all status colors
 */
function MachineCard({ machine, isSelected, onSelect }) {
  const statusClass = `ops-machine-status--${machine.status.toLowerCase()}`;

  return (
    <button
      className={`ops-machine-card ${isSelected ? 'ops-machine-card--selected' : ''}`}
      onClick={() => onSelect(machine.id)}
      title={`${machine.name} - ${machine.status} - Health: ${machine.healthScore}%`}
      aria-label={`Select ${machine.name}, status ${machine.status}, health ${machine.healthScore} percent`}
    >
      <div className="ops-machine-card-header">
        <span className={`ops-machine-status-dot ${statusClass}`} />
        <span className="ops-machine-id">{machine.id}</span>
        <span className={`ops-machine-risk-tag ops-risk--${machine.riskLevel.toLowerCase()}`}>
          {machine.riskLevel}
        </span>
      </div>

      <span className="ops-machine-name">{machine.name}</span>

      <div className="ops-machine-status-row">
        <span className={`ops-machine-status-badge ${statusClass}-badge`}>
          {machine.status}
        </span>
        <span className="ops-machine-type">{machine.type}</span>
      </div>

      <div className="ops-machine-health-row">
        <span className="ops-machine-health-label">Health</span>
        <div className="ops-machine-health-bar">
          <div
            className={`ops-machine-health-fill ${machine.healthScore >= 80 ? 'ops-health--good' : machine.healthScore >= 60 ? 'ops-health--medium' : 'ops-health--poor'}`}
            style={{ width: `${machine.healthScore}%` }}
          />
        </div>
        <span className="ops-machine-health-value">{machine.healthScore}%</span>
      </div>
    </button>
  );
}
