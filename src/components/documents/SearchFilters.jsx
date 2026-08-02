import { useState } from 'react';

/**
 * Search Filters + Dynamic Facets
 * Shows filter chips generated from search results. Supports multi-select.
 * Clicking filters instantly narrows displayed results.
 */
export default function SearchFilters({ facets, activeFilters, onFilterChange }) {
  const [expanded, setExpanded] = useState(false);

  if (!facets || Object.values(facets).every(arr => !arr || arr.length === 0)) return null;

  const hasActiveFilters = Object.values(activeFilters || {}).some(Boolean);

  const handleToggle = (category, key) => {
    const current = activeFilters[category];
    const newValue = current === key ? null : key;
    onFilterChange({ ...activeFilters, [category]: newValue });
  };

  const clearAll = () => {
    onFilterChange({});
  };

  // Show top facets inline, rest in expanded view
  const primaryFacets = ['document', 'machine'];
  const secondaryFacets = ['section', 'maintenanceType'];

  return (
    <div className="search-filters">
      <div className="search-filters-header">
        <span className="search-filters-label">Filter results</span>
        {hasActiveFilters && (
          <button className="search-filters-clear" onClick={clearAll}>
            Clear all
          </button>
        )}
        <button
          className="search-filters-expand"
          onClick={() => setExpanded(!expanded)}
          aria-expanded={expanded}
        >
          {expanded ? 'Less filters' : 'More filters'}
        </button>
      </div>

      {/* Primary Facets (always visible) */}
      <div className="search-filters-row">
        {primaryFacets.map(category => (
          <FacetGroup
            key={category}
            category={category}
            items={facets[category] || []}
            activeKey={activeFilters[category]}
            onToggle={handleToggle}
          />
        ))}
      </div>

      {/* Secondary Facets (expanded) */}
      {expanded && (
        <div className="search-filters-row search-filters-row--secondary">
          {secondaryFacets.map(category => (
            <FacetGroup
              key={category}
              category={category}
              items={facets[category] || []}
              activeKey={activeFilters[category]}
              onToggle={handleToggle}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function FacetGroup({ category, items, activeKey, onToggle }) {
  if (!items || items.length === 0) return null;

  const categoryLabels = {
    document: 'Document',
    machine: 'Machine',
    section: 'Section Type',
    maintenanceType: 'Maintenance'
  };

  return (
    <div className="facet-group">
      <span className="facet-group-label">{categoryLabels[category] || category}</span>
      <div className="facet-chips">
        {items.map((item, i) => (
          <button
            key={i}
            className={`facet-chip ${activeKey === item.key ? 'facet-chip--active' : ''}`}
            onClick={() => onToggle(category, item.key)}
            aria-pressed={activeKey === item.key}
          >
            <span className="facet-chip-text">{item.label}</span>
            <span className="facet-chip-count">{item.count}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
