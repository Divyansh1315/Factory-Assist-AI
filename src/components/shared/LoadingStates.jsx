/**
 * Enterprise Loading States — Sprint 5
 * Reusable skeleton loaders, shimmer effects, and progressive indicators.
 */

/**
 * Skeleton line — animated placeholder for text content
 */
export function SkeletonLine({ width = '100%', height = '14px', className = '' }) {
  return <div className={`skeleton skeleton-line ${className}`} style={{ width, height }} />;
}

/**
 * Skeleton block — animated placeholder for cards/panels
 */
export function SkeletonBlock({ width = '100%', height = '80px', radius = 'var(--radius)', className = '' }) {
  return <div className={`skeleton skeleton-block ${className}`} style={{ width, height, borderRadius: radius }} />;
}

/**
 * Skeleton Card — full card placeholder with header + lines
 */
export function SkeletonCard({ lines = 3 }) {
  return (
    <div className="skeleton-card">
      <div className="skeleton-card-header">
        <SkeletonBlock width="32px" height="32px" radius="50%" />
        <div className="skeleton-card-header-text">
          <SkeletonLine width="60%" height="12px" />
          <SkeletonLine width="40%" height="10px" />
        </div>
      </div>
      <div className="skeleton-card-body">
        {Array.from({ length: lines }).map((_, i) => (
          <SkeletonLine key={i} width={`${85 - i * 15}%`} height="12px" />
        ))}
      </div>
    </div>
  );
}

/**
 * Skeleton Result List — placeholder for search results
 */
export function SkeletonResultList({ count = 3 }) {
  return (
    <div className="skeleton-result-list">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="skeleton-result-item" style={{ animationDelay: `${i * 0.1}s` }}>
          <SkeletonBlock width="24px" height="24px" radius="6px" />
          <div className="skeleton-result-content">
            <SkeletonLine width="70%" height="13px" />
            <SkeletonLine width="90%" height="11px" />
            <SkeletonLine width="50%" height="10px" />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Progressive Loading Indicator — multi-stage with status messages
 */
export function ProgressiveLoader({ stages, currentStage }) {
  return (
    <div className="progressive-loader" role="status" aria-live="polite">
      <div className="progressive-loader-spinner">
        <div className="progressive-spinner" />
      </div>
      <div className="progressive-loader-stages">
        {stages.map((stage, i) => {
          const status = getStageStatus(i, stages.indexOf(currentStage));
          return (
            <div key={i} className={`progressive-stage progressive-stage--${status}`}>
              <span className="progressive-stage-icon">
                {status === 'done' ? '✓' : status === 'active' ? stage.icon : '○'}
              </span>
              <span className="progressive-stage-text">{stage.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function getStageStatus(index, activeIndex) {
  if (activeIndex < 0) return 'pending';
  if (index < activeIndex) return 'done';
  if (index === activeIndex) return 'active';
  return 'pending';
}

/**
 * Inline spinner — small loading indicator for buttons/inline use
 */
export function Spinner({ size = 16, className = '' }) {
  return (
    <svg
      className={`spinner ${className}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" opacity="0.2" />
      <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Content Placeholder — used when section is loading
 */
export function ContentPlaceholder({ message = 'Loading...', icon = '⏳' }) {
  return (
    <div className="content-placeholder" role="status">
      <span className="content-placeholder-icon">{icon}</span>
      <span className="content-placeholder-message">{message}</span>
      <Spinner size={14} />
    </div>
  );
}
