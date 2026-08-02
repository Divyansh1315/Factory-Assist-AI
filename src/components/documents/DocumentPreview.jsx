import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import ReactMarkdown from 'react-markdown';
import { useApi } from '../../hooks/useApi';
import ViewerHeader from './ViewerHeader';
import ReadingProgress from './ReadingProgress';
import TableOfContents from './TableOfContents';
import SafetyCard from './SafetyCard';
import AIInsightsCard from './AIInsightsCard';
import SectionActions from './SectionActions';
import ChecklistPanel from './ChecklistPanel';
import SummaryPanel from './SummaryPanel';
import BookmarksPanel, { useBookmarks } from './BookmarksPanel';

/**
 * Enterprise Document Viewer — Sprint 3
 * Full interactive knowledge workspace with:
 * - Sticky header + reading progress
 * - Table of Contents sidebar
 * - AI explanation + keyword highlighting
 * - Safety card, AI insights
 * - Section actions (summarize, checklist, insights)
 * - Bookmarks & notes
 */
export default function DocumentPreview({ result, query, explanation, onRequestExplanation, allResults }) {
  const [viewerData, setViewerData] = useState(null);
  const [activePanel, setActivePanel] = useState(null); // 'summary' | 'checklist' | 'insights'
  const contentRef = useRef(null);
  const { post } = useApi();
  const { bookmarks, isBookmarked, toggleBookmark } = useBookmarks();

  // Fetch viewer intelligence when result changes
  useEffect(() => {
    if (!result) { setViewerData(null); return; }

    const fetchViewerData = async () => {
      const response = await post('/documents/viewer-intelligence', {
        result,
        allResults: allResults || []
      });
      if (response) {
        setViewerData(response);
      }
    };

    fetchViewerData();
    setActivePanel(null);
  }, [result?.id]);

  // Request explanation from parent (Sprint 1 integration)
  useEffect(() => {
    if (result && onRequestExplanation) {
      onRequestExplanation(result);
    }
  }, [result?.id]);

  // Auto-scroll to top on result change
  useEffect(() => {
    if (contentRef.current) {
      contentRef.current.scrollTop = 0;
    }
  }, [result?.id]);

  // Handle section actions
  const handleAction = useCallback(async (action) => {
    if (action.id === 'copy') {
      try {
        await navigator.clipboard.writeText(result?.content || '');
      } catch {
        const ta = document.createElement('textarea');
        ta.value = result?.content || '';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      return;
    }

    if (action.id === 'ask') {
      const chatQuery = `Explain the "${result?.heading}" section`;
      window.location.href = `/?q=${encodeURIComponent(chatQuery)}`;
      return;
    }

    // Toggle panels
    if (action.id === 'summarize') setActivePanel(activePanel === 'summary' ? null : 'summary');
    if (action.id === 'checklist') setActivePanel(activePanel === 'checklist' ? null : 'checklist');
    if (action.id === 'insights') setActivePanel(activePanel === 'insights' ? null : 'insights');
  }, [result, activePanel]);

  // TOC navigation
  const handleTocClick = useCallback((entry) => {
    // Find matching result in allResults and notify parent
    const match = (allResults || []).find(r => r.id === entry.id);
    if (match && onRequestExplanation) {
      onRequestExplanation(match);
    }
  }, [allResults, onRequestExplanation]);

  // Bookmark navigation
  const handleBookmarkNav = useCallback((bm) => {
    const match = (allResults || []).find(r => r.id === bm.sectionId || (r.heading === bm.heading && r.fileName === bm.fileName));
    if (match && onRequestExplanation) {
      onRequestExplanation(match);
    }
  }, [allResults, onRequestExplanation]);

  // Highlight keywords in content
  const highlightedContent = useMemo(() => {
    if (!result?.content) return '';
    // First: format raw content (detect schedules, flat lists, inline steps)
    let formatted = formatRawContent(result.content, result.heading);
    // Then: highlight search terms
    if (query) {
      formatted = highlightTerms(formatted, query);
    }
    return formatted;
  }, [result?.content, result?.heading, query]);

  // Empty state
  if (!result) {
    return (
      <div className="doc-preview">
        <div className="doc-preview-empty">
          <span className="doc-preview-empty-icon">📄</span>
          <h4>Select a document to preview</h4>
          <p>Click any search result to view its content here</p>
        </div>
      </div>
    );
  }

  const activePanels = {
    summary: activePanel === 'summary',
    checklist: activePanel === 'checklist',
    insights: activePanel === 'insights'
  };

  return (
    <div className="doc-viewer">
      {/* TOC Sidebar */}
      {viewerData?.toc && viewerData.toc.length > 1 && (
        <TableOfContents
          toc={viewerData.toc}
          activeId={result.id}
          onSectionClick={handleTocClick}
          bookmarks={bookmarks}
        />
      )}

      {/* Main Viewer Area */}
      <div className="doc-viewer-main">
        {/* Sticky Header */}
        <ViewerHeader
          result={result}
          onBookmark={toggleBookmark}
          isBookmarked={isBookmarked(result)}
        />

        {/* Reading Progress */}
        <ReadingProgress
          contentRef={contentRef}
          result={result}
          toc={viewerData?.toc}
          activeId={result.id}
        />

        {/* AI Explanation */}
        {explanation && (
          <div className="doc-viewer-explanation">
            <div className="doc-viewer-explanation-header">
              <span className="explanation-icon">🤖</span>
              <span className="explanation-label">AI Explanation</span>
            </div>
            <div className="doc-viewer-explanation-text">
              <ReactMarkdown>{explanation}</ReactMarkdown>
            </div>
          </div>
        )}

        {/* Safety Card (always visible when safety content exists) */}
        <SafetyCard safetyData={viewerData?.safetyCard} />

        {/* Section Actions Toolbar */}
        <SectionActions
          result={result}
          onAction={handleAction}
          activePanels={activePanels}
        />

        {/* Active Panel (Summary / Checklist / Insights) */}
        {activePanel === 'summary' && (
          <SummaryPanel
            summary={viewerData?.summary}
            onClose={() => setActivePanel(null)}
          />
        )}
        {activePanel === 'checklist' && (
          <ChecklistPanel
            checklist={viewerData?.checklist}
            onClose={() => setActivePanel(null)}
          />
        )}
        {activePanel === 'insights' && (
          <AIInsightsCard insights={viewerData?.insights} />
        )}

        {/* Document Content */}
        <div className="doc-viewer-content" ref={contentRef}>
          <div className="doc-viewer-content-inner">
            <ReactMarkdown>{highlightedContent}</ReactMarkdown>
          </div>
        </div>

        {/* Bookmarks Panel */}
        <BookmarksPanel
          onNavigate={handleBookmarkNav}
          currentResult={result}
        />
      </div>
    </div>
  );
}

/**
 * Highlight search terms in content using markdown bold
 */
function highlightTerms(content, query) {
  if (!query || !content) return content;
  const terms = query.toLowerCase().split(/\s+/).filter(t => t.length > 3);
  if (terms.length === 0) return content;

  let highlighted = content;
  for (const term of terms) {
    const regex = new RegExp(`(\\b${escapeRegex(term)}\\w*\\b)`, 'gi');
    highlighted = highlighted.replace(regex, '**$1**');
  }
  return highlighted;
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Format raw document content into structured markdown
 * Detects frequency schedules, flat lists, and inline steps
 */
function formatRawContent(content, heading = '') {
  if (!content || content.trim().length < 30) return content;

  let result = content;

  // Detect frequency pattern: "Item Daily Item Weekly" all on one/few lines
  const frequencies = ['daily', 'weekly', 'monthly', 'quarterly', 'semi-annually', 'annually', 'yearly'];
  const freqRegex = new RegExp(`\\b(${frequencies.join('|')})\\b`, 'gi');
  const freqMatches = content.match(freqRegex);
  const lines = content.split('\n').filter(l => l.trim());

  if (freqMatches && freqMatches.length >= 3 && lines.length <= 3) {
    // Parse frequency-grouped items
    const groups = {};
    const tokens = content.split(/\s+/);
    let currentItems = [];

    for (const token of tokens) {
      const tokenLower = token.toLowerCase().replace(/[^a-z]/g, '');
      if (frequencies.includes(tokenLower)) {
        if (currentItems.length > 0) {
          const itemName = currentItems.join(' ').trim();
          if (itemName.length > 2) {
            if (!groups[tokenLower]) groups[tokenLower] = [];
            groups[tokenLower].push(itemName);
          }
        }
        currentItems = [];
      } else {
        currentItems.push(token);
      }
    }

    // Build structured output
    const order = ['daily', 'weekly', 'monthly', 'quarterly', 'semi-annually', 'annually', 'yearly'];
    const formatted = [];
    for (const freq of order) {
      if (groups[freq] && groups[freq].length > 0) {
        formatted.push(`### ${freq.charAt(0).toUpperCase() + freq.slice(1)}\n`);
        for (const item of groups[freq]) {
          formatted.push(`- ${item}`);
        }
        formatted.push('');
      }
    }
    if (formatted.length > 0) {
      result = formatted.join('\n');
    }
  }

  // Detect inline numbered steps: "1. Step one 2. Step two 3. Step three"
  if (lines.length <= 2) {
    const stepPattern = /(\d+[\.\)]\s*[^0-9]+?)(?=\d+[\.\)]|$)/g;
    const stepMatches = [...result.matchAll(stepPattern)];
    if (stepMatches.length >= 3) {
      result = stepMatches.map(m => m[1].trim()).join('\n');
    }
  }

  return result;
}
