import { useState, useRef, useEffect, useCallback } from 'react';
import { useApi } from '../hooks/useApi';
import ChatMessage from '../components/chat/ChatMessage';
import ThinkingIndicator from '../components/chat/ThinkingIndicator';
import PromptChip from '../components/chat/PromptChip';
import AIAvatar from '../components/chat/AIAvatar';

const SUGGESTED_PROMPTS = [
  { text: 'What is the emergency stop procedure for CNC?', icon: '🚨' },
  { text: 'What maintenance was done on the Hydraulic Press?', icon: '🔧' },
  { text: 'How many machines are currently operational?', icon: '📊' },
  { text: 'Generate maintenance checklist for CNC Machine', icon: '✅' },
  { text: 'How to maintain the CNC machine?', icon: '📋' },
  { text: 'What are the common failures?', icon: '⚠️' },
];

function generateFollowUps(query) {
  const queryLower = query.toLowerCase();
  const followUps = [];

  if (queryLower.includes('emergency') || queryLower.includes('stop')) {
    followUps.push('What is the startup procedure?');
    followUps.push('Show safety precautions for this machine');
  } else if (queryLower.includes('maintenance') || queryLower.includes('done')) {
    followUps.push('What are the recurring failures?');
    followUps.push('Show the preventive maintenance schedule');
  } else if (queryLower.includes('how many') || queryLower.includes('operational')) {
    followUps.push('Which machines are stopped?');
    followUps.push('What is the average downtime?');
  } else if (queryLower.includes('failure') || queryLower.includes('common')) {
    followUps.push('Which machine has the most failures?');
    followUps.push('Show high severity incidents');
  } else if (queryLower.includes('how to') || queryLower.includes('maintain')) {
    followUps.push('What tools are required?');
    followUps.push('Show the troubleshooting guide');
  } else {
    followUps.push('Tell me more about this');
    followUps.push('What are the recommended actions?');
  }

  return followUps.slice(0, 2);
}

