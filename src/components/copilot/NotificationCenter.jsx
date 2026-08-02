import { useState } from 'react';
import { useAIContext } from '../../context/AIContextEngine';

/**
 * Notification Center — bell icon with dropdown
 * Shows: maintenance due, high risk, SOP updates, report generated, etc.
 * Contextual actions on each notification.
 */
export default function NotificationCenter({ onAction }) {
  const [open, setOpen] = useState(false);
  const { notifications, unreadCount, markNotificationRead, clearNotifications } = useAIContext();

  return (
    <div className="notification-center">
      <button
        className="notification-bell"
        onClick={() => setOpen(!open)}
        aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
        aria-expanded={open}
      >
        🔔
        {unreadCount > 0 && <span className="notification-badge">{unreadCount}</span>}
      </button>

      {open && (
        <div className="notification-dropdown" role="menu">
          <div className="notification-dropdown-header">
            <span className="notification-dropdown-title">Notifications</span>
            {notifications.length > 0 && (
              <button className="notification-clear" onClick={clearNotifications}>Clear all</button>
            )}
          </div>

          <div className="notification-list">
            {notifications.length === 0 ? (
              <p className="notification-empty">No notifications</p>
            ) : (
              notifications.map(n => (
                <div
                  key={n.id}
                  className={`notification-item ${n.read ? '' : 'notification-item--unread'}`}
                  onClick={() => { markNotificationRead(n.id); onAction?.(n); }}
                  role="menuitem"
                >
                  <span className="notification-item-icon">{getNotifIcon(n.type)}</span>
                  <div className="notification-item-content">
                    <span className="notification-item-title">{n.title}</span>
                    <span className="notification-item-time">{getTimeSince(n.timestamp)}</span>
                  </div>
                  {!n.read && <span className="notification-item-dot" />}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function getNotifIcon(type) {
  const icons = { maintenance: '🔧', risk: '⚠️', sop: '📘', report: '📊', recommendation: '💡', system: 'ℹ️' };
  return icons[type] || '📌';
}

function getTimeSince(ts) {
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60) return 'Just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}
