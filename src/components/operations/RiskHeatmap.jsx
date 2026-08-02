/**
 * Risk Heatmap Component
 * 
 * Displays plant zones colored by average machine risk level.
 * Uses CSS custom properties from theme.css — no inline colors.
 */

export default function RiskHeatmap({ zones }) {
  if (!zones || zones.length === 0) return null;

  return (
    <section className="ops-heatmap-section">
      <h3 className="ops-section-title">
        <span className="ops-section-icon">🗺️</span>
        Plant Risk Heatmap
      </h3>
      <p className="ops-section-desc">Zone risk levels based on aggregated machine health and maintenance data.</p>

      <div className="ops-heatmap-grid">
        {zones.map(zone => (
          <div
            key={zone.id}
            className={`ops-heatmap-zone ops-heatmap-zone--${zone.riskLevel}`}
          >
            <span className="ops-heatmap-zone-name">{zone.name}</span>
            <div className="ops-heatmap-zone-stats">
              <span className="ops-heatmap-zone-health">{zone.avgHealth}% health</span>
              <span className="ops-heatmap-zone-machines">{zone.machineCount} machines</span>
            </div>
            <span className={`ops-heatmap-zone-badge ops-heatmap-badge--${zone.riskLevel}`}>
              {zone.riskLevel === 'critical' ? 'Critical' : zone.riskLevel === 'elevated' ? 'Elevated' : zone.riskLevel === 'medium' ? 'Medium' : 'Low'}
            </span>
          </div>
        ))}
      </div>

      <div className="ops-heatmap-legend">
        <div className="ops-heatmap-legend-item"><span className="ops-heatmap-legend-dot ops-legend--low" /><span>Low</span></div>
        <div className="ops-heatmap-legend-item"><span className="ops-heatmap-legend-dot ops-legend--medium" /><span>Medium</span></div>
        <div className="ops-heatmap-legend-item"><span className="ops-heatmap-legend-dot ops-legend--elevated" /><span>Elevated</span></div>
        <div className="ops-heatmap-legend-item"><span className="ops-heatmap-legend-dot ops-legend--critical" /><span>Critical</span></div>
      </div>
    </section>
  );
}
