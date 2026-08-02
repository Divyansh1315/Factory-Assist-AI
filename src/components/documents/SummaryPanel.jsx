/**
 * Section Summary Panel — structured summary of the current section
 * Shows: purpose, key points, prerequisites, safety notes, time, outcome
 */
export default function SummaryPanel({ summary, onClose }) {
  if (!summary) return null;

  const { purpose, keyPoints, prerequisites, safetyNotes, estimatedTime, expectedOutcome } = summary;

  return (
    <div className="summary-panel">
      <div className="summary-panel-header">
        <span className="summary-panel-icon">📝</span>
        <h4 className="summary-panel-title">Section Summary</h4>
        {onClose && <button className="summary-panel-close" onClick={onClose}>✕</button>}
      </div>

      <div className="summary-panel-body">
        {/* Purpose */}
        {purpose && (
          <div className="summary-section">
            <h5 className="summary-section-title">Purpose</h5>
            <p className="summary-section-text">{purpose}</p>
          </div>
        )}

        {/* Key Points */}
        {keyPoints && keyPoints.length > 0 && (
          <div className="summary-section">
            <h5 className="summary-section-title">Key Points</h5>
            <ul className="summary-list">
              {keyPoints.map((point, i) => (
                <li key={i}>{point}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Prerequisites */}
        {prerequisites && prerequisites.length > 0 && (
          <div className="summary-section">
            <h5 className="summary-section-title">Prerequisites</h5>
            <div className="summary-tags">
              {prerequisites.map((p, i) => (
                <span key={i} className="summary-prereq-tag">{p}</span>
              ))}
            </div>
          </div>
        )}

        {/* Safety Notes */}
        {safetyNotes && safetyNotes.length > 0 && (
          <div className="summary-section summary-section--safety">
            <h5 className="summary-section-title">⚠️ Safety Notes</h5>
            <ul className="summary-list summary-list--safety">
              {safetyNotes.map((n, i) => (
                <li key={i}>{n}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Meta row */}
        <div className="summary-meta">
          {estimatedTime && (
            <span className="summary-meta-item">
              <span className="summary-meta-icon">⏱</span> {estimatedTime}
            </span>
          )}
          {expectedOutcome && (
            <span className="summary-meta-item">
              <span className="summary-meta-icon">🎯</span> {expectedOutcome}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
