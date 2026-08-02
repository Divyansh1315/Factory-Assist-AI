import ReactMarkdown from 'react-markdown';

/**
 * AI Summary Card — displays above search results
 * Shows: conversational summary, document breakdown, best match explanation
 */
export default function AISummaryCard({ summary }) {
  if (!summary) return null;

  const { text, resultCount, documentCount, documents, topics, bestMatch } = summary;

  return (
    <div className="ai-summary-card">
      <div className="ai-summary-header">
        <span className="ai-summary-icon">🤖</span>
        <span className="ai-summary-label">AI Summary</span>
      </div>

      <div className="ai-summary-body">
        <div className="ai-summary-text">
          <ReactMarkdown>{text}</ReactMarkdown>
        </div>

        {/* Document breakdown */}
        {documents && documents.length > 0 && (
          <div className="ai-summary-docs">
            <span className="ai-summary-docs-label">Found in:</span>
            {documents.map((doc, i) => (
              <div key={i} className="ai-summary-doc-item">
                <span className="ai-summary-doc-icon">📄</span>
                <span className="ai-summary-doc-name">{doc.name}</span>
                <span className="ai-summary-doc-count">{doc.sectionCount} section{doc.sectionCount > 1 ? 's' : ''}</span>
              </div>
            ))}
          </div>
        )}

        {/* Topics covered */}
        {topics && topics.length > 0 && (
          <div className="ai-summary-topics">
            <span className="ai-summary-topics-label">Topics covered:</span>
            <div className="ai-summary-topic-tags">
              {topics.slice(0, 5).map((topic, i) => (
                <span key={i} className="ai-summary-topic-tag">{topic}</span>
              ))}
            </div>
          </div>
        )}

        {/* Best match */}
        {bestMatch && (
          <div className="ai-summary-best-match">
            <span className="ai-summary-best-icon">🎯</span>
            <div className="ai-summary-best-content">
              <span className="ai-summary-best-label">Best match:</span>
              <span className="ai-summary-best-section">{bestMatch.section}</span>
              <span className="ai-summary-best-reason">{bestMatch.reason}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
