import { createContext, useContext, useState, useCallback, useEffect } from 'react';

/**
 * Global AI Context Engine — Sprint 6
 * 
 * Centralized context manager that tracks user state across all modules.
 * Enables cross-module intelligence: when a user views Machine M004 on
 * the Dashboard, the Document Assistant auto-suggests CNC SOPs,
 * the Report Generator pre-selects CNC Machine, etc.
 * 
 * Tracks: current page, machine, document, filters, timeline, preferences.
 * Persists workspace preferences in localStorage.
 */

const AIContext = createContext(null);

const PREFS_KEY = 'fa_ai_context_prefs';
const TIMELINE_KEY = 'fa_ai_timeline';
const MAX_TIMELINE = 30;

export function AIContextProvider({ children }) {
  // ─── Core Context State ─────────────────────────────────────
  const [currentPage, setCurrentPage] = useState('dashboard');
  const [currentMachine, setCurrentMachine] = useState(null);
  const [currentDocument, setCurrentDocument] = useState(null);
  const [currentFilters, setCurrentFilters] = useState({});
  const [recentSearches, setRecentSearches] = useState([]);

  // ─── AI Timeline (cross-module activity log) ────────────────
  const [timeline, setTimeline] = useState([]);

  // ─── User Preferences (persisted) ──────────────────────────
  const [preferences, setPreferences] = useState({
    pinnedMachines: [],
    favoriteDocs: [],
    favoritePrompts: [],
    preferredPlant: null
  });

  // ─── Notifications ──────────────────────────────────────────
  const [notifications, setNotifications] = useState([]);

  // Load persisted state on mount
  useEffect(() => {
    try {
      const storedPrefs = localStorage.getItem(PREFS_KEY);
      if (storedPrefs) setPreferences(JSON.parse(storedPrefs));

      const storedTimeline = localStorage.getItem(TIMELINE_KEY);
      if (storedTimeline) setTimeline(JSON.parse(storedTimeline));
    } catch { /* ignore */ }
  }, []);

  // Persist preferences
  const savePreferences = useCallback((updated) => {
    setPreferences(updated);
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(updated)); } catch { /* */ }
  }, []);

  // ─── Context Setters ────────────────────────────────────────

  const setPage = useCallback((page) => {
    setCurrentPage(page);
  }, []);

  const setMachine = useCallback((machine) => {
    setCurrentMachine(machine);
    if (machine) {
      addTimelineEntry('machine_view', `Viewed ${machine.Machine_Name || machine.name || machine.id}`, { machineId: machine.Machine_ID || machine.id });
    }
  }, []);

  const setDocument = useCallback((doc) => {
    setCurrentDocument(doc);
    if (doc) {
      addTimelineEntry('document_view', `Viewed: ${doc.heading || doc.title || 'Document'}`, { fileName: doc.fileName });
    }
  }, []);

  const addSearch = useCallback((query) => {
    setRecentSearches(prev => [query, ...prev.filter(q => q !== query)].slice(0, 10));
    addTimelineEntry('search', `Searched: "${query}"`);
  }, []);

  // ─── Timeline Management ────────────────────────────────────

  const addTimelineEntry = useCallback((type, description, data = {}) => {
    const entry = {
      id: Date.now() + Math.random(),
      type,
      description,
      data,
      timestamp: Date.now(),
      page: currentPage
    };

    setTimeline(prev => {
      const updated = [entry, ...prev].slice(0, MAX_TIMELINE);
      try { localStorage.setItem(TIMELINE_KEY, JSON.stringify(updated)); } catch { /* */ }
      return updated;
    });
  }, [currentPage]);

  // ─── Notification Management ────────────────────────────────

  const addNotification = useCallback((notification) => {
    const entry = {
      id: Date.now() + Math.random(),
      ...notification,
      read: false,
      timestamp: Date.now()
    };
    setNotifications(prev => [entry, ...prev].slice(0, 20));
  }, []);

  const markNotificationRead = useCallback((id) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
  }, []);

  const clearNotifications = useCallback(() => {
    setNotifications([]);
  }, []);

  // ─── Preference Helpers ─────────────────────────────────────

  const pinMachine = useCallback((machineId) => {
    savePreferences({
      ...preferences,
      pinnedMachines: preferences.pinnedMachines.includes(machineId)
        ? preferences.pinnedMachines.filter(id => id !== machineId)
        : [...preferences.pinnedMachines, machineId]
    });
  }, [preferences, savePreferences]);

  const favoriteDoc = useCallback((fileName) => {
    savePreferences({
      ...preferences,
      favoriteDocs: preferences.favoriteDocs.includes(fileName)
        ? preferences.favoriteDocs.filter(f => f !== fileName)
        : [...preferences.favoriteDocs, fileName]
    });
  }, [preferences, savePreferences]);

  const addFavoritePrompt = useCallback((prompt) => {
    savePreferences({
      ...preferences,
      favoritePrompts: [prompt, ...preferences.favoritePrompts.filter(p => p !== prompt)].slice(0, 10)
    });
  }, [preferences, savePreferences]);

  // ─── Cross-Module Suggestions ───────────────────────────────

  const getSuggestedActions = useCallback(() => {
    const actions = [];

    if (currentMachine) {
      const machineName = currentMachine.Machine_Name || currentMachine.name || 'this machine';
      actions.push({ id: 'view_sop', label: `View SOP for ${machineName}`, icon: '📘', page: 'documents', query: `${machineName} SOP` });
      actions.push({ id: 'maintenance_history', label: `Maintenance history for ${machineName}`, icon: '🔧', page: 'chat', query: `Show maintenance history for ${machineName}` });
      actions.push({ id: 'generate_report', label: `Generate report for ${machineName}`, icon: '📊', page: 'reports' });
    }

    if (currentDocument) {
      actions.push({ id: 'ask_about_doc', label: `Ask AI about "${currentDocument.heading}"`, icon: '🤖', page: 'chat', query: `Explain ${currentDocument.heading}` });
    }

    if (currentPage === 'dashboard') {
      actions.push({ id: 'ai_briefing', label: 'Generate executive briefing', icon: '📋', action: 'briefing' });
    }

    if (recentSearches.length > 0) {
      actions.push({ id: 'last_search', label: `Repeat: "${recentSearches[0]}"`, icon: '🔍', page: 'documents', query: recentSearches[0] });
    }

    return actions.slice(0, 5);
  }, [currentMachine, currentDocument, currentPage, recentSearches]);

  // ─── Context Value ──────────────────────────────────────────

  const value = {
    // State
    currentPage,
    currentMachine,
    currentDocument,
    currentFilters,
    recentSearches,
    timeline,
    preferences,
    notifications,

    // Setters
    setPage,
    setMachine,
    setDocument,
    setCurrentFilters,
    addSearch,

    // Timeline
    addTimelineEntry,

    // Notifications
    addNotification,
    markNotificationRead,
    clearNotifications,
    unreadCount: notifications.filter(n => !n.read).length,

    // Preferences
    pinMachine,
    favoriteDoc,
    addFavoritePrompt,

    // Intelligence
    getSuggestedActions
  };

  return (
    <AIContext.Provider value={value}>
      {children}
    </AIContext.Provider>
  );
}

/**
 * Hook to access the global AI context
 */
export function useAIContext() {
  const context = useContext(AIContext);
  if (!context) {
    // Fallback for components outside provider
    return {
      currentPage: 'unknown',
      currentMachine: null,
      currentDocument: null,
      currentFilters: {},
      recentSearches: [],
      timeline: [],
      preferences: { pinnedMachines: [], favoriteDocs: [], favoritePrompts: [] },
      notifications: [],
      setPage: () => {},
      setMachine: () => {},
      setDocument: () => {},
      setCurrentFilters: () => {},
      addSearch: () => {},
      addTimelineEntry: () => {},
      addNotification: () => {},
      markNotificationRead: () => {},
      clearNotifications: () => {},
      unreadCount: 0,
      pinMachine: () => {},
      favoriteDoc: () => {},
      addFavoritePrompt: () => {},
      getSuggestedActions: () => []
    };
  }
  return context;
}
