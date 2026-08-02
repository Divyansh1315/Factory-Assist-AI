import { useState, useEffect } from 'react';
import { useApi } from '../hooks/useApi';
import LoadingSpinner from './LoadingSpinner';
import EmptyState from './EmptyState';

/**
 * Machine detail panel showing 10 most recent maintenance entries
 * Displayed when a machine is selected from the list
 */
export default function MachineDetail({ machineId }) {
  const [logs, setLogs] = useState([]);
  const { loading, error, get } = useApi();

  useEffect(() => {
    if (!machineId) return;

    async function fetchLogs() {
      const data = await get(`/machines/${machineId}/logs`);
      if (data) setLogs(data);
    }
    fetchLogs();
  }, [machineId, get]);

  if (!machineId) {
    return (
      <div className="machine-detail-placeholder">
        <p>Select a machine to view its maintenance history</p>
      </div>
    );
  }

  if (loading) return <LoadingSpinner message="Loading maintenance history..." />;
  if (error) return <p className="text-error">Error loading logs: {error}</p>;

  if (logs.length === 0) {
    return <EmptyState icon="📋" title="No maintenance records" message="No maintenance history exists for this machine." />;
  }

  return (
    <div className="machine-detail">
      <table className="data-table">
        <thead>
          <tr>
            <th>Date</th>
            <th>Type</th>
            <th>Duration (hrs)</th>
            <th>Fault</th>
            <th>Resolution</th>
          </tr>
        </thead>
        <tbody>
          {logs.map((log, i) => (
            <tr key={log.id || log.Log_ID || i}>
              <td>{log.Date || log.date || log.maintenance_date || '-'}</td>
              <td>{log.Maintenance_Type || log.type || log.Type || log.maintenance_type || '-'}</td>
              <td>{log.Repair_Duration_Hours || log.Downtime_Hours || log.duration || log.Duration || '-'}</td>
              <td>{log.Issue || log.Failure_Category || log.faultType || log.Fault_Type || '-'}</td>
              <td className="cell-truncate">{log.AI_Recommendation || log.Root_Cause || log.resolution || log.Resolution || '-'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
