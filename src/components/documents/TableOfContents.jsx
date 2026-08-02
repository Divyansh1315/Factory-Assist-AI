import { useState, useEffect } from 'react';

/**
 * Interactive Table of Contents with active section tracking
 * Generated from document headings, supports click navigation
 */
export default function TableOfContents({ toc, activeId, onSectionClick, bookmarks }) {
  const [collapsed, setCollapsed] = useState(false);

  if (!toc || toc.length === 0) return null;

  return (
    <div className={`viewer-toc ${collapsed ? 'viewer-toc--collapsed' : ''}`}>
      <div className="viewer-toc-header">
        <span className="viewer-toc-title">Contents</span>
        <button
          className="viewer-toc-collapse"
          onClick={() => setCollapsed(!collapsed)}
          aria-label={collapsed ? 'Expand table of contents' : 'Collapse table of contents'}
        >
          {collapsed ? '▸' : '▾'}
        </button>
      </div>

      {!collapsed && (
        <nav className="viewer-toc-nav" aria-label="Document sections">
          <ul className="viewer-toc-list">
            {toc.map((entry, i) => {
              const isActive = activeId === entry.id;
              const isBookmarked = bookmarks?.some(b => b.sectionId === entry.id);

              return (
                <li key={entry.id || i} className="viewer-toc-item">
                  <button
                    className={`viewer-toc-link ${isActive ? 'viewer-toc-link--active' : ''}`}
                    onClick={() => onSectionClick(entry)}
                    aria-current={isActive ? 'true' : undefined}
                  >
                    <span className="viewer-toc-indicator">
                      {isActive && <span className="viewer-toc-dot" />}
                    </span>
                    <span className="viewer-toc-text">{entry.heading}</span>
                    <span className="viewer-toc-badges">
                      {entry.hasSafety && <span className="toc-badge toc-badge--safety" title="Contains safety info">⚠️</span>}
                      {entry.hasSteps && <span className="toc-badge toc-badge--steps" title="Contains steps">📋</span>}
                      {isBookmarked && <span className="toc-badge toc-badge--bookmark" title="Bookmarked">📌</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </div>
  );
}
