import { useState } from 'react';

/**
 * AI Insights Card — helps users understand rather than just read
 * Shows: why it matters, common mistakes, best practices, frequency, impact
 */
export default function AIInsightsCard({ insights }) {
  const [expanded, setExpanded] = useState(false);

  if (!insights) return null;

  const { whyItMatters, commonMistakes, bestPractices, typicalTime, frequency, businessImpact } = insights;

  return (
    <div className="ai-insights-card">
      <button
        className="ai-insights-header"
        onClick={() => setExpanded(!expanded)}
        aria-expanded={expanded}
      >
        <span className="ai-insights-icon">💡</span>
        <span className="ai-insights-title">AI Insights</span>
        <span className="ai-insights-toggle">{expanded ? '▾' : '▸'}</span>
      </button>

      {expanded && (
        <div className="ai-insights-body">
          {/* Why it matters */}
          {whyItMatters && (
            <div className="ai-insights-section">
              <h5 className="ai-insights-section-title">Why this matters</h5>
              <p className="ai-insights-text">{whyItMatters}</p>
            </div>
          )}

          {/* Common mistakes */}
          {commonMistakes && commonMistakes.length > 0 && (
            <div className="ai-insights-section">
              <h5 className="ai-insights-section-title">Common mistakes</h5>
              <ul className="ai-insights-list ai-insights-list--warning">
                {commonMistakes.map((m, i) => (
                  <li key={i}>{m}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Best practices */}
          {bestPractices && bestPractices.length > 0 && (
            <div className="ai-insights-section">
              <h5 className="ai-insights-section-title">Best practices</h5>
              <ul className="ai-insights-list ai-insights-list--success">
                {bestPractices.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Meta row */}
          <div className="ai-insights-meta">
            {typicalTime && (
              <span className="ai-insights-meta-item">
                <span className="ai-meta-icon">⏱</span> {typicalTime}
              </span>
            )}
            {frequency && (
              <span className="ai-insights-meta-item">
                <span className="ai-meta-icon">🔄</span> {frequency}
              </span>
            )}
            {businessImpact && (
              <span className="ai-insights-meta-item ai-insights-meta-item--impact">
                <span className="ai-meta-icon">📊</span> {businessImpact}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
