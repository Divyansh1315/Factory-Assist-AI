import { useState } from 'react';

/**
 * Confidence indicator badge with expandable explanation
 * Shows AI confidence level and the supporting factors
 */
export default function ConfidenceBadge({ confidence }) {
  const [expanded, setExpanded] = useState(false);

  if (!confidence || !confidence.percentage) return null;

  const { percentage, level, sources, factors, explanation } = confidence;

  const getColorClass = () => {
    if (percentage >= 85) return 'confidence-high';
    if (percentage >= 70) return 'confidence-good';
    if (percentage >= 50) return 'confidence-moderate';
    return 'confidence-low';
  };

  return (
    <div className={`confidence-badge ${getColorClass()}`}>
      <button
        className="confidence-header"
        onClick={() => setExpanded(!expanded)}
        aria-expanded={expanded}
        aria-label={`AI Confidence: ${percentage}%`}
      >
        <span className="confidence-icon">🎯</span>
        <span className="confidence-label">AI Confidence</span>
        <span className="confidence-value">{percentage}%</span>
        <span className="confidence-level">({level})</span>
        <span className="confidence-toggle">{expanded ? '▾' : '▸'}</span>
      </button>

      {expanded && (
        <div className="confidence-details">
          {explanation && (
            <p className="confidence-explanation">{explanation}</p>
          )}
          {factors && factors.length > 0 && (
            <div className="confidence-factors">
              <span className="confidence-factors-label">Based on:</span>
              <ul className="confidence-factors-list">
                {factors.map((factor, i) => (
                  <li key={i} className={`confidence-factor ${factor.present ? 'factor-present' : 'factor-warning'}`}>
                    <span className="factor-icon">{factor.icon || (factor.present ? '✓' : '⚠')}</span>
                    <span className="factor-text">{factor.label}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {sources && sources.length > 0 && (
            <div className="confidence-sources">
              <span className="confidence-sources-label">Sources consulted:</span>
              <div className="confidence-sources-list">
                {sources.map((source, i) => (
                  <span key={i} className="confidence-source-tag">{source}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
