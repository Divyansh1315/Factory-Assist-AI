import { useState } from 'react';

/**
 * Checklist Panel — generated from procedural content
 * Supports: check/uncheck, copy, print, critical step highlighting
 */
export default function ChecklistPanel({ checklist, onClose }) {
  const [items, setItems] = useState(checklist?.items || []);

  if (!checklist) return null;

  const toggleItem = (index) => {
    setItems(prev => prev.map((item, i) =>
      i === index ? { ...item, checked: !item.checked } : item
    ));
  };

  const completedCount = items.filter(i => i.checked).length;
  const totalCount = items.length;
  const progress = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const handleCopy = () => {
    const text = [
      checklist.title,
      `Document: ${checklist.document}`,
      `Generated: ${checklist.generatedAt}`,
      '',
      ...items.map((item, i) => `${item.checked ? '☑' : '☐'} ${i + 1}. ${item.text}`),
      '',
      ...(checklist.safetyReminders?.length > 0
        ? ['Safety Reminders:', ...checklist.safetyReminders.map(r => `  ⚠ ${r}`)]
        : [])
    ].join('\n');

    navigator.clipboard.writeText(text).catch(() => {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    });
  };

  return (
    <div className="checklist-panel">
      <div className="checklist-panel-header">
        <div className="checklist-panel-title-row">
          <span className="checklist-panel-icon">✅</span>
          <h4 className="checklist-panel-title">{checklist.title}</h4>
        </div>
        <div className="checklist-panel-actions">
          <button className="checklist-action-btn" onClick={handleCopy} title="Copy checklist">📋</button>
          <button className="checklist-action-btn" onClick={() => window.print()} title="Print">🖨</button>
          {onClose && <button className="checklist-action-btn" onClick={onClose} title="Close">✕</button>}
        </div>
      </div>

      {/* Progress */}
      <div className="checklist-progress">
        <div className="checklist-progress-bar-wrap">
          <div className="checklist-progress-bar" style={{ width: `${progress}%` }} />
        </div>
        <span className="checklist-progress-text">{completedCount}/{totalCount} completed</span>
      </div>

      {/* Safety Reminders */}
      {checklist.safetyReminders && checklist.safetyReminders.length > 0 && (
        <div className="checklist-safety">
          {checklist.safetyReminders.map((r, i) => (
            <span key={i} className="checklist-safety-tag">⚠️ {r}</span>
          ))}
        </div>
      )}

      {/* Checklist Items */}
      <div className="checklist-items">
        {items.map((item, i) => (
          <label
            key={i}
            className={`checklist-item ${item.checked ? 'checklist-item--done' : ''} ${item.critical ? 'checklist-item--critical' : ''}`}
          >
            <input
              type="checkbox"
              checked={item.checked}
              onChange={() => toggleItem(i)}
              className="checklist-checkbox"
            />
            <span className="checklist-item-number">{i + 1}.</span>
            <span className="checklist-item-text">{item.text}</span>
            {item.critical && <span className="checklist-critical-badge">Critical</span>}
          </label>
        ))}
      </div>

      {/* Footer */}
      <div className="checklist-footer">
        <span className="checklist-footer-source">Source: {checklist.document}</span>
        <span className="checklist-footer-date">Generated: {checklist.generatedAt}</span>
      </div>
    </div>
  );
}
