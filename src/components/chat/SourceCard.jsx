import { useState } from 'react';

/**
 * Rich source citation card with expand/collapse
 * Supports both legacy citations and Phase 9 enriched citations
 */
export default function SourceCard({ citation }) {
  const [expanded, setExpanded] = useState(false);
  const { source, excerpt, section, friendlyName, type, icon, sections, label } = citation;

  const getIcon = () => {
    if (icon) return icon;
    if (source?.includes('.docx')) return '📋';
    if (source?.includes('.xlsx')) return '📊';
    return '📄';
  };

  const getLabel = () => {
    if (label) return label;
    if (type) return type;
    if (source?.includes('SOP')) return 'SOP Document';
    if (source?.includes('machines')) return 'Machine Data';
    if (source?.includes('maintenance')) return 'Maintenance Logs';
    return 'Data Source';
  };

  const getDisplayName = () => {
    if (friendlyName) return friendlyName;
    return source || 'Unknown Source';
  };

  return (
    <div className={`source-card ${expanded ? 'expanded' : ''}`} onClick={() => setExpanded(!expanded)}>
      <div className="source-card-header">
        <span className="source-icon">{getIcon()}</span>
        <div className="source-info">
          <span className="source-label">{getLabel()}</span>
          <span className="source-friendly-name">{getDisplayName()}</span>
        </div>
        <span className="source-expand">{expanded ? '▾' : '▸'}</span>
      </div>
      {expanded && (
        <div className="source-card-body">
          {section && <p className="source-section">Section: {section}</p>}
          {excerpt && <p className="source-excerpt">{excerpt}</p>}
          {sections && sections.length > 0 && (
            <div className="source-sections">
              {sections.map((s, i) => (
                <span key={i} className="source-section-tag">{s}</span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
