/**
 * Safety Intelligence Card — prominently displays safety info
 * Shows: required PPE, hazards, LOTO requirement, warnings
 * Always visible when safety content exists
 */
export default function SafetyCard({ safetyData }) {
  if (!safetyData) return null;

  const { requiredPPE, hazards, lotoRequired, supervisorApproval, warnings } = safetyData;

  return (
    <div className="safety-card">
      <div className="safety-card-header">
        <span className="safety-card-icon">⚠️</span>
        <span className="safety-card-title">Safety Considerations</span>
      </div>

      <div className="safety-card-body">
        {/* PPE */}
        {requiredPPE && requiredPPE.length > 0 && (
          <div className="safety-card-section">
            <span className="safety-section-label">🧤 Required PPE</span>
            <div className="safety-ppe-list">
              {requiredPPE.map((item, i) => (
                <span key={i} className="safety-ppe-tag">{item}</span>
              ))}
            </div>
          </div>
        )}

        {/* Hazards */}
        {hazards && hazards.length > 0 && (
          <div className="safety-card-section">
            <span className="safety-section-label">☢️ Potential Hazards</span>
            <ul className="safety-hazard-list">
              {hazards.map((h, i) => (
                <li key={i} className="safety-hazard-item">{h}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Requirements */}
        <div className="safety-card-requirements">
          {lotoRequired && (
            <span className="safety-requirement safety-requirement--critical">
              🔒 LOTO Required
            </span>
          )}
          {supervisorApproval && (
            <span className="safety-requirement safety-requirement--approval">
              👤 Supervisor Approval
            </span>
          )}
        </div>

        {/* Warnings */}
        {warnings && warnings.length > 0 && (
          <div className="safety-card-section">
            <span className="safety-section-label">⚡ Critical Warnings</span>
            <div className="safety-warnings">
              {warnings.map((w, i) => (
                <div key={i} className="safety-warning-item">{w}</div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
