import { useState } from 'react';
import { useAIContext } from '../../context/AIContextEngine';

/**
 * AI Timeline — intelligent activity history
 * Shows: recent searches, viewed SOPs, generated reports, AI conversations.
 * Enables quick resume of previous work.
 */
export default function AITimeline({ onAction }) {
  const { timeline } = useAIContext();
  const [expanded, setExpanded] = useState(false);

  if (timeline.length === 0) return null;

  const displayed = expanded ? timeline : timeline.slice(0, 5);

  return (
    <div className="ai-timeline">
      <div className="ai-timeline-header">
        <span className="ai-timeline-icon">📜</span>
        <span className="ai-timeline-title">Activity Timeline</span>
        {timeline.length > 5 && (
          <button className="ai-timeline-toggle" onClick={() => setExpanded(!expanded)}>
            {expanded ? 'Show less' : `Show all (${timeline.length})`}
          </button>
        )}
      </div>

      <div className="ai-timeline-list">
        {displayed.map(entry => (
          <div key={entry.id} className="ai-timeline-entry" onClick={() => onAction?.(entry)}>
            <span className="ai-timeline-entry-icon">{getTypeIcon(entry.type)}</span>
            <div className="ai-timeline-entry-content">
              <span className="ai-timeline-entry-desc">{entry.description}</span>
              <span className="ai-timeline-entry-meta">
                {entry.page && <span className="ai-timeline-entry-page">{entry.page}</span>}
                <span className="ai-timeline-entry-time">{getTimeSince(entry.timestamp)}</span>
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function getTypeIcon(type) {
  const icons = {
    search: '🔍',
    machine_view: '🏭',
    document_view: '📄',
    report_generated: '📊',
    chat: '💬',
    action: '⚡',
    recommendation: '💡',
    checklist: '✅'
  };
  return icons[type] || '📌';
}

function getTimeSince(ts) {
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60) return 'Just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}
