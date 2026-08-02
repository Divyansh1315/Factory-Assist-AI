/**
 * Search Insights Panel — compact stats bar
 * Shows: results count, avg confidence, search time, matching machines/SOPs
 */
export default function SearchInsights({ insights }) {
  if (!insights) return null;

  const {
    resultsFound,
    documentsSearched,
    averageConfidence,
    searchTimeMs,
    matchingMachines,
    matchingSOPs
  } = insights;

  return (
    <div className="search-insights">
      <div className="search-insights-items">
        <InsightItem icon="📊" label="Results" value={resultsFound} />
        <InsightItem icon="📄" label="Documents" value={documentsSearched} />
        <InsightItem icon="🎯" label="Confidence" value={averageConfidence} highlight />
        <InsightItem icon="⚡" label="Time" value={`${searchTimeMs}ms`} />
        {matchingMachines > 0 && (
          <InsightItem icon="🏭" label="Machines" value={matchingMachines} />
        )}
        {matchingSOPs > 0 && (
          <InsightItem icon="📘" label="SOPs" value={matchingSOPs} />
        )}
      </div>
    </div>
  );
}

function InsightItem({ icon, label, value, highlight }) {
  return (
    <div className={`search-insight-item ${highlight ? 'search-insight-item--highlight' : ''}`}>
      <span className="search-insight-icon">{icon}</span>
      <span className="search-insight-label">{label}</span>
      <span className="search-insight-value">{value}</span>
    </div>
  );
}
