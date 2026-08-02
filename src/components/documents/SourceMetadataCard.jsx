/**
 * Source Metadata Card — professional citation/metadata display
 * Shows: document, revision, type, section, dates, confidence
 */
export default function SourceMetadataCard({ result }) {
  if (!result) return null;

  const meta = result.documentMeta || {};
  const badge = result.confidenceBadge;

  return (
    <div className="source-metadata-card">
      <div className="source-metadata-header">
        <span className="source-metadata-icon">📎</span>
        <span className="source-metadata-title">Source Metadata</span>
      </div>
      <div className="source-metadata-grid">
        <MetaRow label="Document" value={meta.machine ? `${meta.machine} Maintenance SOP` : 'SOP Document'} />
        <MetaRow label="SOP Number" value={meta.sopNumber} />
        <MetaRow label="Document Type" value={meta.type} />
        <MetaRow label="Section" value={result.heading} />
        <MetaRow label="Revision" value={meta.revision} />
        <MetaRow label="Last Updated" value={meta.lastUpdated !== 'N/A' ? meta.lastUpdated : '—'} />
        <MetaRow label="Department" value={meta.department} />
        {badge && (
          <div className="source-metadata-row">
            <span className="source-metadata-key">Relevance</span>
            <span className={`source-metadata-badge badge-${badge.level}`}>
              {badge.icon} {badge.label}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

function MetaRow({ label, value }) {
  if (!value || value === 'N/A') return null;
  return (
    <div className="source-metadata-row">
      <span className="source-metadata-key">{label}</span>
      <span className="source-metadata-value">{value}</span>
    </div>
  );
}
