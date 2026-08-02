/**
 * AI Event Timeline
 * 
 * Displays recent maintenance/AI events in a vertical timeline.
 * Events are color-coded by severity (alert, warning, info).
 */

const EVENT_STYLES = {
  alert: { dot: '#dc2626', bg: '#fee2e2', icon: '🚨' },
  warning: { dot: '#d97706', bg: '#fef3c7', icon: '⚠️' },
  info: { dot: '#3b82f6', bg: '#dbeafe', icon: '📋' },
};

export default function EventTimeline({ events, onMachineClick }) {
  if (!events || events.length === 0) {
    return (
      <div className="ops-timeline-card">
        <h4 className="ops-timeline-title">
          <span>📡</span> AI Event Timeline
        </h4>
        <p className="ops-text-muted">No recent events.</p>
      </div>
    );
  }

  return (
    <div className="ops-timeline-card">
      <h4 className="ops-timeline-title">
        <span>📡</span> AI Event Timeline
      </h4>
      <div className="ops-timeline-list">
        {events.slice(0, 10).map((event, i) => {
          const style = EVENT_STYLES[event.type] || EVENT_STYLES.info;
          return (
            <div key={event.id || i} className="ops-timeline-event">
              <div className="ops-timeline-event-dot-col">
                <span className="ops-timeline-event-dot" style={{ backgroundColor: style.dot }} />
                {i < Math.min(events.length, 10) - 1 && <span className="ops-timeline-event-line" />}
              </div>
              <div className="ops-timeline-event-content">
                <div className="ops-timeline-event-header">
                  <span className="ops-timeline-event-time">{event.time}</span>
                  <span className="ops-timeline-event-date">{event.date}</span>
                </div>
                <p className="ops-timeline-event-desc">{event.description}</p>
                <button
                  className="ops-timeline-event-machine"
                  onClick={() => onMachineClick(event.machineId)}
                >
                  {style.icon} {event.machineName}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
