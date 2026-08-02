/**
 * Reusable status badge component
 * Used in Dashboard (machine status) and Recommendations (risk level)
 */
export default function StatusBadge({ status, type = 'status' }) {
  const getClassName = () => {
    if (type === 'risk') {
      if (status === 'high') return 'badge badge-danger';
      if (status === 'medium') return 'badge badge-warning';
      return 'badge badge-success';
    }

    const statusLower = (status || '').toLowerCase();
    if (statusLower === 'operational' || statusLower === 'active' || statusLower === 'running') {
      return 'badge badge-success';
    }
    if (statusLower === 'under maintenance' || statusLower === 'maintenance') {
      return 'badge badge-warning';
    }
    if (statusLower === 'faulted' || statusLower === 'down' || statusLower === 'broken' || statusLower === 'stopped') {
      return 'badge badge-danger';
    }
    return 'badge badge-default';
  };

  return <span className={getClassName()}>{status}</span>;
}
