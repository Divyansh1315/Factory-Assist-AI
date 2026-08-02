/**
 * Enterprise Search Result Card — Sprint 2 Enhanced
 * Displays: confidence badge, breadcrumb, document meta, reading time,
 * AI description, matching keywords, machine info, tags
 */
export default function SearchResultCard({ result, selected, onClick }) {
  if (!result) return null;

  const {
    heading,
    confidenceBadge,
    readingTime,
    description,
    breadcrumb,
    documentMeta,
    matchingKeywords,
    rank
  } = result;

  return (
    <div
      className={`search-result-card ${selected ? 'search-result-card--selected' : ''}`}
      onClick={onClick}
      role="button"
      tabIndex={0}
      aria-label={`Result ${rank}: ${heading}`}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onClick(); }}
    >
      {/* Top row: icon + meta + badge */}
      <div className="search-result-top">
        <div className="search-result-doc-icon">
          {getDocTypeIcon(documentMeta?.type)}
        </div>
        <div className="search-result-info">
          <div className="search-result-doc-type">
            <span className="search-result-type-label">{documentMeta?.type || 'Document'}</span>
            {documentMeta?.sopNumber && (
              <span className="search-result-sop-number">{documentMeta.sopNumber}</span>
            )}
          </div>
          <h4 className="search-result-heading">{heading}</h4>
          {/* Machine info */}
          {documentMeta?.machine && (
            <span className="search-result-machine">
              🏭 {documentMeta.machine}
            </span>
          )}
        </div>
        {/* Confidence Badge */}
        {confidenceBadge && (
          <div className={`search-result-badge badge-${confidenceBadge.level}`} title={`Score: ${Math.round(result.score * 100)}%`}>
            <span className="badge-icon">{confidenceBadge.icon}</span>
            <span className="badge-label">{confidenceBadge.label}</span>
          </div>
        )}
      </div>

      {/* Breadcrumb */}
      {breadcrumb && breadcrumb.length > 0 && (
        <div className="search-result-breadcrumb" aria-label="Document path">
          {breadcrumb.map((crumb, i) => (
            <span key={i} className={`breadcrumb-item breadcrumb-${crumb.type}`}>
              {i > 0 && <span className="breadcrumb-separator">›</span>}
              {crumb.label}
            </span>
          ))}
        </div>
      )}

      {/* AI Description */}
      {description && (
        <p className="search-result-description">{description}</p>
      )}

      {/* Matching Keywords / Tags */}
      {matchingKeywords && matchingKeywords.length > 0 && (
        <div className="search-result-keywords">
          {matchingKeywords.map((kw, i) => (
            <span key={i} className="search-result-keyword-tag">{kw}</span>
          ))}
        </div>
      )}

      {/* Footer: reading time + revision + date */}
      <div className="search-result-footer">
        {readingTime && (
          <span className="search-result-meta-tag">
            <span className="meta-tag-icon">⏱</span>
            {readingTime}
          </span>
        )}
        {documentMeta?.revision && (
          <span className="search-result-meta-tag">
            <span className="meta-tag-icon">📝</span>
            Rev {documentMeta.revision}
          </span>
        )}
        {documentMeta?.lastUpdated && documentMeta.lastUpdated !== 'N/A' && (
          <span className="search-result-meta-tag">
            <span className="meta-tag-icon">📅</span>
            {documentMeta.lastUpdated}
          </span>
        )}
      </div>
    </div>
  );
}

function getDocTypeIcon(type) {
  if (type === 'Standard Operating Procedure') return '📘';
  if (type === 'Manual') return '📕';
  return '📄';
}
