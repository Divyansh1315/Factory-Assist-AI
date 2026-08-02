/**
 * Related Search Suggestions — clickable topic chips
 * Generated from search results, clicking executes a new search
 */
export default function RelatedSuggestions({ suggestions, onSuggestionClick }) {
  if (!suggestions || suggestions.length === 0) return null;

  return (
    <div className="related-suggestions">
      <span className="related-suggestions-label">Related searches:</span>
      <div className="related-suggestions-list">
        {suggestions.map((suggestion, i) => (
          <button
            key={i}
            className="related-suggestion-chip"
            onClick={() => onSuggestionClick(suggestion.text)}
          >
            <span className="suggestion-chip-icon">{suggestion.icon}</span>
            <span className="suggestion-chip-text">{suggestion.text}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
