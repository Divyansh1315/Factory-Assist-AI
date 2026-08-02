import { useState, useMemo, useEffect } from 'react';
import StatusBadge from './StatusBadge';

/**
 * Scrollable machine list with column filters
 * Reused in Dashboard and Recommendations
 */
export default function MachineList({ machines, selectedId, onSelect, initialStatus }) {
  const [filters, setFilters] = useState({ name: '', type: '', location: '', status: initialStatus || '' });

  // Sync with external initialStatus prop
  useEffect(() => {
    setFilters(f => ({ ...f, status: initialStatus || '' }));
  }, [initialStatus]);

  // Extract unique values for dropdowns
  const uniqueTypes = useMemo(() => [...new Set(machines.map(m => m.Machine_Type || m.machine_type || m.type || m.Type || '').filter(Boolean))], [machines]);
  const uniqueLocations = useMemo(() => [...new Set(machines.map(m => m.Location || m.location || '').filter(Boolean))], [machines]);
  const uniqueStatuses = useMemo(() => [...new Set(machines.map(m => m.Status || m.status || '').filter(Boolean))], [machines]);

  // Apply filters
  const filtered = useMemo(() => {
    return machines.filter(machine => {
      const name = (machine.Machine_Name || machine.machine_name || machine.name || machine.Name || '').toLowerCase();
      const type = machine.Machine_Type || machine.machine_type || machine.type || machine.Type || '';
      const location = machine.Location || machine.location || '';
      const status = machine.Status || machine.status || '';

      if (filters.name && !name.includes(filters.name.toLowerCase())) return false;
      if (filters.type && type !== filters.type) return false;
      if (filters.location && location !== filters.location) return false;
      if (filters.status && status !== filters.status) return false;
      return true;
    });
  }, [machines, filters]);

  if (!machines || machines.length === 0) {
    return <p className="text-muted">No machines found.</p>;
  }

  return (
    <div className="machine-list">
      {/* Filter Row */}
      <div className="machine-filters">
        <input
          type="text"
          className="machine-filter-input"
          placeholder="Filter name..."
          value={filters.name}
          onChange={(e) => setFilters(f => ({ ...f, name: e.target.value }))}
        />
        <select
          className="machine-filter-select"
          value={filters.type}
          onChange={(e) => setFilters(f => ({ ...f, type: e.target.value }))}
        >
          <option value="">All Types</option>
          {uniqueTypes.map(t => <option key={t} value={t}>{t}</option>)}
        </select>
        <select
          className="machine-filter-select"
          value={filters.location}
          onChange={(e) => setFilters(f => ({ ...f, location: e.target.value }))}
        >
          <option value="">All Locations</option>
          {uniqueLocations.map(l => <option key={l} value={l}>{l}</option>)}
        </select>
        <select
          className="machine-filter-select"
          value={filters.status}
          onChange={(e) => setFilters(f => ({ ...f, status: e.target.value }))}
        >
          <option value="">All Status</option>
          {uniqueStatuses.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        {(filters.name || filters.type || filters.location || filters.status) && (
          <button className="machine-filter-clear" onClick={() => setFilters({ name: '', type: '', location: '', status: '' })}>
            ✕ Clear
          </button>
        )}
      </div>

      {/* Results count */}
      {(filters.name || filters.type || filters.location || filters.status) && (
        <span className="machine-filter-count">{filtered.length} of {machines.length} machines</span>
      )}

      {/* Table */}
      <table className="data-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Type</th>
            <th>Location</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {filtered.map(machine => {
            const id = String(machine.Machine_ID || machine.machine_id || machine.id || machine.ID || '');
            const name = machine.Machine_Name || machine.machine_name || machine.name || machine.Name || id;
            const type = machine.Machine_Type || machine.machine_type || machine.type || machine.Type || '-';
            const location = machine.Location || machine.location || '-';
            const status = machine.Status || machine.status || 'Unknown';

            return (
              <tr
                key={id}
                className={selectedId === id ? 'row-selected' : ''}
                onClick={() => onSelect(id)}
              >
                <td className="cell-name">{name}</td>
                <td>{type}</td>
                <td>{location}</td>
                <td><StatusBadge status={status} /></td>
              </tr>
            );
          })}
          {filtered.length === 0 && (
            <tr><td colSpan="4" className="text-muted" style={{ textAlign: 'center', padding: '20px' }}>No machines match filters</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
