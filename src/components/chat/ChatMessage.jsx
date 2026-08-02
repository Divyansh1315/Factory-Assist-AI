import ReactMarkdown from 'react-markdown';
import AIAvatar from './AIAvatar';
import UserAvatar from './UserAvatar';
import SourceCard from './SourceCard';
import ResponseActions from './ResponseActions';
import PromptChip from './PromptChip';

import ActionButtons from './ActionButtons';

/**
 * Single chat message bubble — handles both user and assistant messages
 * Renders markdown for AI responses, shows citations, confidence, actions, and follow-ups
 */
export default function ChatMessage({ message, onFollowUp, onAction }) {
  const { role, content, citations, isError, timestamp, followUps, confidence, actions } = message;
  const isUser = role === 'user';

  return (
    <div className={`chat-msg ${isUser ? 'chat-msg-user' : 'chat-msg-ai'}`}>
      <div className="chat-msg-avatar">
        {isUser ? <UserAvatar size={32} /> : <AIAvatar size={32} />}
      </div>
      <div className="chat-msg-body">
        <div className="chat-msg-header">
          <span className="chat-msg-sender">{isUser ? 'You' : 'FactoryAssist AI'}</span>
          {timestamp && <span className="chat-msg-time">{timestamp}</span>}
        </div>

        <div className={`chat-msg-content ${isUser ? 'chat-msg-content-user' : 'chat-msg-content-ai'} ${isError ? 'chat-msg-error' : ''}`}>
          {isUser ? (
            <p>{content}</p>
          ) : (
            <ReactMarkdown>{content}</ReactMarkdown>
          )}
        </div>



        {/* Citations */}
        {citations && citations.length > 0 && (
          <div className="chat-msg-sources">
            <span className="sources-label">
              📚 {citations.length} source{citations.length > 1 ? 's' : ''} referenced
            </span>
            <div className="sources-list">
              {citations.map((cit, i) => (
                <SourceCard key={i} citation={cit} />
              ))}
            </div>
          </div>
        )}

        {/* Interactive Actions */}
        {!isUser && !isError && actions && actions.length > 0 && (
          <ActionButtons actions={actions} onAction={onAction} />
        )}

        {/* Response Actions (AI only) */}
        {!isUser && !isError && (
          <ResponseActions content={content} />
        )}

        {/* Follow-up suggestions */}
        {followUps && followUps.length > 0 && (
          <div className="chat-msg-followups">
            <span className="followups-label">Would you also like to know:</span>
            <div className="followups-chips">
              {followUps.map((item, i) => (
                <PromptChip
                  key={i}
                  text={typeof item === 'string' ? item : item.text}
                  icon="💡"
                  onClick={onFollowUp}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
