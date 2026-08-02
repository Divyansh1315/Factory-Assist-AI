/**
 * Related Documents panel — shows other relevant sections/SOPs
 * Enables navigation without running a new search
 */
export default function RelatedDocuments({ relatedDocs, onDocClick }) {
  if (!relatedDocs || relatedDocs.length === 0) return null;

  return (
    <div className="related-documents">
      <div className="related-documents-header">
        <span className="related-documents-icon">📚</span>
        <span className="related-documents-title">Related Documents</span>
      </div>
      <div className="related-documents-list">
        {relatedDocs.map((doc, i) => (
          <button
            key={i}
            className="related-doc-item"
            onClick={() => onDocClick?.(doc)}
          >
            <span className="related-doc-icon">{doc.icon}</span>
            <div className="related-doc-info">
              <span className="related-doc-label">{doc.label}</span>
              <span className="related-doc-source">{doc.friendlyName}</span>
            </div>
            <span className="related-doc-type-badge">
              {doc.type === 'same_document' ? 'Same SOP' : doc.type === 'related_document' ? 'Related' : 'Other SOP'}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
