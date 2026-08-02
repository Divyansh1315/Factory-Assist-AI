import { useState, useEffect } from 'react';

const STORAGE_KEY = 'fa_search_history';
const MAX_HISTORY = 8;

/**
 * Search History — recent and pinned searches
 * Persists in localStorage. Supports pin, delete, repeat.
 */
export default function SearchHistory({ onSearchClick, currentQuery }) {
  const [history, setHistory] = useState([]);
  const [showAll, setShowAll] = useState(false);

  // Load from localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) setHistory(JSON.parse(stored));
    } catch { /* ignore */ }
  }, []);

  // Save to localStorage
  const saveHistory = (newHistory) => {
    setHistory(newHistory);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newHistory));
    } catch { /* ignore */ }
  };

  // Add a search to history (called externally)
  useEffect(() => {
    if (!currentQuery || currentQuery.trim().length < 3) return;
    const trimmed = currentQuery.trim();

    setHistory(prev => {
      const existing = prev.find(h => h.query === trimmed);
      if (existing) {
        // Move to top, increment count
        const updated = prev.map(h =>
          h.query === trimmed ? { ...h, count: (h.count || 1) + 1, timestamp: Date.now() } : h
        );
        updated.sort((a, b) => b.timestamp - a.timestamp);
        saveHistory(updated);
        return updated;
      }
      const newEntry = { query: trimmed, timestamp: Date.now(), pinned: false, count: 1 };
      const updated = [newEntry, ...prev].slice(0, MAX_HISTORY);
      saveHistory(updated);
      return updated;
    });
  }, [currentQuery]);

  const handlePin = (query) => {
    const updated = history.map(h =>
      h.query === query ? { ...h, pinned: !h.pinned } : h
    );
    // Pinned items first
    updated.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.timestamp - a.timestamp);
    saveHistory(updated);
  };

  const handleDelete = (query) => {
    const updated = history.filter(h => h.query !== query);
    saveHistory(updated);
  };

  if (history.length === 0) return null;

  const displayed = showAll ? history : history.slice(0, 4);
  const pinned = history.filter(h => h.pinned);
  const recent = history.filter(h => !h.pinned);

  return (
    <div className="search-history">
      <div className="search-history-header">
        <span className="search-history-label">Recent Searches</span>
        {history.length > 4 && (
          <button className="search-history-toggle" onClick={() => setShowAll(!showAll)}>
            {showAll ? 'Show less' : `Show all (${history.length})`}
          </button>
        )}
      </div>

      {/* Pinned */}
      {pinned.length > 0 && (
        <div className="search-history-section">
          <span className="search-history-section-label">📌 Pinned</span>
          {pinned.map(item => (
            <HistoryItem
              key={item.query}
              item={item}
              onClick={() => onSearchClick(item.query)}
              onPin={() => handlePin(item.query)}
              onDelete={() => handleDelete(item.query)}
            />
          ))}
        </div>
      )}

      {/* Recent */}
      <div className="search-history-section">
        {pinned.length > 0 && <span className="search-history-section-label">🕐 Recent</span>}
        {(showAll ? recent : recent.slice(0, 4 - pinned.length)).map(item => (
          <HistoryItem
            key={item.query}
            item={item}
            onClick={() => onSearchClick(item.query)}
            onPin={() => handlePin(item.query)}
            onDelete={() => handleDelete(item.query)}
          />
        ))}
      </div>
    </div>
  );
}

function HistoryItem({ item, onClick, onPin, onDelete }) {
  return (
    <div className="search-history-item">
      <button className="search-history-query" onClick={onClick} title="Search again">
        <span className="search-history-icon">{item.pinned ? '📌' : '🔍'}</span>
        <span className="search-history-text">{item.query}</span>
        {item.count > 1 && <span className="search-history-count">×{item.count}</span>}
      </button>
      <div className="search-history-actions">
        <button
          className={`search-history-action ${item.pinned ? 'pinned' : ''}`}
          onClick={(e) => { e.stopPropagation(); onPin(); }}
          title={item.pinned ? 'Unpin' : 'Pin'}
          aria-label={item.pinned ? 'Unpin search' : 'Pin search'}
        >
          📌
        </button>
        <button
          className="search-history-action"
          onClick={(e) => { e.stopPropagation(); onDelete(); }}
          title="Remove"
          aria-label="Remove from history"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
