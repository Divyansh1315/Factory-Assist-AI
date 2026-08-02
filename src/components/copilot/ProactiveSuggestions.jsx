import { useAIContext } from '../../context/AIContextEngine';

/**
 * Proactive AI Suggestions — non-intrusive cards
 * Shows context-aware recommendations without user asking.
 * Appears when relevant cross-module actions are available.
 */
export default function ProactiveSuggestions({ onAction }) {
  const { getSuggestedActions, currentMachine, currentPage } = useAIContext();
  const suggestions = getSuggestedActions();

  if (suggestions.length === 0) return null;

  return (
    <div className="proactive-suggestions" role="complementary" aria-label="AI suggestions">
      <div className="proactive-suggestions-header">
        <span className="proactive-icon">💡</span>
        <span className="proactive-label">AI Suggests</span>
      </div>
      <div className="proactive-suggestions-list">
        {suggestions.map(suggestion => (
          <button
            key={suggestion.id}
            className="proactive-suggestion-item"
            onClick={() => onAction?.(suggestion)}
          >
            <span className="proactive-item-icon">{suggestion.icon}</span>
            <span className="proactive-item-text">{suggestion.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
