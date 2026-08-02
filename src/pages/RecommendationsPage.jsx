import { useState, useEffect } from 'react';
import { useApi } from '../hooks/useApi';
import ReactMarkdown from 'react-markdown';

const LOADING_STAGES = [
  { key: 'history', label: 'Loading maintenance history...', icon: '📂' },
  { key: 'health', label: 'Calculating health scores...', icon: '💓' },
  { key: 'risk', label: 'Analyzing failure patterns...', icon: '🔍' },
  { key: 'rul', label: 'Predicting remaining useful life...', icon: '⏳' },
  { key: 'ai', label: 'Generating AI recommendations...', icon: '🧠' },
];

function delay(ms) { return new Promise(r => setTimeout(r, ms)); }

export default function RecommendationsPage() {
  const [data, setData] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [loadingStage, setLoadingStage] = useState('');
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState('risk');
  const { loading, error, get } = useApi();

  async function loadData() {
    setLoadingStage('history');
    await delay(250);
    setLoadingStage('health');
    await delay(250);
    setLoadingStage('risk');
    await delay(200);
    setLoadingStage('rul');

    const result = await get('/recommendations/enhanced');

    setLoadingStage('ai');
    await delay(150);
    setLoadingStage('');

    if (result) setData(result);
  }

  useEffect(() => { loadData(); }, []);

  if (loading && loadingStage) {
    return (
      <div className="page pm-page">
        <div className="pm-hero"><h2>🧠 AI Predictive Maintenance Center</h2><p>AI-powered predictive maintenance and decision support.</p></div>
        <div className="pm-loading">
          {LOADING_STAGES.map((stage, i) => (
            <div key={stage.key} className={`pm-loading-stage ${loadingStage === stage.key ? 'active' : LOADING_STAGES.findIndex(s => s.key === loadingStage) > i ? 'done' : ''}`}>
              <span>{stage.icon}</span><span>{stage.label}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!data) return <div className="page pm-page"><p className="pm-error">{error || 'Failed to load data'}</p></div>;

  const { summary, machines } = data;

  // Filter
  const filtered = machines.filter(m => {
    if (filter === 'critical') return m.isHighRisk;
    if (filter === 'high') return !m.isHighRisk && m.riskScore > 60;
    if (filter === 'medium') return m.riskScore > 40 && m.riskScore <= 60;
    if (filter === 'healthy') return m.riskScore <= 40 && !m.insufficientData;
    return true;
  });

  // Sort
  const sorted = [...filtered].sort((a, b) => {
    if (sort === 'risk') return b.riskScore - a.riskScore;
    if (sort === 'health') return a.healthScore - b.healthScore;
    if (sort === 'rul') return (a.rul?.daysRemaining ?? 999) - (b.rul?.daysRemaining ?? 999);
    if (sort === 'name') return (a.machineName || '').localeCompare(b.machineName || '');
    return 0;
  });

  return (
    <div className="page pm-page">
      {/* Hero */}
      <div className="pm-hero">
        <h2>🧠 AI Predictive Maintenance Center</h2>
        <p>Enterprise decision support powered by maintenance history, failure patterns, MTBF analysis, and predictive intelligence.</p>
      </div>

      {/* Executive Summary */}
      <div className="pm-exec-summary">
        <div className="pm-exec-header">
          <span className="pm-exec-icon">📋</span>
          <h3>Executive AI Summary</h3>
        </div>
        <div className="pm-exec-body">
          <div className="pm-exec-narrative"><ReactMarkdown>{summary.narrative}</ReactMarkdown></div>
          <div className="pm-exec-kpis">
            <ExecKPI value={summary.totalAnalyzed} label="Machines Analyzed" icon="🏭" />
            <ExecKPI value={summary.highRisk} label="High Risk" icon="🚨" color="red" />
            <ExecKPI value={summary.mediumRisk} label="Needs Attention" icon="⚠️" color="orange" />
            <ExecKPI value={summary.healthy} label="Healthy" icon="✅" color="green" />
            <ExecKPI value={`${summary.estimatedDowntimeReduction}%`} label="Downtime Reduction" icon="📉" color="blue" />
            <ExecKPI value={`₹${(summary.estimatedSavings / 1000).toFixed(0)}K`} label="Cost Avoidance" icon="💰" color="green" />
          </div>
        </div>
      </div>

      {/* Filter + Sort Bar */}
      <div className="pm-toolbar">
        <div className="pm-filter-bar">
          {[['all','All'],['critical','🚨 Critical'],['high','⚠️ High'],['medium','🟡 Medium'],['healthy','✅ Healthy']].map(([key, label]) => (
            <button key={key} className={`pm-filter-btn ${filter === key ? 'active' : ''}`} onClick={() => setFilter(key)}>{label}</button>
          ))}
        </div>
        <div className="pm-sort-bar">
          <span className="pm-sort-label">Sort:</span>
          <select className="pm-sort-select" value={sort} onChange={e => setSort(e.target.value)} aria-label="Sort machines">
            <option value="risk">Highest Risk</option>
            <option value="health">Lowest Health</option>
            <option value="rul">Maintenance Due</option>
            <option value="name">Machine Name</option>
          </select>
        </div>
        <span className="pm-filter-count">{sorted.length} machines</span>
      </div>

      {/* Machine Cards */}
      <div className="pm-cards">
        {sorted.map(item => (
          <MachineCard key={item.machineId} item={item} expanded={expandedId === item.machineId}
            onToggle={() => setExpandedId(expandedId === item.machineId ? null : item.machineId)} />
        ))}
      </div>
    </div>
  );
}

// ─── Machine Card ────────────────────────────────────────────────────────

function MachineCard({ item, expanded, onToggle }) {
  return (
    <div className={`pm-card pm-card-${item.priorityColor} ${expanded ? 'pm-card-expanded' : ''}`} onClick={onToggle}>
      {/* Header */}
      <div className="pm-card-header">
        <div className="pm-card-machine">
          <span className="pm-card-id">{item.machineId}</span>
          <div className="pm-card-info">
            <h4>{item.machineName}</h4>
            <span className="pm-card-meta">{item.machineType} • {item.location} • {item.status}</span>
          </div>
        </div>
        <div className="pm-card-badges">
          <span className={`pm-priority-badge pm-priority-${item.priorityColor}`}>{item.priority}</span>
          <div className="pm-card-score">
            <div className="pm-score-ring" data-risk={item.priorityColor}><span className="pm-score-value">{item.riskScore}</span></div>
            <span className="pm-score-label">Risk</span>
          </div>
        </div>
      </div>

      {/* Health + RUL Row */}
      <div className="pm-card-metrics">
        <div className="pm-health-bar">
          <span className="pm-metric-label">Health</span>
          <div className="pm-health-track"><div className="pm-health-fill" style={{ width: `${item.healthScore}%` }} data-health={item.healthScore > 70 ? 'good' : item.healthScore > 40 ? 'medium' : 'poor'} /></div>
          <span className="pm-health-text">{item.healthScore}%</span>
        </div>
        {item.rul && (
          <div className="pm-rul-badge">
            <span className="pm-rul-icon">⏳</span>
            <span className="pm-rul-days">{item.rul.daysRemaining}d</span>
            <span className="pm-rul-label">RUL</span>
          </div>
        )}
        {item.confidence && (
          <div className="pm-confidence-badge">
            <span className="pm-conf-value">{item.confidence.score}%</span>
            <span className="pm-conf-label">Confidence</span>
          </div>
        )}
      </div>

      {/* Expanded Details */}
      {expanded && (
        <div className="pm-card-details">
          {/* AI Assessment */}
          <div className="pm-assessment">
            <h5>🤖 AI Assessment</h5>
            <p>{item.aiAssessment}</p>
          </div>

          {/* Decision Factors */}
          {item.decisionFactors && item.decisionFactors.length > 0 && (
            <div className="pm-factors">
              <h5>🔍 Why this recommendation?</h5>
              <div className="pm-factors-list">
                {item.decisionFactors.map((f, i) => (
                  <div key={i} className={`pm-factor-item pm-factor-${f.severity}`}>
                    <span className="pm-factor-icon">{f.icon}</span>
                    <span className="pm-factor-text">{f.label}</span>
                    <span className={`pm-factor-badge pm-sev-${f.severity}`}>{f.severity}</span>
                    <span className="pm-factor-pct">{f.contribution}%</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* RUL Prediction */}
          {item.rul && (
            <div className="pm-rul-section">
              <h5>⏳ Remaining Useful Life Prediction</h5>
              <div className="pm-rul-grid">
                <RULMetric label="Days Remaining" value={`${item.rul.daysRemaining} days`} />
                <RULMetric label="Confidence" value={`${item.rul.confidence}%`} />
                <RULMetric label="Predicted Failure" value={item.rul.predictedFailure} />
                <RULMetric label="Probability" value={item.rul.probability} />
                <RULMetric label="Est. Downtime" value={`${item.rul.estimatedDowntimeHours}h`} />
                <RULMetric label="Repair Cost" value={`₹${(item.rul.estimatedRepairCost/1000).toFixed(0)}K`} />
                <RULMetric label="Cost if Ignored" value={`₹${(item.rul.costIfIgnored/1000).toFixed(0)}K`} highlight />
                <RULMetric label="Potential Savings" value={`₹${((item.rul.costIfIgnored - item.rul.estimatedRepairCost)/1000).toFixed(0)}K`} color="green" />
              </div>
            </div>
          )}

          {/* Business Impact */}
          {item.businessImpact && (
            <div className="pm-impact">
              <h5>📊 Business Impact</h5>
              <div className="pm-impact-grid">
                <ImpactMetric label="Production Loss Risk" value={`₹${(item.businessImpact.productionLossRisk/1000).toFixed(0)}K`} />
                <ImpactMetric label="Savings if Acted Now" value={`₹${(item.businessImpact.savingsIfActedNow/1000).toFixed(0)}K`} color="green" />
                <ImpactMetric label="OEE Impact" value={`-${item.businessImpact.oeeImpact}%`} />
                <ImpactMetric label="Potential Downtime" value={`${item.businessImpact.potentialDowntimeHours}h`} />
              </div>
            </div>
          )}

          {/* Comparison */}
          {item.comparison && (
            <div className="pm-comparison">
              <h5>📈 Plant Comparison</h5>
              <div className="pm-comparison-bars">
                <CompBar label="This Machine" value={item.comparison.machineHealth} />
                <CompBar label="Plant Average" value={item.comparison.plantAverage} />
                <CompBar label="Same Type Avg" value={item.comparison.sameTypeAverage} />
              </div>
            </div>
          )}

          {/* Recommended Actions */}
          {item.actions && (
            <div className="pm-actions-section">
              <h5>✅ Recommended Actions</h5>
              <div className="pm-actions-list">
                {item.actions.map((a, i) => (
                  <div key={i} className="pm-action-item">
                    <span className="pm-action-icon">{a.icon}</span>
                    <span className="pm-action-text">{a.text}</span>
                    <span className={`pm-action-priority pm-ap-${a.priority.toLowerCase()}`}>{a.priority}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Confidence Explanation */}
          {item.confidence && (
            <div className="pm-confidence-section">
              <h5>🎯 AI Confidence: {item.confidence.score}% ({item.confidence.level})</h5>
              <div className="pm-confidence-factors">
                {item.confidence.factors.map((f, i) => (
                  <span key={i} className="pm-conf-factor">✓ {f}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Sub-components ──────────────────────────────────────────────────────

function ExecKPI({ value, label, icon, color }) {
  return (
    <div className={`pm-exec-kpi ${color ? `pm-exec-kpi-${color}` : ''}`}>
      <span className="pm-exec-kpi-icon">{icon}</span>
      <span className="pm-exec-kpi-value">{value}</span>
      <span className="pm-exec-kpi-label">{label}</span>
    </div>
  );
}

function RULMetric({ label, value, highlight, color }) {
  return (
    <div className={`pm-rul-metric ${highlight ? 'pm-rul-metric-highlight' : ''} ${color ? `pm-rul-metric-${color}` : ''}`}>
      <span className="pm-rul-metric-value">{value}</span>
      <span className="pm-rul-metric-label">{label}</span>
    </div>
  );
}

function ImpactMetric({ label, value, color }) {
  return (
    <div className={`pm-impact-metric ${color ? `pm-impact-${color}` : ''}`}>
      <span className="pm-impact-value">{value}</span>
      <span className="pm-impact-label">{label}</span>
    </div>
  );
}

function CompBar({ label, value }) {
  return (
    <div className="pm-comp-bar">
      <span className="pm-comp-label">{label}</span>
      <div className="pm-comp-track"><div className="pm-comp-fill" style={{ width: `${value}%` }} data-health={value > 70 ? 'good' : value > 40 ? 'medium' : 'poor'} /></div>
      <span className="pm-comp-value">{value}%</span>
    </div>
  );
}
