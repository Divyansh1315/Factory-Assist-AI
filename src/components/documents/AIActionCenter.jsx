/**
 * AI Action Center — contextual action cards grid
 * Displays available AI actions based on document type and content.
 * Actions call the /api/documents/generate endpoint.
 */
export default function AIActionCenter({ result, onAction, activeAction, loading }) {
  if (!result) return null;

  const actions = getContextualActions(result);

  return (
    <div className="ai-action-center">
      <div className="ai-action-center-header">
        <span className="ai-action-center-icon">⚡</span>
        <h4 className="ai-action-center-title">AI Action Center</h4>
        <span className="ai-action-center-subtitle">Transform this section into practical outputs</span>
      </div>
      <div className="ai-action-center-grid">
        {actions.map((action) => (
          <button
            key={action.id}
            className={`ai-action-card ${activeAction === action.id ? 'ai-action-card--active' : ''} ${loading === action.id ? 'ai-action-card--loading' : ''}`}
            onClick={() => onAction(action)}
            disabled={loading && loading !== action.id}
            aria-label={action.description}
          >
            <span className="ai-action-card-icon">{action.icon}</span>
            <span className="ai-action-card-label">{action.label}</span>
            <span className="ai-action-card-desc">{action.shortDesc}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function getContextualActions(result) {
  const heading = (result.heading || '').toLowerCase();
  const content = (result.content || '').toLowerCase();
  const actions = [];

  // Always available
  actions.push({ id: 'training', label: 'Training Notes', icon: '📚', shortDesc: 'Generate learning material', description: 'Convert into structured training notes', apiAction: 'training' });
  actions.push({ id: 'quiz', label: 'Knowledge Quiz', icon: '❓', shortDesc: 'Test understanding', description: 'Generate quiz questions with answers', apiAction: 'quiz' });
  actions.push({ id: 'toolbox_talk', label: 'Toolbox Talk', icon: '🗣', shortDesc: '5-min safety briefing', description: 'Generate shift-start safety briefing', apiAction: 'toolbox_talk' });
  actions.push({ id: 'risk_assessment', label: 'Risk Assessment', icon: '⚠️', shortDesc: 'Identify hazards', description: 'Generate risk assessment matrix', apiAction: 'risk_assessment' });

  // Procedural content
  if (heading.includes('procedure') || heading.includes('step') || heading.includes('maintenance') || heading.includes('inspection') || /\d+[\.\)]/.test(content)) {
    actions.push({ id: 'workflow', label: 'Workflow', icon: '🔄', shortDesc: 'Visual step flow', description: 'Generate interactive workflow', apiAction: 'workflow' });
    actions.push({ id: 'maintenance_plan', label: 'Maintenance Plan', icon: '📅', shortDesc: 'Schedule & tasks', description: 'Generate maintenance plan with tasks and schedule', apiAction: 'maintenance_plan' });
  } else {
    actions.push({ id: 'maintenance_plan', label: 'Maintenance Plan', icon: '📅', shortDesc: 'Schedule & tasks', description: 'Generate maintenance plan', apiAction: 'maintenance_plan' });
    actions.push({ id: 'workflow', label: 'Workflow', icon: '🔄', shortDesc: 'Visual step flow', description: 'Generate workflow steps', apiAction: 'workflow' });
  }

  return actions;
}
