import { Router } from 'express';
import { searchDocuments, getDocumentCount } from '../services/documentAssistant.js';
import {
  generateSearchSummary,
  generateRelatedSuggestions,
  enhanceResults,
  generateAIExplanation,
  generateRelatedDocuments,
  generateDocFollowUps
} from '../services/documentIntelligence.js';
import {
  generateFacets,
  generateSearchInsights,
  addMatchingKeywords,
  generateMachineContext,
  generateSearchAnalytics
} from '../services/searchIntelligence.js';
import {
  generateSectionSummary as viewerGenerateSummary,
  generateChecklist as viewerGenerateChecklist,
  generateAIInsights as viewerGenerateInsights,
  extractSafetyCard as viewerExtractSafety,
  generateTableOfContents as viewerGenerateTOC
} from '../services/viewerIntelligence.js';
import {
  generateTrainingNotes,
  generateQuiz,
  generateToolboxTalk,
  generateRiskAssessment,
  generateMaintenancePlan,
  generateWorkflow
} from '../services/workspaceGenerators.js';
import { validateQuery } from '../utils/validation.js';
import { createErrorResponse } from '../models.js';

const router = Router();

// POST /api/documents/search - Search documents with AI enhancements
router.post('/search', (req, res) => {
  try {
    const { query, filters } = req.body;
    const searchStart = Date.now();

    // Validate query
    const validation = validateQuery(query);
    if (!validation.valid) {
      return res.status(400).json(createErrorResponse(validation.error, 'VALIDATION_ERROR'));
    }

    const results = searchDocuments(query);
    const searchTimeMs = Date.now() - searchStart;

    if (results.length === 0) {
      return res.json({
        results: [],
        enhancedResults: [],
        summary: null,
        suggestions: generateRelatedSuggestions(query, []),
        facets: {},
        insights: generateSearchInsights([], searchTimeMs, query),
        machineContext: null,
        analytics: null,
        message: 'No matching documents found. Try refining your query with different keywords.'
      });
    }

    // Sprint 1 enhancements
    const enhancedResults = enhanceResults(results, query);
    const summary = generateSearchSummary(query, results);
    const suggestions = generateRelatedSuggestions(query, results);

    // Sprint 2 enhancements
    const resultsWithKeywords = addMatchingKeywords(enhancedResults, query);
    const facets = generateFacets(results);
    const insights = generateSearchInsights(results, searchTimeMs, query);
    const machineContext = generateMachineContext(query, results);
    const analytics = generateSearchAnalytics({
      query,
      results,
      searchTimeMs,
      totalIndexed: getDocumentCount()
    });

    // Apply client-side filters if provided
    let filteredResults = resultsWithKeywords;
    if (filters && Object.keys(filters).length > 0) {
      filteredResults = applyFilters(resultsWithKeywords, filters);
    }

    res.json({
      results,
      enhancedResults: filteredResults,
      summary,
      suggestions,
      facets,
      insights,
      machineContext,
      analytics
    });
  } catch (error) {
    console.error('Error searching documents:', error);
    res.status(500).json(createErrorResponse('Failed to search documents', 'INTERNAL_ERROR'));
  }
});

// POST /api/documents/explain - Get AI explanation for a selected result
router.post('/explain', (req, res) => {
  try {
    const { result, query, allResults } = req.body;

    if (!result) {
      return res.status(400).json(createErrorResponse('No result provided', 'VALIDATION_ERROR'));
    }

    const explanation = generateAIExplanation(result);
    const relatedDocs = generateRelatedDocuments(result, allResults || []);
    const followUps = generateDocFollowUps(query || '', result);

    res.json({ explanation, relatedDocs, followUps });
  } catch (error) {
    console.error('Error generating explanation:', error);
    res.status(500).json(createErrorResponse('Failed to generate explanation', 'INTERNAL_ERROR'));
  }
});

// POST /api/documents/viewer-intelligence - Get viewer enrichment for a section
router.post('/viewer-intelligence', (req, res) => {
  try {
    const { result, allResults } = req.body;
    if (!result) {
      return res.status(400).json(createErrorResponse('No result provided', 'VALIDATION_ERROR'));
    }

    const summary = viewerGenerateSummary(result);
    const checklist = viewerGenerateChecklist(result);
    const insights = viewerGenerateInsights(result);
    const safetyCard = viewerExtractSafety(result);
    const toc = viewerGenerateTOC(allResults || [], result.fileName);

    res.json({ summary, checklist, insights, safetyCard, toc });
  } catch (error) {
    console.error('Error generating viewer intelligence:', error);
    res.status(500).json(createErrorResponse('Failed to generate viewer intelligence', 'INTERNAL_ERROR'));
  }
});

// GET /api/documents/status - Get document index status
router.get('/status', (req, res) => {
  res.json({ indexedSections: getDocumentCount() });
});

// POST /api/documents/generate - Generate workspace outputs (training, quiz, risk, etc.)
router.post('/generate', (req, res) => {
  try {
    const { result, action } = req.body;
    if (!result || !action) {
      return res.status(400).json(createErrorResponse('Result and action required', 'VALIDATION_ERROR'));
    }

    let output = null;

    switch (action) {
      case 'training':
        output = generateTrainingNotes(result);
        break;
      case 'quiz':
        output = generateQuiz(result);
        break;
      case 'toolbox_talk':
        output = generateToolboxTalk(result);
        break;
      case 'risk_assessment':
        output = generateRiskAssessment(result);
        break;
      case 'maintenance_plan':
        output = generateMaintenancePlan(result);
        break;
      case 'workflow':
        output = generateWorkflow(result);
        break;
      default:
        return res.status(400).json(createErrorResponse(`Unknown action: ${action}`, 'VALIDATION_ERROR'));
    }

    res.json({ action, output, generatedAt: new Date().toISOString() });
  } catch (error) {
    console.error('Error generating workspace output:', error);
    res.status(500).json(createErrorResponse('Failed to generate output', 'INTERNAL_ERROR'));
  }
});

// ─── Filter Helper ────────────────────────────────────────────────────────
function applyFilters(results, filters) {
  let filtered = results;

  if (filters.document) {
    filtered = filtered.filter(r => {
      const docName = r.documentMeta?.machine ? `${r.documentMeta.machine} Maintenance SOP` : '';
      return docName.includes(filters.document) || (r.fileName || '').includes(filters.document);
    });
  }

  if (filters.machine) {
    filtered = filtered.filter(r => {
      const fileName = (r.fileName || '').toLowerCase();
      return fileName.includes(filters.machine.toLowerCase());
    });
  }

  if (filters.section) {
    filtered = filtered.filter(r => {
      const heading = (r.heading || '').toLowerCase();
      return heading.includes(filters.section.toLowerCase());
    });
  }

  if (filters.confidence) {
    filtered = filtered.filter(r => {
      return r.confidenceBadge?.level === filters.confidence;
    });
  }

  return filtered.length > 0 ? filtered : results; // Fallback to all if filter empties
}

export default router;
