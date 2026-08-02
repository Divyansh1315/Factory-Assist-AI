import { useState } from 'react';

/**
 * Search Analytics Panel — Developer Mode only
 * Expandable panel showing: intent, chunks, scores, latency, distribution
 * Hidden in production; toggled via a dev button
 */
export default function SearchAnalytics({ analytics, visible }) {
  const [expanded, setExpanded] = useState(false);

  if (!visible || !analytics) return null;

  return (
    <div className="search-analytics">
      <button
        className="search-analytics-toggle"
        onClick={() => setExpanded(!expanded)}
        aria-expanded={expanded}
      >
        <span className="search-analytics-toggle-icon">🔬</span>
        <span className="search-analytics-toggle-label">Developer Analytics</span>
        <span className="search-analytics-toggle-arrow">{expanded ? '▾' : '▸'}</span>
      </button>

      {expanded && (
        <div className="search-analytics-body">
          {/* Query Analysis */}
          <div className="analytics-section">
            <h5 className="analytics-section-title">Query Analysis</h5>
            <div className="analytics-grid">
              <AnalyticsRow label="Query" value={analytics.query} />
              <AnalyticsRow label="Detected Intent" value={analytics.intent} highlight />
              <AnalyticsRow label="Total Indexed" value={analytics.totalIndexed} />
              <AnalyticsRow label="Chunks Retrieved" value={analytics.chunksRetrieved} />
              <AnalyticsRow label="Documents Matched" value={analytics.documentsMatched} />
            </div>
          </div>

          {/* Scoring */}
          <div className="analytics-section">
            <h5 className="analytics-section-title">Scoring</h5>
            <div className="analytics-grid">
              <AnalyticsRow label="Top Score" value={analytics.topScore} />
              <AnalyticsRow label="Bottom Score" value={analytics.bottomScore} />
              <AnalyticsRow label="Avg Similarity" value={analytics.averageSimilarity} />
              <AnalyticsRow label="Score Spread" value={analytics.scoreSpread} />
            </div>
          </div>

          {/* Performance */}
          <div className="analytics-section">
            <h5 className="analytics-section-title">Performance</h5>
            <div className="analytics-grid">
              <AnalyticsRow label="Latency" value={`${analytics.latencyMs}ms`} highlight />
            </div>
          </div>

          {/* Result Distribution */}
          {analytics.resultDistribution && (
            <div className="analytics-section">
              <h5 className="analytics-section-title">Confidence Distribution</h5>
              <div className="analytics-distribution">
                <DistBar label="Excellent" count={analytics.resultDistribution.excellent} color="green" />
                <DistBar label="Good" count={analytics.resultDistribution.good} color="blue" />
                <DistBar label="Medium" count={analytics.resultDistribution.medium} color="orange" />
                <DistBar label="Low" count={analytics.resultDistribution.low} color="red" />
              </div>
            </div>
          )}

          {/* Machines Detected */}
          {analytics.machinesDetected && analytics.machinesDetected.length > 0 && (
            <div className="analytics-section">
              <h5 className="analytics-section-title">Machines Detected</h5>
              <div className="analytics-tags">
                {analytics.machinesDetected.map((m, i) => (
                  <span key={i} className="analytics-tag">{m}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function AnalyticsRow({ label, value, highlight }) {
  return (
    <div className={`analytics-row ${highlight ? 'analytics-row--highlight' : ''}`}>
      <span className="analytics-row-label">{label}</span>
      <span className="analytics-row-value">{value ?? '—'}</span>
    </div>
  );
}

function DistBar({ label, count, color }) {
  return (
    <div className="analytics-dist-item">
      <span className="analytics-dist-label">{label}</span>
      <div className="analytics-dist-bar-wrap">
        <div
          className={`analytics-dist-bar analytics-dist-bar--${color}`}
          style={{ width: `${Math.min(count * 20, 100)}%` }}
        />
      </div>
      <span className="analytics-dist-count">{count}</span>
    </div>
  );
}
