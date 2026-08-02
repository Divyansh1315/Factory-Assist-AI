/**
 * Section Actions toolbar — AI-powered actions for the current section
 * Explain, Summarize, Checklist, Training Notes, Ask AI, Copy, Print
 */
export default function SectionActions({ result, onAction, activePanels }) {
  if (!result) return null;

  const actions = [
    { id: 'summarize', label: 'Summarize', icon: '📝', description: 'Generate key points summary' },
    { id: 'checklist', label: 'Checklist', icon: '✅', description: 'Convert to actionable checklist' },
    { id: 'insights', label: 'Insights', icon: '💡', description: 'Show AI insights' },
    { id: 'ask', label: 'Ask AI', icon: '🤖', description: 'Ask AI about this section' },
    { id: 'copy', label: 'Copy', icon: '📋', description: 'Copy to clipboard' },
  ];

  return (
    <div className="section-actions">
      <div className="section-actions-bar">
        {actions.map(action => (
          <button
            key={action.id}
            className={`section-action-btn ${activePanels?.[action.id] ? 'section-action-btn--active' : ''}`}
            onClick={() => onAction(action)}
            title={action.description}
            aria-label={action.description}
          >
            <span className="section-action-icon">{action.icon}</span>
            <span className="section-action-label">{action.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
