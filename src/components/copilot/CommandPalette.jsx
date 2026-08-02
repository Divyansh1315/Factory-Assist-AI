import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useAIContext } from '../../context/AIContextEngine';

/**
 * Global Command Palette — Ctrl+K
 * Search everything: pages, machines, documents, actions, AI prompts.
 * Keyboard-navigable, instant results, cross-module navigation.
 */
export default function CommandPalette({ onNavigate }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef(null);
  const { recentSearches, preferences, currentMachine } = useAIContext();

  // Register Ctrl+K shortcut
  useEffect(() => {
    const handler = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setOpen(prev => !prev);
      }
      if (e.key === 'Escape' && open) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open]);

  // Focus input when opened
  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 50);
      setQuery('');
      setSelectedIndex(0);
    }
  }, [open]);

  // Get filtered results
  const results = useMemo(() => {
    return getResults(query, recentSearches, preferences, currentMachine);
  }, [query, recentSearches, preferences, currentMachine]);

  // Keyboard navigation
  const handleKeyDown = useCallback((e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(prev => Math.min(prev + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(prev => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter' && results[selectedIndex]) {
      e.preventDefault();
      executeResult(results[selectedIndex]);
    }
  }, [results, selectedIndex]);

  const executeResult = useCallback((result) => {
    setOpen(false);
    if (result.action) {
      result.action();
    } else if (result.navigate) {
      onNavigate?.(result.navigate, result.data);
    }
  }, [onNavigate]);

  if (!open) return null;

  return (
    <div className="cmd-palette-overlay" onClick={() => setOpen(false)} role="dialog" aria-modal="true" aria-label="Command palette">
      <div className="cmd-palette" onClick={e => e.stopPropagation()}>
        {/* Search Input */}
        <div className="cmd-palette-input-wrap">
          <span className="cmd-palette-icon">🔍</span>
          <input
            ref={inputRef}
            type="text"
            className="cmd-palette-input"
            value={query}
            onChange={e => { setQuery(e.target.value); setSelectedIndex(0); }}
            onKeyDown={handleKeyDown}
            placeholder="Search pages, machines, documents, or type a command..."
            aria-label="Command search"
          />
          <kbd className="cmd-palette-shortcut">ESC</kbd>
        </div>

        {/* Results */}
        <div className="cmd-palette-results" role="listbox">
          {results.length === 0 && query.length > 0 && (
            <div className="cmd-palette-empty">
              <span>No results for "{query}"</span>
            </div>
          )}

          {results.map((result, i) => (
            <button
              key={result.id}
              className={`cmd-palette-item ${i === selectedIndex ? 'cmd-palette-item--selected' : ''}`}
              onClick={() => executeResult(result)}
              role="option"
              aria-selected={i === selectedIndex}
            >
              <span className="cmd-palette-item-icon">{result.icon}</span>
              <div className="cmd-palette-item-content">
                <span className="cmd-palette-item-title">{result.title}</span>
                {result.subtitle && <span className="cmd-palette-item-subtitle">{result.subtitle}</span>}
              </div>
              <span className="cmd-palette-item-category">{result.category}</span>
            </button>
          ))}
        </div>

        {/* Footer */}
        <div className="cmd-palette-footer">
          <span><kbd>↑↓</kbd> Navigate</span>
          <span><kbd>↵</kbd> Select</span>
          <span><kbd>ESC</kbd> Close</span>
        </div>
      </div>
    </div>
  );
}

// ─── Result Generation ───────────────────────────────────────────────────

function getResults(query, recentSearches, preferences, currentMachine) {
  const all = [
    ...getPageResults(),
    ...getMachineResults(),
    ...getDocumentResults(),
    ...getActionResults(currentMachine),
    ...getRecentResults(recentSearches)
  ];

  if (!query.trim()) {
    // Show default: recent + pages + suggested
    return [
      ...getRecentResults(recentSearches).slice(0, 3),
      ...getPageResults(),
      ...getActionResults(currentMachine).slice(0, 3)
    ].slice(0, 10);
  }

  const lower = query.toLowerCase();
  return all.filter(item =>
    item.title.toLowerCase().includes(lower) ||
    (item.subtitle || '').toLowerCase().includes(lower) ||
    item.category.toLowerCase().includes(lower)
  ).slice(0, 10);
}

function getPageResults() {
  return [
    { id: 'nav-dashboard', icon: '📊', title: 'Dashboard', subtitle: 'Executive overview & KPIs', category: 'Navigation', navigate: '/' },
    { id: 'nav-chat', icon: '💬', title: 'AI Chat', subtitle: 'Ask the AI Copilot', category: 'Navigation', navigate: '/chat' },
    { id: 'nav-documents', icon: '📚', title: 'Knowledge Portal', subtitle: 'Search SOPs & documents', category: 'Navigation', navigate: '/documents' },
    { id: 'nav-machines', icon: '🏭', title: 'Machines', subtitle: 'Machine inventory & status', category: 'Navigation', navigate: '/' },
    { id: 'nav-reports', icon: '📈', title: 'Reports', subtitle: 'Generate maintenance reports', category: 'Navigation', navigate: '/reports' },
    { id: 'nav-recommendations', icon: '💡', title: 'Recommendations', subtitle: 'AI-powered suggestions', category: 'Navigation', navigate: '/recommendations' }
  ];
}

function getMachineResults() {
  return [
    { id: 'machine-m001', icon: '🔴', title: 'Hydraulic Press 01', subtitle: 'M001 • Press Shop', category: 'Machine', navigate: '/', data: { machineId: 'M001' } },
    { id: 'machine-m004', icon: '🔵', title: 'CNC Machine 01', subtitle: 'M004 • Machine Shop', category: 'Machine', navigate: '/', data: { machineId: 'M004' } },
    { id: 'machine-m007', icon: '🟢', title: 'Conveyor System 01', subtitle: 'M007 • Assembly Line', category: 'Machine', navigate: '/', data: { machineId: 'M007' } }
  ];
}

function getDocumentResults() {
  return [
    { id: 'doc-sop001', icon: '📘', title: 'Hydraulic Press Maintenance SOP', subtitle: 'SOP-001 • Rev 3.1', category: 'Document', navigate: '/documents', data: { query: 'Hydraulic Press SOP' } },
    { id: 'doc-sop002', icon: '📘', title: 'CNC Machine Maintenance SOP', subtitle: 'SOP-002 • Rev 3.2', category: 'Document', navigate: '/documents', data: { query: 'CNC Machine SOP' } },
    { id: 'doc-sop003', icon: '📘', title: 'Conveyor Belt Maintenance SOP', subtitle: 'SOP-003 • Rev 2.4', category: 'Document', navigate: '/documents', data: { query: 'Conveyor Belt SOP' } }
  ];
}

function getActionResults(currentMachine) {
  const actions = [
    { id: 'action-briefing', icon: '📋', title: 'Generate Executive Briefing', subtitle: 'AI-powered plant summary', category: 'Action', action: () => window.dispatchEvent(new CustomEvent('ai-briefing')) },
    { id: 'action-search-docs', icon: '🔍', title: 'Search Knowledge Base', subtitle: 'Find SOPs and procedures', category: 'Action', navigate: '/documents' },
    { id: 'action-ask-ai', icon: '🤖', title: 'Ask AI Copilot', subtitle: 'Open AI chat assistant', category: 'Action', navigate: '/chat' }
  ];

  if (currentMachine) {
    const name = currentMachine.Machine_Name || currentMachine.name;
    actions.unshift({
      id: 'action-machine-report',
      icon: '📊',
      title: `Generate Report for ${name}`,
      subtitle: 'Create maintenance report',
      category: 'Action',
      navigate: '/reports',
      data: { machine: name }
    });
  }

  return actions;
}

function getRecentResults(recentSearches) {
  return recentSearches.slice(0, 4).map((q, i) => ({
    id: `recent-${i}`,
    icon: '🕐',
    title: q,
    subtitle: 'Recent search',
    category: 'Recent',
    navigate: '/documents',
    data: { query: q }
  }));
}
