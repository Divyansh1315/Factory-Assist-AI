/**
 * Live Activity Feed
 * 
 * Displays recent maintenance activities and system events
 * in a compact scrollable feed format.
 */
export default function ActivityFeed({ activities, onMachineClick }) {
  if (!activities || activities.length === 0) {
    return (
      <div className="ops-activity-card">
        <h4 className="ops-activity-title">
          <span>📢</span> Live Activity Feed
        </h4>
        <p className="ops-text-muted">No recent activity.</p>
      </div>
    );
  }

  return (
    <div className="ops-activity-card">
      <h4 className="ops-activity-title">
        <span>📢</span> Live Activity Feed
      </h4>
      <div className="ops-activity-list">
        {activities.slice(0, 12).map((activity, i) => (
          <div key={activity.id || i} className="ops-activity-item">
            <div className="ops-activity-time-col">
              <span className="ops-activity-time">{activity.time}</span>
              <span className="ops-activity-date">{activity.date}</span>
            </div>
            <div className="ops-activity-content">
              <span className="ops-activity-text">{activity.activity}</span>
              <button
                className="ops-activity-machine-link"
                onClick={() => onMachineClick(activity.machineId)}
              >
                {activity.machineName}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
