import { useEffect, useState } from 'react';
import { useApi } from '../hooks/useApi';

const REPORT_TEMPLATES = [
  { id: 'weekly', icon: '📈', label: 'Weekly Summary', desc: '7-day maintenance overview', days: 7 },
  { id: 'monthly', icon: '📅', label: 'Monthly Report', desc: '30-day cost and resolution review', days: 30 },
  { id: 'downtime', icon: '⚠️', label: 'Downtime Analysis', desc: 'Machine downtime patterns', days: 90 },
  { id: 'health', icon: '🔧', label: 'Machine Health', desc: 'Status, criticality, and failure risks', days: 60 },
  { id: 'preventive', icon: '🛠', label: 'PM Summary', desc: 'Preventive maintenance activity', days: 30 },
  { id: 'performance', icon: '📊', label: 'Performance', desc: 'MTTR, MTBF, cost, and resolution', days: 90 }
];

function getDateRange(days, latestAvailableDate) {
  const end = latestAvailableDate ? new Date(`${latestAvailableDate}T00:00:00`) : new Date();
  const start = new Date(end);
  start.setDate(end.getDate() - (days - 1));
  return {
    startDate: start.toISOString().split('T')[0],
    endDate: end.toISOString().split('T')[0]
  };
}

function downloadFile(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export default function ReportsPage() {
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [options, setOptions] = useState(null);
  const [optionsUnavailable, setOptionsUnavailable] = useState(false);
  const [report, setReport] = useState(null);
  const [validationError, setValidationError] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState('');
  const { loading, error, post, clearError } = useApi();
  const { get: getReportOptions } = useApi();

  useEffect(() => {
    let active = true;
    setOptionsUnavailable(false);

    getReportOptions('/reports/options').then(data => {
      if (!active) return;

      if (data) {
        setOptions(data);
        return;
      }

      // Report options only improve date presets. Keep report generation usable
      // when an older or restarting backend temporarily lacks this endpoint.
      setOptionsUnavailable(true);
    });

    return () => { active = false; };
  }, [getReportOptions]);

  const handleTemplateSelect = template => {
    setSelectedTemplate(template);
    const range = getDateRange(template.days, options?.maxDate);
    setStartDate(range.startDate);
    setEndDate(range.endDate);
    setReport(null);
    setValidationError('');
    setDownloadError('');
    clearError();
  };

  const handleGenerate = async () => {
    setValidationError('');
    setDownloadError('');
    clearError();

    if (!selectedTemplate) {
      setValidationError('Please select a report template.');
      return;
    }
    if (!startDate || !endDate) {
      setValidationError('Please select both start and end dates.');
      return;
    }
    if (new Date(startDate) > new Date(endDate)) {
      setValidationError('Start date must be before or equal to end date.');
      return;
    }

    setReport(null);
    const response = await post('/reports/generate', {
      reportType: selectedTemplate.id,
      startDate,
      endDate
    });
    if (response) setReport(response);
  };

  const handleDownloadPDF = async () => {
    if (!report || downloading) return;
    setDownloading(true);
    setDownloadError('');

    try {
      const token = localStorage.getItem('fa_token');
      const response = await fetch(`/api/reports/${report.id}/pdf`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });

      if (response.status === 401) {
        localStorage.removeItem('fa_token');
        window.location.href = '/login';
        return;
      }
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error || `PDF export failed with status ${response.status}`);
      }

      downloadFile(
        await response.blob(),
        `${report.type}-maintenance-report-${report.startDate}-to-${report.endDate}.pdf`
      );
    } catch (downloadFailure) {
      setDownloadError(downloadFailure.message || 'Unable to export the PDF.');
    } finally {
      setDownloading(false);
    }
  };

  const resetReport = () => {
    setReport(null);
    setDownloadError('');
    clearError();
  };

  return (
    <div className="rpt-page">
      <div className="rpt-hero">
        <div className="rpt-hero-content">
          <h2>📊 Maintenance Report Generator</h2>
          <p>Build data-backed reports from the uploaded machine register and maintenance history, with focused KPIs, recurring issues, and recorded recommendations.</p>
        </div>
      </div>

      {!report && (
        <>
          <div className="rpt-templates">
            <h3>Select Report Template</h3>
            <div className="rpt-template-grid">
              {REPORT_TEMPLATES.map(template => (
                <button
                  key={template.id}
                  type="button"
                  className={`rpt-template-card ${selectedTemplate?.id === template.id ? 'selected' : ''}`}
                  onClick={() => handleTemplateSelect(template)}
                  aria-pressed={selectedTemplate?.id === template.id}
                >
                  <span className="rpt-template-icon">{template.icon}</span>
                  <span className="rpt-template-label">{template.label}</span>
                  <span className="rpt-template-desc">{template.desc}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="rpt-config">
            {options?.minDate && (
              <p className="rpt-data-note">
                Uploaded data: <strong>{options.logCount} maintenance records</strong> and <strong>{options.machineCount} machines</strong>, dated {options.minDate} to {options.maxDate}. Template presets end on the latest uploaded record.
              </p>
            )}
            {optionsUnavailable && (
              <p className="rpt-data-note" role="status">
                The uploaded-data date range is temporarily unavailable. Select a template to use a recent date range, or choose dates manually.
              </p>
            )}
            <div className="rpt-dates">
              <div className="rpt-date-field">
                <label htmlFor="report-start-date">Start Date</label>
                <input
                  id="report-start-date"
                  type="date"
                  min={options?.minDate || undefined}
                  max={options?.maxDate || undefined}
                  value={startDate}
                  onChange={event => setStartDate(event.target.value)}
                />
              </div>
              <div className="rpt-date-field">
                <label htmlFor="report-end-date">End Date</label>
                <input
                  id="report-end-date"
                  type="date"
                  min={options?.minDate || undefined}
                  max={options?.maxDate || undefined}
                  value={endDate}
                  onChange={event => setEndDate(event.target.value)}
                />
              </div>
            </div>
            {validationError && <p className="rpt-error" role="alert">{validationError}</p>}
            <button
              type="button"
              className="rpt-generate-btn"
              onClick={handleGenerate}
              disabled={loading || !selectedTemplate || !startDate || !endDate}
            >
              {loading ? 'Preparing report...' : 'Generate Report'}
            </button>
          </div>
        </>
      )}

      {loading && selectedTemplate && !report && (
        <div className="rpt-loading" aria-live="polite">
          <div className="rpt-loading-stage active">
            <span className="rpt-stage-icon">📂</span>
            <span>Analyzing uploaded records for {selectedTemplate.label}...</span>
          </div>
        </div>
      )}

      {error && <p className="rpt-error" role="alert">{error}</p>}

      {report && !loading && (
        <div className="rpt-preview">
          <div className="rpt-toolbar">
            <div className="rpt-toolbar-left">
              <h3>📋 {report.title}</h3>
              <span className="rpt-period">{report.startDate} to {report.endDate} · {report.dataSource.maintenanceRecords} matching uploaded records</span>
            </div>
            <div className="rpt-toolbar-right">
              <button type="button" className="rpt-btn-export" onClick={handleDownloadPDF} disabled={downloading}>
                {downloading ? 'Exporting...' : '📥 Export PDF'}
              </button>
              <button type="button" className="rpt-btn-secondary" onClick={resetReport}>New Report</button>
            </div>
          </div>

          {downloadError && <p className="rpt-error rpt-toolbar-error" role="alert">{downloadError}</p>}

          <div className="rpt-section rpt-summary">
            <h4>Executive Summary</h4>
            <p>{report.executiveSummary}</p>
          </div>

          <div className="rpt-kpi-grid">
            {report.metrics.map(metric => (
              <div className="rpt-kpi" key={metric.label}>
                <span className="rpt-kpi-value">{metric.value}</span>
                <span className="rpt-kpi-label">{metric.label}</span>
              </div>
            ))}
          </div>

          {report.detailTable.rows.length > 0 && (
            <div className="rpt-section">
              <h4>{report.detailTable.title}</h4>
              <div className="rpt-table-wrap">
                <table className="rpt-table">
                  <thead>
                    <tr>{report.detailTable.columns.map(column => <th key={column.key}>{column.label}</th>)}</tr>
                  </thead>
                  <tbody>
                    {report.detailTable.rows.map((row, rowIndex) => (
                      <tr key={`${row.machine || 'row'}-${rowIndex}`}>
                        {report.detailTable.columns.map((column, columnIndex) => (
                          <td key={column.key} className={columnIndex === 0 ? 'rpt-td-bold' : ''}>{row[column.key] ?? '-'}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {report.insights.length > 0 && (
            <div className="rpt-section rpt-insights">
              <h4>Top Issues in Uploaded Records</h4>
              <div className="rpt-insights-list">
                {report.insights.map(insight => (
                  <div key={insight.title} className="rpt-insight-card">
                    <div className="rpt-insight-header"><strong>{insight.title}</strong></div>
                    <p>{insight.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {report.recurringFailures.length > 0 && (
            <div className="rpt-section rpt-insights">
              <h4>Recurring Failures</h4>
              <div className="rpt-insights-list">
                {report.recurringFailures.map(failure => (
                  <div key={`${failure.machineId}-${failure.faultType}`} className="rpt-insight-card">
                    <div className="rpt-insight-header"><strong>{failure.machineName}</strong></div>
                    <p>{failure.faultType} — <strong>{failure.occurrences} occurrences</strong> (last: {failure.lastOccurrence})</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {report.recommendations.length > 0 && (
            <div className="rpt-section rpt-recommendations">
              <h4>Recommendations from Uploaded Data</h4>
              <ul className="rpt-rec-list">
                {report.recommendations.map((recommendation, index) => (
                  <li key={`${recommendation.text}-${index}`}>
                    <span>{recommendation.text}</span>
                    <small>{recommendation.source}</small>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="rpt-footer">
            <span>{new Date(report.generatedAt).toLocaleString()}</span>
          </div>
        </div>
      )}
    </div>
  );
}
