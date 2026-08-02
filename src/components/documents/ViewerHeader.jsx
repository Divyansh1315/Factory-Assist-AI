/**
 * Enterprise Document Header — sticky bar with document metadata
 * Shows: icon, SOP number, revision, machine, reading time, status, bookmark btn
 */
export default function ViewerHeader({ result, onBookmark, isBookmarked }) {
  if (!result) return null;

  const meta = result.documentMeta || {};
  const readingTime = result.readingTime || estimateReading(result.content);

  return (
    <div className="viewer-header">
      <div className="viewer-header-left">
        <span className="viewer-header-icon">{getDocIcon(result.fileName)}</span>
        <div className="viewer-header-info">
          <h3 className="viewer-header-title">{result.heading}</h3>
          <div className="viewer-header-meta">
            {meta.sopNumber && <span className="viewer-meta-tag viewer-meta-sop">{meta.sopNumber}</span>}
            {meta.machine && <span className="viewer-meta-tag">🏭 {meta.machine}</span>}
            {meta.revision && <span className="viewer-meta-tag">Rev {meta.revision}</span>}
            {meta.lastUpdated && meta.lastUpdated !== 'N/A' && <span className="viewer-meta-tag">📅 {meta.lastUpdated}</span>}
            <span className="viewer-meta-tag">⏱ {readingTime}</span>
          </div>
        </div>
      </div>
      <div className="viewer-header-right">
        <button
          className={`viewer-bookmark-btn ${isBookmarked ? 'viewer-bookmark-btn--active' : ''}`}
          onClick={() => onBookmark?.(result)}
          title={isBookmarked ? 'Remove bookmark' : 'Bookmark this section'}
          aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark this section'}
        >
          {isBookmarked ? '📌' : '🔖'}
        </button>
      </div>
    </div>
  );
}

function getDocIcon(fileName) {
  if (!fileName) return '📄';
  if (fileName.includes('Hydraulic') || fileName.includes('SOP-001')) return '🔴';
  if (fileName.includes('CNC') || fileName.includes('SOP-002')) return '🔵';
  if (fileName.includes('Conveyor') || fileName.includes('SOP-003')) return '🟢';
  return '📄';
}

function estimateReading(content) {
  if (!content) return '< 1 min';
  const words = content.split(/\s+/).length;
  const mins = Math.ceil(words / 200);
  return mins <= 1 ? '< 1 min' : `${mins} min read`;
}
