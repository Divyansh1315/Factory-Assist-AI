/**
 * Quick AI Actions — contextual action buttons for the selected document
 * Integrates with the AI chat assistant where possible
 */
export default function QuickAIActions({ result, onAction }) {
  if (!result) return null;

  const heading = result.heading || '';
  const fileName = result.fileName || '';

  // Generate contextual actions based on the section type
  const actions = getContextualActions(heading, fileName);

  return (
    <div className="quick-ai-actions">
      <div className="quick-ai-actions-header">
        <span className="quick-ai-actions-icon">⚡</span>
        <span className="quick-ai-actions-title">Quick Actions</span>
      </div>
      <div className="quick-ai-actions-grid">
        {actions.map((action, i) => (
          <button
            key={i}
            className="quick-ai-action-btn"
            onClick={() => onAction?.(action)}
            title={action.description}
          >
            <span className="quick-ai-action-icon">{action.icon}</span>
            <span className="quick-ai-action-label">{action.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function getContextualActions(heading, fileName) {
  const actions = [
    { id: 'explain', label: 'Explain this Section', icon: '💡', type: 'ai', description: 'Get an AI explanation of this content' },
    { id: 'summarize', label: 'Summarize', icon: '📝', type: 'ai', description: 'Generate a brief summary' },
  ];

  const lower = heading.toLowerCase();

  // Add context-specific actions
  if (lower.includes('procedure') || lower.includes('step') || lower.includes('maintenance') || lower.includes('inspection')) {
    actions.push({ id: 'checklist', label: 'Convert to Checklist', icon: '✅', type: 'ai', description: 'Convert steps into a printable checklist' });
  }

  if (lower.includes('safety') || lower.includes('emergency') || lower.includes('precaution')) {
    actions.push({ id: 'training', label: 'Generate Training Notes', icon: '📚', type: 'ai', description: 'Create training material from this section' });
  }

  if (lower.includes('troubleshoot') || lower.includes('diagnostic')) {
    actions.push({ id: 'flowchart', label: 'Create Decision Tree', icon: '🌳', type: 'ai', description: 'Generate a troubleshooting flowchart' });
  }

  // Always available actions
  actions.push({ id: 'ask', label: 'Ask AI about this', icon: '🤖', type: 'chat', description: 'Send this section to the AI assistant' });
  actions.push({ id: 'copy', label: 'Copy Section', icon: '📋', type: 'clipboard', description: 'Copy content to clipboard' });

  return actions.slice(0, 6);
}