function displayTime(timestamp) {
  if (!timestamp) return '';
  return new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function restoreMessages(messages) {
  return messages.map((message, index) => {
    const previousUser = [...messages.slice(0, index)].reverse().find(item => item.role === 'user');
    return {
      ...message,
      timestamp: displayTime(message.timestamp),
      followUps: message.role === 'assistant' && previousUser
        ? generateFollowUps(previousUser.content)
        : undefined,
    };
  });
}

export default function ChatPage() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sessionId, setSessionId] = useState(null);
  const [histories, setHistories] = useState([]);
  const [validationError, setValidationError] = useState('');
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const submittingRef = useRef(false);
  const { loading, error, post } = useApi();
  const {
    loading: historyLoading,
    get: getHistory,
    delete: deleteHistory,
  } = useApi();

  const refreshHistories = useCallback(async () => {
    const response = await getHistory('/chat/history', { retries: 1 });
    if (response) setHistories(response.histories || []);
  }, [getHistory]);

  useEffect(() => {
    refreshHistories();
  }, [refreshHistories]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const submitQuery = useCallback(async (queryText) => {
    if (submittingRef.current) return;
    setValidationError('');

    const trimmed = queryText.trim();
    if (!trimmed) {
      setValidationError('Please enter a question');
      return;
    }
    if (trimmed.length > 500) {
      setValidationError('Question must not exceed 500 characters');
      return;
    }

    submittingRef.current = true;
    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setMessages(prev => [...prev, { role: 'user', content: trimmed, timestamp: now }]);
    setInput('');

    try {
      const response = await post('/chat', { query: trimmed, sessionId });

      if (response) {
        setSessionId(response.sessionId);
        setMessages(prev => [...prev, {
          role: 'assistant',
          content: response.answer,
          citations: response.citations,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          // Use server-provided enrichment (Phase 9) with client-side fallback
          followUps: response.followUps && response.followUps.length > 0
            ? response.followUps
            : generateFollowUps(trimmed),
          confidence: response.confidence || null,
          actions: response.actions || [],
        }]);

        if (response.history) {
          setHistories(prev => [
            response.history,
            ...prev.filter(item => item.sessionId !== response.history.sessionId),
          ]);
        }
        if (response.historySaved === false) {
          setValidationError('The answer was generated, but chat history could not be saved.');
        }
      } else {
        setMessages(prev => [...prev, {
          role: 'assistant',
          content: 'The AI service is temporarily unavailable. Please try again in a moment.',
          isError: true,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        }]);
        setInput(trimmed);
      }
    } finally {
      submittingRef.current = false;
      inputRef.current?.focus();
    }
  }, [post, sessionId]);

  const loadStoredHistory = async (selectedSessionId) => {
    if (!selectedSessionId) return;
    setValidationError('');
    const history = await getHistory(`/chat/history/${encodeURIComponent(selectedSessionId)}`, { retries: 1 });
    if (!history) {
      setValidationError('Unable to load this chat history.');
      return;
    }
    setSessionId(history.sessionId);
    setMessages(restoreMessages(history.messages || []));
    setInput('');
  };

  const handleNewChat = () => {
    setMessages([]);
    setSessionId(null);
    setInput('');
    setValidationError('');
  };

  const handleDeleteHistory = async () => {
    if (!sessionId || !window.confirm('Delete this stored conversation?')) return;
    const deleted = await deleteHistory(`/chat/history/${encodeURIComponent(sessionId)}`);
    if (!deleted) {
      setValidationError('Unable to delete this chat history.');
      return;
    }
    setHistories(prev => prev.filter(item => item.sessionId !== sessionId));
    handleNewChat();
  };

  return (
    <div className="page chat-page-v2">
      <div className="chat-header">
        <div className="chat-header-left">
          <AIAvatar size={28} />
          <div className="chat-header-info">
            <h2>FactoryAssist AI Copilot</h2>

          </div>
        </div>
        <div className="chat-header-actions">
          <select
            className="chat-history-select"
            value={sessionId || ''}
            onChange={event => loadStoredHistory(event.target.value)}
            disabled={historyLoading || loading}
            aria-label="Stored chat history"
          >
            <option value="">Chat history</option>
            {histories.map(history => (
              <option key={history.sessionId} value={history.sessionId}>
                {history.title}
              </option>
            ))}
          </select>
          {sessionId && (
            <button className="btn-header btn-delete-history" onClick={handleDeleteHistory} disabled={historyLoading || loading}>
              Delete
            </button>
          )}
          {messages.length > 0 && (
            <button className="btn-header" onClick={handleNewChat} title="New conversation">
              New Chat
            </button>
          )}
        </div>
      </div>

      <div className="chat-container-v2">
        <div className="chat-messages-v2">
          {messages.length === 0 && (
            <div className="chat-empty-state">
              <div className="empty-hero">
                <h3>AI Maintenance Copilot</h3>
                <p>I can help you with maintenance procedures, machine status, failure analysis, and operational insights.</p>
              </div>
              <div className="empty-prompts">
                <span className="prompts-label">Try asking:</span>
                <div className="prompts-grid">
                  {SUGGESTED_PROMPTS.map((prompt, index) => (
                    <PromptChip
                      key={index}
                      text={prompt.text}
                      icon={prompt.icon}
                      onClick={submitQuery}
                    />
                  ))}
                </div>
              </div>
              <div className="empty-footer">
                <span>Powered by Amazon Bedrock • RAG-enhanced • Real-time factory data</span>
              </div>
            </div>
          )}

          {messages.map((message, index) => (
            <ChatMessage
              key={`${message.role}-${index}`}
              message={message}
              onFollowUp={submitQuery}
            />
          ))}

          {loading && <ThinkingIndicator />}
          <div ref={messagesEndRef} />
        </div>

        <div className="chat-input-area">
          {(validationError || error) && (
            <p className="chat-validation-error">{validationError || error}</p>
          )}
          <form className="chat-input-form-v2" onSubmit={event => { event.preventDefault(); submitQuery(input); }}>
            <input
              ref={inputRef}
              type="text"
              className="chat-input-v2"
              value={input}
              onChange={event => { setInput(event.target.value); setValidationError(''); }}
              placeholder="Ask about maintenance, machines, SOPs, or factory operations..."
              maxLength={500}
              disabled={loading}
              autoComplete="off"
            />
            <button
              type="submit"
              className="chat-send-btn"
              disabled={loading || !input.trim()}
              title="Send (Enter)"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 2L11 13M22 2L15 22L11 13M22 2L2 9L11 13" />
              </svg>
            </button>
          </form>
          <div className="chat-input-footer">
            <span className="input-hint">Press Enter to send</span>
            <span className="char-count-v2">{input.length}/500</span>
          </div>
        </div>
      </div>
    </div>
  );
}
