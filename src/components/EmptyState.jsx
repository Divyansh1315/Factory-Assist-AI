/**
 * Reusable empty state component
 * Used across all pages when no data is available
 */
export default function EmptyState({ icon = '📭', title, message }) {
  return (
    <div className="empty-state">
      <span className="empty-icon">{icon}</span>
      <h3>{title || 'No data available'}</h3>
      {message && <p>{message}</p>}
    </div>
  );
}
