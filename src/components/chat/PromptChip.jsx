/**
 * Clickable suggested prompt chip
 * Used in empty state and as follow-up suggestions
 */
export default function PromptChip({ text, icon = '→', onClick }) {
  return (
    <button className="prompt-chip" onClick={() => onClick(text)}>
      <span className="prompt-chip-icon">{icon}</span>
      <span className="prompt-chip-text">{text}</span>
    </button>
  );
}
