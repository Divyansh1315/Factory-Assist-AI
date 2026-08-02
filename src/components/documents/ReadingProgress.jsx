import { useState, useEffect } from 'react';

/**
 * Reading Progress indicator
 * Shows: progress bar, estimated time, current section, completion %
 */
export default function ReadingProgress({ contentRef, result, toc, activeId }) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const el = contentRef?.current;
    if (!el) return;

    const handleScroll = () => {
      const { scrollTop, scrollHeight, clientHeight } = el;
      const scrollable = scrollHeight - clientHeight;
      const pct = scrollable > 0 ? Math.round((scrollTop / scrollable) * 100) : 0;
      setProgress(Math.min(pct, 100));
    };

    el.addEventListener('scroll', handleScroll);
    handleScroll(); // Initial
    return () => el.removeEventListener('scroll', handleScroll);
  }, [contentRef, result?.id]);

  if (!result) return null;

  const totalSections = toc?.length || 1;
  const currentIndex = toc?.findIndex(t => t.id === activeId) ?? 0;
  const sectionProgress = totalSections > 1 ? Math.round(((currentIndex + 1) / totalSections) * 100) : progress;

  return (
    <div className="reading-progress">
      {/* Progress bar */}
      <div className="reading-progress-bar-wrap">
        <div
          className="reading-progress-bar"
          style={{ width: `${progress}%` }}
          role="progressbar"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Reading progress"
        />
      </div>

      {/* Stats */}
      <div className="reading-progress-stats">
        <span className="reading-progress-stat">
          <span className="rp-label">Progress</span>
          <span className="rp-value">{progress}%</span>
        </span>
        {toc && toc.length > 1 && (
          <span className="reading-progress-stat">
            <span className="rp-label">Section</span>
            <span className="rp-value">{currentIndex + 1}/{totalSections}</span>
          </span>
        )}
      </div>
    </div>
  );
}
