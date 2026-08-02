import { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApi } from '../hooks/useApi';
import FactoryLayout from '../components/operations/FactoryLayout';
import MachineDetailsDrawer from '../components/operations/MachineDetailsDrawer';
import RiskHeatmap from '../components/operations/RiskHeatmap';
import ActivityFeed from '../components/operations/ActivityFeed';
import EventTimeline from '../components/operations/EventTimeline';
import KPICards from '../components/operations/KPICards';

/**
 * Factory Operations Command Center (Digital Twin Lite)
 * 
 * Enterprise-grade visualization combining:
 * - Plant health monitoring
 * - Interactive factory layout with zones
 * - Machine health cards
 * - AI-powered insights
 * - Maintenance timeline
 * - Risk heatmap
 * - Live activity feed
 */
export default function OperationsPage() {
  const [data, setData] = useState(null);
  const [selectedMachineId, setSelectedMachineId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFilters] = useState({
    department: '',
    type: '',
    status: '',
    riskLevel: '',
    zone: '',
  });
  const { loading, error, get } = useApi();
  const navigate = useNavigate();

  // Load operations data
  useEffect(() => {
    async function fetchData() {
      const result = await get('/operations');
      if (result) setData(result);
    }
    fetchData();
  }, []);

  // Filter machines based on search and filters
  const filteredMachines = useMemo(() => {
    if (!data?.machines) return [];
    let machines = data.machines;

    // Search filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      machines = machines.filter(m =>
        m.name.toLowerCase().includes(q) ||
        m.id.toLowerCase().includes(q) ||
        m.type.toLowerCase().includes(q) ||
        m.department.toLowerCase().includes(q) ||
        m.location.toLowerCase().includes(q)
      );
    }

    // Dropdown filters
    if (filters.department) {
      machines = machines.filter(m => m.department === filters.department);
    }
    if (filters.type) {
      machines = machines.filter(m => m.type === filters.type);
    }
    if (filters.status) {
      machines = machines.filter(m => m.status === filters.status);
    }
    if (filters.riskLevel) {
      machines = machines.filter(m => m.riskLevel === filters.riskLevel);
    }
    if (filters.zone) {
      machines = machines.filter(m => m.zone === filters.zone);
    }

    return machines;
  }, [data, searchQuery, filters]);

  // Filter options derived from data
  const filterOptions = useMemo(() => {
    if (!data?.machines) return { departments: [], types: [], statuses: [], zones: [] };
    const machines = data.machines;
    return {
      departments: [...new Set(machines.map(m => m.department).filter(Boolean))],
      types: [...new Set(machines.map(m => m.type).filter(Boolean))],
      statuses: [...new Set(machines.map(m => m.status).filter(Boolean))],
      zones: [...new Set(machines.map(m => m.zone).filter(Boolean))],
    };
  }, [data]);

  const hasActiveFilters = searchQuery || Object.values(filters).some(Boolean);

  // Filtered zones — recalculate zone health/risk based on visible machines
  const filteredZones = useMemo(() => {
    if (!data?.zones) return [];
    if (!hasActiveFilters) return data.zones;

    // Recalculate zone stats based on filtered machines
    const machinesByZone = {};
    filteredMachines.forEach(m => {
      if (!machinesByZone[m.zone]) machinesByZone[m.zone] = [];
      machinesByZone[m.zone].push(m);
    });

    return data.zones
      .map(zone => {
        const zoneMachines = machinesByZone[zone.id] || [];
        if (zoneMachines.length === 0) return null;
        const avgRisk = Math.round(zoneMachines.reduce((s, m) => s + m.riskScore, 0) / zoneMachines.length);
        const avgHealth = Math.round(zoneMachines.reduce((s, m) => s + m.healthScore, 0) / zoneMachines.length);
        return {
          ...zone,
          machineCount: zoneMachines.length,
          avgRisk,
          avgHealth,
          riskLevel: avgRisk >= 70 ? 'critical' : avgRisk >= 50 ? 'elevated' : avgRisk >= 30 ? 'medium' : 'low',
        };
      })
      .filter(Boolean);
  }, [data, filteredMachines, hasActiveFilters]);

  // Filtered timeline events based on visible machines
  const filteredTimeline = useMemo(() => {
    if (!data?.timelineEvents) return [];
    if (!hasActiveFilters) return data.timelineEvents;
    const machineIds = new Set(filteredMachines.map(m => m.id));
    return data.timelineEvents.filter(e => machineIds.has(e.machineId));
  }, [data, filteredMachines, hasActiveFilters]);

  // Filtered activity feed based on visible machines
  const filteredActivity = useMemo(() => {
    if (!data?.activityFeed) return [];
    if (!hasActiveFilters) return data.activityFeed;
    const machineIds = new Set(filteredMachines.map(m => m.id));
    return data.activityFeed.filter(a => machineIds.has(a.machineId));
  }, [data, filteredMachines, hasActiveFilters]);

  const handleMachineSelect = useCallback((machineId) => {
    setSelectedMachineId(machineId);
  }, []);

  const handleCloseDrawer = useCallback(() => {
    setSelectedMachineId(null);
  }, []);

  const handleAskAI = useCallback((machineId) => {
    const machine = data?.machines?.find(m => m.id === machineId);
    if (machine) {
      navigate('/chat', { state: { prefill: `Tell me about ${machine.name} (${machine.id}) - current health: ${machine.healthScore}%, status: ${machine.status}` } });
    }
  }, [data, navigate]);

  const clearFilters = () => {
    setFilters({ department: '', type: '', status: '', riskLevel: '', zone: '' });
    setSearchQuery('');
  };

  // Loading state
  if (loading && !data) {
    return (
      <div className="ops-page">
        <div className="ops-loading">
          <div className="ops-loading-spinner" />
          <div className="ops-loading-stages">
            <div className="ops-loading-stage active">
              <span className="ops-loading-icon">🏭</span>
              <span>Initializing Factory Digital Twin...</span>
            </div>
            <div className="ops-loading-stage">
              <span className="ops-loading-icon">📊</span>
              <span>Loading Machine Telemetry...</span>
            </div>
            <div className="ops-loading-stage">
              <span className="ops-loading-icon">🧠</span>
              <span>Generating AI Insights...</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="ops-page">
        <div className="ops-error">
          <span className="ops-error-icon">⚠️</span>
          <h3>Unable to load Operations Data</h3>
          <p>{error}</p>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const { plantHealth, plantStatus, statusSummary, kpis, zones, timelineEvents, activityFeed, analytics, systemStatus } = data;

  return (
    <div className="ops-page">
      {/* ─── Hero Section ───────────────────────────────────────── */}
      <section className="ops-hero">
        <div className="ops-hero-content">
          <div className="ops-hero-titles">
            <h1 className="ops-hero-title">Factory Operations Command Center</h1>
            <span className="ops-hero-badge">Digital Twin Lite</span>
          </div>
          <p className="ops-hero-subtitle">
            AI-powered visualization of plant health, machine condition, maintenance activities, and operational intelligence.
          </p>
          <div className="ops-hero-meta">
            <span className="ops-hero-meta-item">
              <span className="ops-meta-dot ops-meta-dot--green" />
              AI Online
            </span>
            <span className="ops-hero-meta-item">
              <span className="ops-meta-dot ops-meta-dot--green" />
              Bedrock Connected
            </span>
            <span className="ops-hero-meta-item">{systemStatus.totalMachines} Machines</span>
            <span className="ops-hero-meta-item">{systemStatus.totalLogs} Maintenance Records</span>
            <span className="ops-hero-meta-item">
              <span className="ops-meta-dot ops-meta-dot--green" />
              Knowledge Base
            </span>
          </div>
        </div>
        <div className="ops-hero-datetime">
          <span className="ops-hero-date">{new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
          <span className="ops-hero-time">{new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</span>
        </div>
      </section>

      {/* ─── Plant Health Banner ──────────────────────────────────── */}
      <section className="ops-health-banner">
        <div className="ops-health-main">
          <div className="ops-health-score-container">
            <svg viewBox="0 0 120 120" className="ops-health-ring">
              <circle cx="60" cy="60" r="52" fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="8" />
              <circle
                cx="60" cy="60" r="52"
                fill="none"
                stroke={plantHealth >= 80 ? '#34d399' : plantHealth >= 60 ? '#fbbf24' : '#f87171'}
                strokeWidth="8"
                strokeDasharray={`${plantHealth * 3.27} 327`}
                strokeLinecap="round"
                transform="rotate(-90 60 60)"
                className="ops-health-ring-progress"
              />
            </svg>
            <div className="ops-health-score-inner">
              <span className="ops-health-score-value">{plantHealth}%</span>
              <span className="ops-health-score-label">Plant Health</span>
            </div>
          </div>
          <div className="ops-health-status">
            <span className={`ops-health-status-badge ops-health-status--${plantStatus.toLowerCase()}`}>
              {plantStatus}
            </span>
            <span className="ops-health-status-label">Overall Status</span>
          </div>
        </div>
        <div className="ops-health-stats">
          <div className="ops-health-stat">
            <span className="ops-health-stat-value ops-color-green">{statusSummary.running}</span>
            <span className="ops-health-stat-label">Running</span>
          </div>
          <div className="ops-health-stat">
            <span className="ops-health-stat-value ops-color-yellow">{statusSummary.maintenance}</span>
            <span className="ops-health-stat-label">Maintenance</span>
          </div>
          <div className="ops-health-stat">
            <span className="ops-health-stat-value ops-color-red">{statusSummary.fault}</span>
            <span className="ops-health-stat-label">Fault</span>
          </div>
          <div className="ops-health-stat">
            <span className="ops-health-stat-value ops-color-blue">{kpis.highRisk}</span>
            <span className="ops-health-stat-label">High Risk</span>
          </div>
          <div className="ops-health-stat">
            <span className="ops-health-stat-value">{kpis.todayDowntime}h</span>
            <span className="ops-health-stat-label">Today&apos;s Downtime</span>
          </div>
        </div>
      </section>

      {/* ─── Executive KPI Cards ─────────────────────────────────── */}
      <KPICards kpis={kpis} statusSummary={statusSummary} plantHealth={plantHealth} />

      {/* ─── Search & Filters ──────────────────────────────────── */}
      <section className="ops-filters-section">
        <div className="ops-search-bar">
          <span className="ops-search-icon">🔍</span>
          <input
            type="text"
            className="ops-search-input"
            placeholder="Search machines by name, ID, department, type, or location..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <div className="ops-filters">
          <select className="ops-filter-select" value={filters.status} onChange={(e) => setFilters(f => ({ ...f, status: e.target.value }))}>
            <option value="">All Status</option>
            {filterOptions.statuses.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          <select className="ops-filter-select" value={filters.type} onChange={(e) => setFilters(f => ({ ...f, type: e.target.value }))}>
            <option value="">All Types</option>
            {filterOptions.types.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
          <select className="ops-filter-select" value={filters.department} onChange={(e) => setFilters(f => ({ ...f, department: e.target.value }))}>
            <option value="">All Departments</option>
            {filterOptions.departments.map(d => <option key={d} value={d}>{d}</option>)}
          </select>
          <select className="ops-filter-select" value={filters.riskLevel} onChange={(e) => setFilters(f => ({ ...f, riskLevel: e.target.value }))}>
            <option value="">All Risk Levels</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>
          <select className="ops-filter-select" value={filters.zone} onChange={(e) => setFilters(f => ({ ...f, zone: e.target.value }))}>
            <option value="">All Zones</option>
            {filterOptions.zones.map(z => <option key={z} value={z}>{z}</option>)}
          </select>
          {hasActiveFilters && (
            <button className="ops-filter-clear" onClick={clearFilters}>
              ✕ Clear Filters
            </button>
          )}
        </div>
        {hasActiveFilters && (
          <span className="ops-filter-count">{filteredMachines.length} of {data.machines.length} machines</span>
        )}
      </section>

      {/* ─── Interactive Factory Layout ──────────────────────────── */}
      <FactoryLayout
        zones={zones}
        machines={filteredMachines}
        selectedMachineId={selectedMachineId}
        onMachineSelect={handleMachineSelect}
      />

      {/* ─── Risk Heatmap ─────────────────────────────────────── */}
      <RiskHeatmap zones={filteredZones} />

      {/* ─── AI Event Timeline ────────────────────────────────── */}
      <section className="ops-timelines-section">
        <div className="ops-timelines-grid">
          <EventTimeline events={filteredTimeline} onMachineClick={handleMachineSelect} />
          <ActivityFeed activities={filteredActivity} onMachineClick={handleMachineSelect} />
        </div>
      </section>

      {/* ─── Mini Analytics ───────────────────────────────────── */}
      <section className="ops-analytics-section">
        <h3 className="ops-section-title">Operational Analytics</h3>
        <div className="ops-analytics-grid">
          <div className="ops-analytics-card">
            <h4>Top Failure Modes</h4>
            <div className="ops-analytics-list">
              {analytics.topFailures.map((f, i) => (
                <div key={i} className="ops-analytics-item">
                  <span className="ops-analytics-item-label">{f.mode}</span>
                  <span className="ops-analytics-item-value">{f.count}</span>
                </div>
              ))}
              {analytics.topFailures.length === 0 && <span className="ops-text-muted">No data</span>}
            </div>
          </div>
          <div className="ops-analytics-card">
            <h4>Key Metrics</h4>
            <div className="ops-analytics-list">
              <div className="ops-analytics-item">
                <span className="ops-analytics-item-label">Machines Needing Inspection</span>
                <span className="ops-analytics-item-value">{analytics.needsInspection}</span>
              </div>
              <div className="ops-analytics-item">
                <span className="ops-analytics-item-label">Upcoming Maintenance</span>
                <span className="ops-analytics-item-value">{analytics.upcomingMaintenance}</span>
              </div>
              <div className="ops-analytics-item">
                <span className="ops-analytics-item-label">Total Downtime (hrs)</span>
                <span className="ops-analytics-item-value">{analytics.totalDowntime}</span>
              </div>
              <div className="ops-analytics-item">
                <span className="ops-analytics-item-label">Avg Risk Score</span>
                <span className="ops-analytics-item-value">{analytics.avgRisk}%</span>
              </div>
            </div>
          </div>
          <div className="ops-analytics-card">
            <h4>Severity Distribution</h4>
            <div className="ops-analytics-bars">
              {analytics.severityDistribution.map((s, i) => (
                <div key={i} className="ops-analytics-bar-row">
                  <span className="ops-analytics-bar-label">{s.severity}</span>
                  <div className="ops-analytics-bar-track">
                    <div
                      className={`ops-analytics-bar-fill ops-bar--${s.severity.toLowerCase()}`}
                      style={{ width: `${Math.min((s.count / Math.max(...analytics.severityDistribution.map(x => x.count), 1)) * 100, 100)}%` }}
                    />
                  </div>
                  <span className="ops-analytics-bar-count">{s.count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ─── Machine Details Drawer ──────────────────────────────── */}
      {selectedMachineId && (
        <MachineDetailsDrawer
          machineId={selectedMachineId}
          onClose={handleCloseDrawer}
          onAskAI={handleAskAI}
          navigate={navigate}
        />
      )}
    </div>
  );
}
