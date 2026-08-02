import { useState, useEffect, useCallback, createContext, useContext } from 'react';

/**
 * Enterprise Toast Notification System
 * Supports: success, warning, error, info
 * Features: auto-dismiss, undo action, stacking, animations
 */

// ─── Toast Context ───────────────────────────────────────────────────────
const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((message, options = {}) => {
    const id = Date.now() + Math.random();
    const toast = {
      id,
      message,
      type: options.type || 'info',
      duration: options.duration ?? 4000,
      action: options.action || null,
      actionLabel: options.actionLabel || 'Undo',
      dismissible: options.dismissible !== false
    };

    setToasts(prev => [...prev, toast]);

    if (toast.duration > 0) {
      setTimeout(() => removeToast(id), toast.duration);
    }

    return id;
  }, []);

  const removeToast = useCallback((id) => {
    setToasts(prev => prev.map(t => t.id === id ? { ...t, exiting: true } : t));
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 300);
  }, []);

  const success = useCallback((msg, opts) => addToast(msg, { ...opts, type: 'success' }), [addToast]);
  const warning = useCallback((msg, opts) => addToast(msg, { ...opts, type: 'warning' }), [addToast]);
  const error = useCallback((msg, opts) => addToast(msg, { ...opts, type: 'error' }), [addToast]);
  const info = useCallback((msg, opts) => addToast(msg, { ...opts, type: 'info' }), [addToast]);

  return (
    <ToastContext.Provider value={{ addToast, removeToast, success, warning, error, info }}>
      {children}
      <ToastContainer toasts={toasts} onDismiss={removeToast} />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    // Fallback for components outside provider
    return {
      success: () => {},
      warning: () => {},
      error: () => {},
      info: () => {},
      addToast: () => {},
      removeToast: () => {}
    };
  }
  return context;
}

// ─── Toast Container ─────────────────────────────────────────────────────
function ToastContainer({ toasts, onDismiss }) {
  if (toasts.length === 0) return null;

  return (
    <div className="toast-container" role="region" aria-live="polite" aria-label="Notifications">
      {toasts.map(toast => (
        <Toast key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  );
}

// ─── Individual Toast ────────────────────────────────────────────────────
function Toast({ toast, onDismiss }) {
  const { id, message, type, action, actionLabel, dismissible, exiting } = toast;

  const icons = {
    success: '✓',
    warning: '⚠',
    error: '✕',
    info: 'ℹ'
  };

  return (
    <div
      className={`toast toast--${type} ${exiting ? 'toast--exiting' : ''}`}
      role="alert"
    >
      <span className={`toast-icon toast-icon--${type}`}>{icons[type]}</span>
      <span className="toast-message">{message}</span>
      {action && (
        <button className="toast-action" onClick={() => { action(); onDismiss(id); }}>
          {actionLabel}
        </button>
      )}
      {dismissible && (
        <button className="toast-dismiss" onClick={() => onDismiss(id)} aria-label="Dismiss notification">
          ✕
        </button>
      )}
    </div>
  );
}
