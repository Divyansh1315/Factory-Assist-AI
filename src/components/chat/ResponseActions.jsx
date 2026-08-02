import { useState } from 'react';

/**
 * Action toolbar for AI responses (copy, feedback)
 */
export default function ResponseActions({ content, onRegenerate }) {
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
      const textArea = document.createElement('textarea');
      textArea.value = content;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="response-actions">
      <button
        className={`action-btn ${copied ? 'action-success' : ''}`}
        onClick={handleCopy}
        title="Copy response"
      >
        {copied ? '✓ Copied' : '📋 Copy'}
      </button>
      <button
        className={`action-btn ${feedback === 'up' ? 'action-active' : ''}`}
        onClick={() => setFeedback('up')}
        title="Helpful"
      >
        👍
      </button>
      <button
        className={`action-btn ${feedback === 'down' ? 'action-active' : ''}`}
        onClick={() => setFeedback('down')}
        title="Not helpful"
      >
        👎
      </button>
    </div>
  );
}
