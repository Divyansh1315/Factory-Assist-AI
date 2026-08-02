import AIAvatar from './AIAvatar';

/**
 * Animated thinking/loading indicator for AI responses
 */
export default function ThinkingIndicator() {
  return (
    <div className="chat-msg chat-msg-ai">
      <div className="chat-msg-avatar">
        <AIAvatar size={32} />
      </div>
      <div className="chat-msg-body">
        <div className="chat-msg-header">
          <span className="chat-msg-sender">FactoryAssist AI</span>
        </div>
        <div className="thinking-indicator">
          <div className="thinking-dots">
            <span className="dot"></span>
            <span className="dot"></span>
            <span className="dot"></span>
          </div>
          <span className="thinking-text">Searching knowledge base...</span>
        </div>
      </div>
    </div>
  );
}
