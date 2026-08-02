/**
 * Suggested Follow-up Questions for the document page
 * Contextual questions generated from the current selection
 */
export default function DocFollowUps({ followUps, onFollowUpClick }) {
  if (!followUps || followUps.length === 0) return null;

  return (
    <div className="doc-followups">
      <div className="doc-followups-header">
        <span className="doc-followups-icon">💡</span>
        <span className="doc-followups-title">Explore further</span>
      </div>
      <div className="doc-followups-list">
        {followUps.map((item, i) => (
          <button
            key={i}
            className="doc-followup-chip"
            onClick={() => onFollowUpClick?.(item.text)}
          >
            <span className="doc-followup-icon">{item.icon}</span>
            <span className="doc-followup-text">{item.text}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
