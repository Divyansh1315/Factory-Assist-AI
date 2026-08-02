import { useState, useCallback } from 'react';
import { useApi } from '../hooks/useApi';
import AISummaryCard from '../components/documents/AISummaryCard';
import RelatedSuggestions from '../components/documents/RelatedSuggestions';
import SearchResultCard from '../components/documents/SearchResultCard';
import DocumentPreview from '../components/documents/DocumentPreview';
import SourceMetadataCard from '../components/documents/SourceMetadataCard';
import QuickAIActions from '../components/documents/QuickAIActions';
import RelatedDocuments from '../components/documents/RelatedDocuments';
import DocFollowUps from '../components/documents/DocFollowUps';
import SearchFilters from '../components/documents/SearchFilters';
import SearchInsights from '../components/documents/SearchInsights';
import SearchHistory from '../components/documents/SearchHistory';
import MachineContextCard from '../components/documents/MachineContextCard';
import SearchAnalytics from '../components/documents/SearchAnalytics';
import AIActionCenter from '../components/documents/AIActionCenter';
import GeneratorPanel from '../components/documents/GeneratorPanels';
import { exportOutput } from '../components/documents/ExportCenter';

const QUICK_ACTIONS = [
  { icon: '📘', label: 'Search SOP', query: 'Show me the CNC machine SOP' },
  { icon: '🛠', label: 'Troubleshooting', query: 'Troubleshooting guide for Hydraulic Press' },
  { icon: '⚠️', label: 'Safety Procedures', query: 'Safety precautions for CNC machine' },
  { icon: '📅', label: 'PM Schedule', query: 'Preventive maintenance schedule' },
  { icon: '🔧', label: 'Startup Guide', query: 'Startup procedure for CNC machine' },
  { icon: '🚨', label: 'Emergency Stop', query: 'Emergency stop procedure for Hydraulic Press' },
];

const STATS = [
  { label: 'Documents Indexed', value: '3', icon: '📄' },
  { label: 'Sections Available', value: '44', icon: '📋' },
  { label: 'Machines Covered', value: '25', icon: '🏭' },
  { label: 'AI Search Ready', value: '✓', icon: '🤖' },
];

const DEV_MODE = typeof window !== 'undefined' &&
  (window.location.search.includes('dev=true') || localStorage.getItem('fa_dev_mode') === 'true');

