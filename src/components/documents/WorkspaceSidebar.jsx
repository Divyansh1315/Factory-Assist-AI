import { useState, useEffect, useCallback } from 'react';

const WORKSPACE_KEY = 'fa_workspace_history';
const MAX_ITEMS = 20;

/**
 * Workspace Sidebar — persistent sidebar with:
 * - Recent documents viewed
 * - Saved AI outputs (training notes, quizzes, etc.)
 * - Workspace history
 * Session state with localStorage persistence.
 */
export default function WorkspaceSidebar({ onNavigate, onLoadOutput, currentResult }) {
  const [workspace, setWorkspace] = useState({ recentDocs: [], savedOutputs: [] });
  const [activeTab, setActiveTab] = useState('recent');
  const [collapsed, setCollapsed] = useState(true);

  // Load workspace from localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem(WORKSPACE_KEY);
      if (stored) setWorkspace(JSON.parse(stored));
    } catch { /* ignore */ }
  }, []);

  // Save to localStorage
  const save = useCallback((updated) => {
    setWorkspace(updated);
    try { localStorage.setItem(WORKSPACE_KEY, JSON.stringify(updated)); } catch { /* */ }
  }, []);

  // Track document views
  useEffect(() => {
    if (!currentResult) return;
    setWorkspace(prev => {
      const existing = prev.recentDocs.find(d => d.id === currentResult.id);
      if (existing) {
        const updated = prev.recentDocs.filter(d => d.id !== currentResult.id);
        updated.unshift({ ...existing, viewedAt: Date.now() });
        const result = { ...prev, recentDocs: updated.slice(0, MAX_ITEMS) };
        save(result);
        return result;
      }
      const newDoc = {
        id: currentResult.id,
        heading: currentResult.heading,
        fileName: currentResult.fileName,
        viewedAt: Date.now()
      };
      const result = { ...prev, recentDocs: [newDoc, ...prev.recentDocs].slice(0, MAX_ITEMS) };
      save(result);
      return result;
    });
  }, [currentResult?.id]);

  // Save a generated output to workspace
  const saveOutput = useCallback((action, output, sectionHeading) => {
    setWorkspace(prev => {
      const entry = {
        id: `${action}-${Date.now()}`,
        action,
        title: output.title || `${action} output`,
        sectionHeading,
        savedAt: Date.now(),
        output
      };
      const result = { ...prev, savedOutputs: [entry, ...prev.savedOutputs].slice(0, MAX_ITEMS) };
      save(result);
      return result;
    });
  }, [save]);

  // Remove saved output
  const removeOutput = useCallback((id) => {
    setWorkspace(prev => {
      const result = { ...prev, savedOutputs: prev.savedOutputs.filter(o => o.id !== id) };
      save(result);
      return result;
    });
  }, [save]);

  // Clear all history
  const clearHistory = useCallback(() => {
    save({ recentDocs: [], savedOutputs: [] });
  }, [save]);

  const totalItems = workspace.recentDocs.length + workspace.savedOutputs.length;

  return (
    <div className={`workspace-sidebar ${collapsed ? 'workspace-sidebar--collapsed' : ''}`}>
      <button
        className="workspace-sidebar-toggle"
        onClick={() => setCollapsed(!collapsed)}
        aria-label={collapsed ? 'Open workspace' : 'Close workspace'}
      >
        <span className="workspace-toggle-icon">{collapsed ? '📂' : '✕'}</span>
        {collapsed && totalItems > 0 && <span className="workspace-toggle-badge">{totalItems}</span>}
      </button>

      {!collapsed && (
        <div className="workspace-sidebar-content">
          <div className="workspace-sidebar-header">
            <h4 className="workspace-sidebar-title">Workspace</h4>
            {totalItems > 0 && (
              <button className="workspace-clear-btn" onClick={clearHistory}>Clear</button>
            )}
          </div>

          {/* Tabs */}
          <div className="workspace-tabs">
            <button
              className={`workspace-tab ${activeTab === 'recent' ? 'workspace-tab--active' : ''}`}
              onClick={() => setActiveTab('recent')}
            >
              📄 Recent ({workspace.recentDocs.length})
            </button>
            <button
              className={`workspace-tab ${activeTab === 'saved' ? 'workspace-tab--active' : ''}`}
              onClick={() => setActiveTab('saved')}
            >
              💾 Saved ({workspace.savedOutputs.length})
            </button>
          </div>

          {/* Recent Documents */}
          {activeTab === 'recent' && (
            <div className="workspace-list">
              {workspace.recentDocs.length === 0 ? (
                <p className="workspace-empty">No recently viewed documents</p>
              ) : (
                workspace.recentDocs.map(doc => (
                  <button
                    key={doc.id}
                    className={`workspace-item ${currentResult?.id === doc.id ? 'workspace-item--active' : ''}`}
                    onClick={() => onNavigate?.(doc)}
                  >
                    <span className="workspace-item-icon">📄</span>
                    <div className="workspace-item-info">
                      <span className="workspace-item-title">{doc.heading}</span>
                      <span className="workspace-item-meta">{getTimeSince(doc.viewedAt)}</span>
                    </div>
                  </button>
                ))
              )}
            </div>
          )}

          {/* Saved Outputs */}
          {activeTab === 'saved' && (
            <div className="workspace-list">
              {workspace.savedOutputs.length === 0 ? (
                <p className="workspace-empty">No saved outputs yet. Generate content from the Action Center to save it here.</p>
              ) : (
                workspace.savedOutputs.map(item => (
                  <div key={item.id} className="workspace-saved-item">
                    <button
                      className="workspace-item"
                      onClick={() => onLoadOutput?.(item)}
                    >
                      <span className="workspace-item-icon">{getActionIcon(item.action)}</span>
                      <div className="workspace-item-info">
                        <span className="workspace-item-title">{item.title}</span>
                        <span className="workspace-item-meta">{item.sectionHeading} • {getTimeSince(item.savedAt)}</span>
                      </div>
                    </button>
                    <button className="workspace-remove-btn" onClick={() => removeOutput(item.id)} title="Remove">✕</button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Export saveOutput for use by parent
export function useWorkspaceHistory() {
  const saveOutput = (action, output, sectionHeading) => {
    try {
      const stored = localStorage.getItem(WORKSPACE_KEY);
      const workspace = stored ? JSON.parse(stored) : { recentDocs: [], savedOutputs: [] };
      const entry = {
        id: `${action}-${Date.now()}`,
        action,
        title: output.title || `${action} output`,
        sectionHeading,
        savedAt: Date.now(),
        output
      };
      workspace.savedOutputs = [entry, ...workspace.savedOutputs].slice(0, MAX_ITEMS);
      localStorage.setItem(WORKSPACE_KEY, JSON.stringify(workspace));
    } catch { /* ignore */ }
  };

  return { saveOutput };
}

function getTimeSince(timestamp) {
  const seconds = Math.floor((Date.now() - timestamp) / 1000);
  if (seconds < 60) return 'Just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

function getActionIcon(action) {
  const icons = { training: '📚', quiz: '❓', toolbox_talk: '🗣', risk_assessment: '⚠️', maintenance_plan: '📅', workflow: '🔄' };
  return icons[action] || '📋';
}
