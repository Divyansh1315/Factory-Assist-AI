/**
 * Metadata Filter
 * Applies progressive metadata filtering to narrow document candidates
 * Uses Query Context constraints to filter before keyword/vector search
 */

import { FILTER_PRIORITY, MIN_CANDIDATES, ENABLE_LOGGING } from './config.js';

/**
 * Apply metadata filters to documents, progressively relaxing if too few results
 * 
 * @param {Array} documents - All documents with _metadata field
 * @param {Object} queryContext - From Query Understanding layer
 * @returns {{ candidates: Array, filtersApplied: Array, relaxationSteps: number }}
 */
export function filterByMetadata(documents, queryContext) {
  const startTime = Date.now();
  const { retrievalConstraints, entities, intent } = queryContext;

  // Build filter criteria from Query Context
  const filters = buildFilters(retrievalConstraints, entities, intent);

  if (filters.length === 0) {
    // No metadata filters to apply — return all documents
    if (ENABLE_LOGGING) {
      console.log(`[Metadata Filter] No filters applicable, returning all ${documents.length} documents`);
    }
    return { candidates: documents, filtersApplied: [], relaxationSteps: 0 };
  }

  // Progressive filtering with relaxation
  let candidates = documents;
  let appliedFilters = [];
  let relaxationSteps = 0;

  // Apply filters from highest priority to lowest
  const orderedFilters = orderFiltersByPriority(filters);

  // Try applying all filters
  let filteredResult = applyFilters(documents, orderedFilters);

  if (filteredResult.length >= MIN_CANDIDATES) {
    candidates = filteredResult;
    appliedFilters = orderedFilters.map(f => f.name);
  } else {
    // Progressive relaxation — remove lowest priority filter until we get results
    let currentFilters = [...orderedFilters];

    while (filteredResult.length < MIN_CANDIDATES && currentFilters.length > 1) {
      // Remove the lowest priority filter (first in array after reversing priority)
      currentFilters.shift();
      relaxationSteps++;
      filteredResult = applyFilters(documents, currentFilters);
    }

    if (filteredResult.length >= MIN_CANDIDATES) {
      candidates = filteredResult;
      appliedFilters = currentFilters.map(f => f.name);
    } else if (filteredResult.length > 0) {
      // Even with relaxation, few results — use what we have
      candidates = filteredResult;
      appliedFilters = currentFilters.map(f => f.name);
    } else {
      // All filters failed — return unfiltered
      candidates = documents;
      appliedFilters = [];
      relaxationSteps = orderedFilters.length;
    }
  }

  if (ENABLE_LOGGING) {
    const elapsed = Date.now() - startTime;
    console.log(`[Metadata Filter] ${documents.length} → ${candidates.length} candidates | Filters: [${appliedFilters.join(', ')}] | Relaxation: ${relaxationSteps} | ${elapsed}ms`);
  }

  return { candidates, filtersApplied: appliedFilters, relaxationSteps };
}

// ─── Private Helpers ──────────────────────────────────────────────────

/**
 * Build filter criteria from Query Context
 */
function buildFilters(constraints, entities, intent) {
  const filters = [];

  // Machine type filter
  if (entities.machineTypes && entities.machineTypes.length > 0) {
    filters.push({
      name: 'machineType',
      priority: 5,
      test: (doc) => {
        const docType = (doc._metadata?.machine?.type || '').toLowerCase();
        return entities.machineTypes.some(t => docType.includes(t.toLowerCase()));
      }
    });
  }

  // Section/topic filter
  if (constraints.section) {
    filters.push({
      name: 'section',
      priority: 4,
      test: (doc) => {
        const docSection = (doc._metadata?.maintenance?.section || '').toLowerCase();
        const docHeading = (doc.heading || '').toLowerCase();
        const targetSection = constraints.section.toLowerCase();
        return docSection.includes(targetSection) || docHeading.includes(targetSection);
      }
    });
  }

  // Maintenance type filter
  if (entities.maintenanceType) {
    filters.push({
      name: 'maintenanceType',
      priority: 3,
      test: (doc) => {
        const docMaintType = (doc._metadata?.maintenance?.type || '').toLowerCase();
        return docMaintType === entities.maintenanceType.toLowerCase();
      }
    });
  }

  // Failure category filter
  if (entities.failureCategories && entities.failureCategories.length > 0) {
    filters.push({
      name: 'failureCategory',
      priority: 2,
      test: (doc) => {
        const docCat = (doc._metadata?.maintenance?.failureCategory || '').toLowerCase();
        return entities.failureCategories.some(c => docCat.includes(c.toLowerCase()));
      }
    });
  }

  // Component filter
  if (entities.components && entities.components.length > 0) {
    filters.push({
      name: 'component',
      priority: 1,
      test: (doc) => {
        const docComponents = doc._metadata?.technical?.components || [];
        return entities.components.some(c =>
          docComponents.some(dc => dc.toLowerCase().includes(c.toLowerCase()))
        );
      }
    });
  }

  // Document type filter (SOP vs logs)
  if (constraints.documentType) {
    filters.push({
      name: 'documentType',
      priority: 4,
      test: (doc) => {
        const docType = (doc._metadata?.document?.type || '').toLowerCase();
        return docType === constraints.documentType.toLowerCase();
      }
    });
  }

  return filters;
}

/**
 * Order filters by priority (lowest priority first — so relaxation removes least important first)
 */
function orderFiltersByPriority(filters) {
  return [...filters].sort((a, b) => a.priority - b.priority);
}

/**
 * Apply all given filters to documents (AND logic)
 */
function applyFilters(documents, filters) {
  return documents.filter(doc => filters.every(f => f.test(doc)));
}
