import { useState, useEffect, useCallback } from 'react';

const BOOKMARKS_KEY = 'fa_doc_bookmarks';

/**
 * Bookmarks & Notes system — localStorage-persisted
 * Supports: bookmark sections, add notes, pin, recently viewed, favorites
 */
export default function BookmarksPanel({ onNavigate, currentResult }) {
  const [bookmarks, setBookmarks] = useState([]);
  const [showPanel, setShowPanel] = useState(false);

  // Load bookmarks from localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem(BOOKMARKS_KEY);
      if (stored) setBookmarks(JSON.parse(stored));
    } catch { /* ignore */ }
  }, []);

  // Save to localStorage
  const save = useCallback((updated) => {
    setBookmarks(updated);
    try {
      localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(updated));
    } catch { /* ignore */ }
  }, []);

  // Check if current section is bookmarked
  const isBookmarked = useCallback((result) => {
    if (!result) return false;
    return bookmarks.some(b => b.sectionId === result.id || (b.heading === result.heading && b.fileName === result.fileName));
  }, [bookmarks]);

  // Toggle bookmark
  const toggleBookmark = useCallback((result) => {
    if (!result) return;

    const existing = bookmarks.find(b =>
      b.sectionId === result.id || (b.heading === result.heading && b.fileName === result.fileName)
    );

    if (existing) {
      save(bookmarks.filter(b => b !== existing));
    } else {
      const newBookmark = {
        sectionId: result.id,
        heading: result.heading,
        fileName: result.fileName,
        documentMeta: result.documentMeta,
        note: '',
        pinned: false,
        createdAt: Date.now()
      };
      save([newBookmark, ...bookmarks]);
    }
  }, [bookmarks, save]);

  // Update note
  const updateNote = useCallback((sectionId, note) => {
    save(bookmarks.map(b =>
      b.sectionId === sectionId ? { ...b, note } : b
    ));
  }, [bookmarks, save]);

  // Toggle pin
  const togglePin = useCallback((sectionId) => {
    const updated = bookmarks.map(b =>
      b.sectionId === sectionId ? { ...b, pinned: !b.pinned } : b
    );
    updated.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.createdAt - a.createdAt);
    save(updated);
  }, [bookmarks, save]);

  // Remove bookmark
  const removeBookmark = useCallback((sectionId) => {
    save(bookmarks.filter(b => b.sectionId !== sectionId));
  }, [bookmarks, save]);

  if (!showPanel && bookmarks.length === 0) return null;

  return (
    <div className="bookmarks-panel">
      <button
        className="bookmarks-toggle"
        onClick={() => setShowPanel(!showPanel)}
        aria-expanded={showPanel}
      >
        <span className="bookmarks-toggle-icon">📌</span>
        <span className="bookmarks-toggle-label">
          Bookmarks {bookmarks.length > 0 && `(${bookmarks.length})`}
        </span>
        <span className="bookmarks-toggle-arrow">{showPanel ? '▾' : '▸'}</span>
      </button>

      {showPanel && (
        <div className="bookmarks-list">
          {bookmarks.length === 0 ? (
            <p className="bookmarks-empty">No bookmarks yet. Click 🔖 on any section to bookmark it.</p>
          ) : (
            bookmarks.map((bm) => (
              <BookmarkItem
                key={bm.sectionId}
                bookmark={bm}
                isCurrent={currentResult?.id === bm.sectionId}
                onNavigate={() => onNavigate?.(bm)}
                onPin={() => togglePin(bm.sectionId)}
                onRemove={() => removeBookmark(bm.sectionId)}
                onNoteChange={(note) => updateNote(bm.sectionId, note)}
              />
            ))
          )}
        </div>
      )}
    </div>
  );
}

function BookmarkItem({ bookmark, isCurrent, onNavigate, onPin, onRemove, onNoteChange }) {
  const [editingNote, setEditingNote] = useState(false);
  const [noteText, setNoteText] = useState(bookmark.note || '');

  const handleNoteSave = () => {
    onNoteChange(noteText);
    setEditingNote(false);
  };

  return (
    <div className={`bookmark-item ${isCurrent ? 'bookmark-item--current' : ''}`}>
      <div className="bookmark-item-header">
        <button className="bookmark-item-nav" onClick={onNavigate}>
          <span className="bookmark-item-icon">{bookmark.pinned ? '📌' : '🔖'}</span>
          <div className="bookmark-item-info">
            <span className="bookmark-item-heading">{bookmark.heading}</span>
            <span className="bookmark-item-source">{getFriendlyName(bookmark.fileName)}</span>
          </div>
        </button>
        <div className="bookmark-item-actions">
          <button className="bm-action" onClick={onPin} title={bookmark.pinned ? 'Unpin' : 'Pin'}>
            {bookmark.pinned ? '📌' : '📍'}
          </button>
          <button className="bm-action" onClick={() => setEditingNote(!editingNote)} title="Add note">
            📝
          </button>
          <button className="bm-action bm-action--danger" onClick={onRemove} title="Remove">
            ✕
          </button>
        </div>
      </div>

      {/* Note */}
      {(editingNote || bookmark.note) && (
        <div className="bookmark-item-note">
          {editingNote ? (
            <div className="bookmark-note-edit">
              <textarea
                className="bookmark-note-textarea"
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Add a personal note..."
                rows={2}
              />
              <div className="bookmark-note-btns">
                <button className="bookmark-note-save" onClick={handleNoteSave}>Save</button>
                <button className="bookmark-note-cancel" onClick={() => setEditingNote(false)}>Cancel</button>
              </div>
            </div>
          ) : (
            <p className="bookmark-note-text" onClick={() => setEditingNote(true)}>
              💬 {bookmark.note}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function getFriendlyName(fileName) {
  if (!fileName) return '';
  if (fileName.includes('SOP-001') || fileName.includes('Hydraulic')) return 'Hydraulic Press SOP';
  if (fileName.includes('SOP-002') || fileName.includes('CNC')) return 'CNC Machine SOP';
  if (fileName.includes('SOP-003') || fileName.includes('Conveyor')) return 'Conveyor Belt SOP';
  return fileName.replace('.docx', '').replace(/_/g, ' ');
}

// Export helpers for use by parent components
export function useBookmarks() {
  const [bookmarks, setBookmarks] = useState([]);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(BOOKMARKS_KEY);
      if (stored) setBookmarks(JSON.parse(stored));
    } catch { /* ignore */ }
  }, []);

  const isBookmarked = (result) => {
    if (!result) return false;
    return bookmarks.some(b => b.sectionId === result.id || (b.heading === result.heading && b.fileName === result.fileName));
  };

  const toggleBookmark = (result) => {
    if (!result) return;
    const existing = bookmarks.find(b =>
      b.sectionId === result.id || (b.heading === result.heading && b.fileName === result.fileName)
    );

    let updated;
    if (existing) {
      updated = bookmarks.filter(b => b !== existing);
    } else {
      updated = [{
        sectionId: result.id,
        heading: result.heading,
        fileName: result.fileName,
        documentMeta: result.documentMeta,
        note: '',
        pinned: false,
        createdAt: Date.now()
      }, ...bookmarks];
    }

    setBookmarks(updated);
    try { localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(updated)); } catch { /* */ }
  };

  return { bookmarks, isBookmarked, toggleBookmark };
}