export default function DocumentsPage() {
  const [query, setQuery] = useState('');
  const [enhancedResults, setEnhancedResults] = useState(null);
  const [summary, setSummary] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [facets, setFacets] = useState({});
  const [insights, setInsights] = useState(null);
  const [machineContext, setMachineContext] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [activeFilters, setActiveFilters] = useState({});
  const [selectedResult, setSelectedResult] = useState(null);
  const [explanation, setExplanation] = useState('');
  const [relatedDocs, setRelatedDocs] = useState([]);
  const [followUps, setFollowUps] = useState([]);
  const [noResultsMsg, setNoResultsMsg] = useState('');
  const [validationError, setValidationError] = useState('');
  const [searchStage, setSearchStage] = useState('');
  const [lastSearchQuery, setLastSearchQuery] = useState('');
  // Sprint 4 state
  const [generatorAction, setGeneratorAction] = useState(null);
  const [generatorOutput, setGeneratorOutput] = useState(null);
  const [generatorLoading, setGeneratorLoading] = useState(null);
  const { loading, error, post } = useApi();

  // ─── Execute Search ─────────────────────────────────────────────
  const executeSearch = useCallback(async (searchQuery, filters) => {
    setValidationError('');
    setNoResultsMsg('');
    setSelectedResult(null);
    setExplanation('');
    setRelatedDocs([]);
    setFollowUps([]);
    setSummary(null);
    setSuggestions([]);
    setFacets({});
    setInsights(null);
    setMachineContext(null);
    setAnalytics(null);
    setGeneratorAction(null);
    setGeneratorOutput(null);

    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setValidationError('Please enter a search query');
      return;
    }

    setQuery(trimmed);
    setLastSearchQuery(trimmed);
    setSearchStage('understanding');
    setTimeout(() => setSearchStage('searching'), 400);
    setTimeout(() => setSearchStage('ranking'), 800);

    const response = await post('/documents/search', {
      query: trimmed,
      filters: filters || activeFilters
    });

    setSearchStage('');
    if (response) {
      if (response.enhancedResults && response.enhancedResults.length > 0) {
        setEnhancedResults(response.enhancedResults);
        setSummary(response.summary || null);
        setSuggestions(response.suggestions || []);
        setFacets(response.facets || {});
        setInsights(response.insights || null);
        setMachineContext(response.machineContext || null);
        setAnalytics(response.analytics || null);
        handleSelectResult(response.enhancedResults[0], trimmed, response.enhancedResults);
      } else if (response.results && response.results.length > 0) {
        setEnhancedResults(response.results);
        setSummary(response.summary || null);
        setSuggestions(response.suggestions || []);
        setFacets(response.facets || {});
        setInsights(response.insights || null);
        setMachineContext(response.machineContext || null);
        setAnalytics(response.analytics || null);
        handleSelectResult(response.results[0], trimmed, response.results);
      } else {
        setEnhancedResults([]);
        setNoResultsMsg(response.message || 'No matching documents found.');
        setSuggestions(response.suggestions || []);
        setInsights(response.insights || null);
      }
    }
  }, [post, activeFilters]);

  // ─── Filter Change ──────────────────────────────────────────────
  const handleFilterChange = useCallback((newFilters) => {
    setActiveFilters(newFilters);
    if (lastSearchQuery) {
      executeSearch(lastSearchQuery, newFilters);
    }
  }, [lastSearchQuery, executeSearch]);

  // ─── Select Result ──────────────────────────────────────────────
  const handleSelectResult = useCallback(async (result, searchQuery, allResults) => {
    setSelectedResult(result);
    setExplanation('');
    setRelatedDocs([]);
    setFollowUps([]);
    setGeneratorAction(null);
    setGeneratorOutput(null);

    const currentQuery = searchQuery || query;
    const currentResults = allResults || enhancedResults || [];

    const explainResponse = await post('/documents/explain', {
      result,
      query: currentQuery,
      allResults: currentResults
    });

    if (explainResponse) {
      setExplanation(explainResponse.explanation || '');
      setRelatedDocs(explainResponse.relatedDocs || []);
      setFollowUps(explainResponse.followUps || []);
    }
  }, [post, query, enhancedResults]);

  // ─── Request Explanation ────────────────────────────────────────
  const handleRequestExplanation = useCallback((result) => {
    if (selectedResult?.id !== result.id) {
      handleSelectResult(result, query, enhancedResults);
    }
  }, [selectedResult, query, enhancedResults, handleSelectResult]);

  // ─── AI Action Center — Generate Output ─────────────────────────
  const handleGenerateAction = useCallback(async (action) => {
    if (!selectedResult) return;

    setGeneratorLoading(action.id);
    setGeneratorAction(null);
    setGeneratorOutput(null);

    const response = await post('/documents/generate', {
      result: selectedResult,
      action: action.apiAction || action.id
    });

    setGeneratorLoading(null);

    if (response && response.output) {
      setGeneratorAction(action.apiAction || action.id);
      setGeneratorOutput(response.output);
    }
  }, [post, selectedResult]);

  // ─── Export Handler ─────────────────────────────────────────────
  const handleExport = useCallback((format, output) => {
    exportOutput(format, output || generatorOutput);
  }, [generatorOutput]);

  // ─── Close Generator Panel ──────────────────────────────────────
  const handleCloseGenerator = useCallback(() => {
    setGeneratorAction(null);
    setGeneratorOutput(null);
  }, []);

  // ─── Quick AI Action Handler ────────────────────────────────────
  const handleAIAction = useCallback(async (action) => {
    if (!selectedResult) return;
    if (action.id === 'copy') {
      try { await navigator.clipboard.writeText(selectedResult.content || ''); } catch { /* */ }
      return;
    }
    if (action.id === 'ask' || action.type === 'chat') {
      window.location.href = `/?q=${encodeURIComponent(`Explain the "${selectedResult.heading}" section`)}`;
      return;
    }
    executeSearch(`${action.label}: ${selectedResult.heading}`);
  }, [selectedResult, executeSearch]);

  // ─── Related Doc Click ──────────────────────────────────────────
  const handleRelatedDocClick = useCallback((doc) => {
    const match = (enhancedResults || []).find(r => r.fileName === doc.fileName && r.heading === doc.label);
    if (match) handleSelectResult(match, query, enhancedResults);
    else executeSearch(doc.label);
  }, [enhancedResults, query, handleSelectResult, executeSearch]);

  // ─── Form Submit ────────────────────────────────────────────────
  const handleSubmit = (e) => { e.preventDefault(); executeSearch(query); };

  const handleClearSearch = () => {
    setQuery(''); setEnhancedResults(null); setSelectedResult(null);
    setSummary(null); setSuggestions([]); setFacets({});
    setInsights(null); setMachineContext(null); setAnalytics(null);
    setActiveFilters({}); setExplanation(''); setRelatedDocs([]);
    setFollowUps([]); setNoResultsMsg(''); setGeneratorAction(null); setGeneratorOutput(null);
  };

  const hasResults = enhancedResults && enhancedResults.length > 0;

  return (
    <div className="page kp-page">
      {/* Main Content */}
      <div className="kp-main">
        {/* Header */}
        <div className="kp-header">
          <div className="kp-header-content">
            <h2>📚 AI Knowledge Portal</h2>
            <p>Search, understand, and transform enterprise knowledge into actionable outputs.</p>
          </div>
          <div className="kp-stats">
            {STATS.map(stat => (
              <div key={stat.label} className="kp-stat-card">
                <span className="kp-stat-icon">{stat.icon}</span>
                <span className="kp-stat-value">{stat.value}</span>
                <span className="kp-stat-label">{stat.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Search Area */}
        <div className="kp-search-area">
          <form className="kp-search-form" onSubmit={handleSubmit}>
            {validationError && <p className="kp-validation-error">{validationError}</p>}
            <div className="kp-search-row">
              <div className="kp-search-input-wrap">
                <span className="kp-search-icon">🔍</span>
                <input type="text" className="kp-search-input" value={query}
                  onChange={(e) => { setQuery(e.target.value); setValidationError(''); }}
                  placeholder="Ask anything about SOPs, procedures, troubleshooting..."
                  maxLength={500} disabled={loading} aria-label="Search knowledge base" />
                {query && <button type="button" className="kp-clear-btn" onClick={handleClearSearch} aria-label="Clear search">✕</button>}
              </div>
              <button type="submit" className="kp-search-btn" disabled={loading}>
                {loading ? 'Searching...' : 'Search'}
              </button>
            </div>
          </form>

          {!hasResults && !loading && !noResultsMsg && (
            <div className="kp-pre-search">
              <SearchHistory onSearchClick={executeSearch} currentQuery={lastSearchQuery} />
              <div className="kp-quick-actions">
                <span className="kp-quick-label">Try searching for:</span>
                <div className="kp-quick-grid">
                  {QUICK_ACTIONS.map(action => (
                    <button key={action.label} className="kp-quick-card" onClick={() => executeSearch(action.query)}>
                      <span className="kp-quick-icon">{action.icon}</span>
                      <span className="kp-quick-text">{action.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Loading */}
        {loading && (
          <div className="kp-loading">
            <div className="kp-loading-stages">
              <div className={`kp-loading-stage ${searchStage === 'understanding' ? 'active' : searchStage !== 'understanding' && searchStage ? 'done' : ''}`}>
                <span className="kp-stage-indicator">🧠</span><span>Understanding your question</span>
              </div>
              <div className={`kp-loading-stage ${searchStage === 'searching' ? 'active' : searchStage === 'ranking' ? 'done' : ''}`}>
                <span className="kp-stage-indicator">📚</span><span>Searching knowledge base</span>
              </div>
              <div className={`kp-loading-stage ${searchStage === 'ranking' ? 'active' : ''}`}>
                <span className="kp-stage-indicator">🤖</span><span>Analyzing and ranking results</span>
              </div>
            </div>
          </div>
        )}

        {error && <p className="kp-error">{error}</p>}

        {/* No Results */}
        {noResultsMsg && !loading && (
          <div className="kp-no-results">
            <span className="kp-no-results-icon">🔍</span>
            <h3>No exact match found</h3>
            <p>{noResultsMsg}</p>
            {suggestions.length > 0 ? (
              <div className="kp-no-results-suggestions">
                <span className="kp-no-results-suggestions-label">Try these instead:</span>
                <div className="kp-no-results-chips">
                  {suggestions.map((s, i) => (
                    <button key={i} className="kp-no-result-chip" onClick={() => executeSearch(s.text)}>
                      <span>{s.icon}</span> {s.text}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="kp-no-results-tips">
                <span>Tips:</span>
                <ul><li>Use different keywords</li><li>Try a machine name</li><li>Ask naturally</li></ul>
              </div>
            )}
          </div>
        )}

        {/* ═══ Results Experience ═══ */}
        {hasResults && !loading && (
          <>
            <SearchInsights insights={insights} />
            <AISummaryCard summary={summary} />
            <MachineContextCard machineContext={machineContext} />
            <RelatedSuggestions suggestions={suggestions} onSuggestionClick={executeSearch} />
            <SearchFilters facets={facets} activeFilters={activeFilters} onFilterChange={handleFilterChange} />
            <SearchAnalytics analytics={analytics} visible={DEV_MODE} />

            <div className="kp-results-layout">
              {/* Left: Results */}
              <div className="kp-results-panel">
                <div className="kp-results-header">
                  <h3>{enhancedResults.length} result{enhancedResults.length > 1 ? 's' : ''}</h3>
                  <span className="kp-results-query">for "{lastSearchQuery}"</span>
                </div>
                <div className="kp-results-list">
                  {enhancedResults.map((result, i) => (
                    <SearchResultCard key={result.id || i} result={result}
                      selected={selectedResult?.id === result.id}
                      onClick={() => handleSelectResult(result, lastSearchQuery, enhancedResults)} />
                  ))}
                </div>
              </div>

              {/* Right: Preview + Workspace */}
              <div className="kp-preview-panel">
                <DocumentPreview result={selectedResult} query={lastSearchQuery}
                  explanation={explanation} onRequestExplanation={handleRequestExplanation}
                  allResults={enhancedResults} />

                {selectedResult && (
                  <div className="kp-intelligence-section">
                    {/* AI Action Center (Sprint 4) */}
                    <AIActionCenter result={selectedResult} onAction={handleGenerateAction}
                      activeAction={generatorAction} loading={generatorLoading} />

                    {/* Generator Output Panel */}
                    {generatorOutput && (
                      <GeneratorPanel action={generatorAction} output={generatorOutput}
                        onClose={handleCloseGenerator} onExport={handleExport} />
                    )}

                    <SourceMetadataCard result={selectedResult} />
                    <QuickAIActions result={selectedResult} onAction={handleAIAction} />
                    <RelatedDocuments relatedDocs={relatedDocs} onDocClick={handleRelatedDocClick} />
                    <DocFollowUps followUps={followUps} onFollowUpClick={executeSearch} />
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
