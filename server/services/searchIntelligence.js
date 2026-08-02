/**
 * Search Intelligence Service — Sprint 2
 * 
 * Generates enterprise search enhancements:
 * - Dynamic facets from search results
 * - Search insights (stats, timing, confidence)
 * - Matching keywords per result
 * - Machine context (status, history) when query references a machine
 * - Search analytics metadata (developer mode)
 * 
 * Does NOT modify the retrieval pipeline. Only enhances presentation.
 */

import { getMachines, getMaintenanceLogs, getRecentLogs } from './dataService.js';

// ─── Dynamic Facets ─────────────────────────────────────────────────────

/**
 * Generate dynamic filter facets from search results
 * @param {Array} results - Search results
 * @returns {Object} Facets grouped by category
 */
export function generateFacets(results) {
  if (!results || results.length === 0) return {};

  const facets = {
    document: {},
    machine: {},
    section: {},
    maintenanceType: {}
  };

  for (const result of results) {
    // Document facet
    const docName = getFriendlyDocName(result.fileName);
    facets.document[docName] = (facets.document[docName] || 0) + 1;

    // Machine facet
    const machine = detectMachineFromResult(result);
    if (machine) {
      facets.machine[machine] = (facets.machine[machine] || 0) + 1;
    }

    // Section type facet
    const sectionType = inferSectionType(result.heading);
    if (sectionType) {
      facets.section[sectionType] = (facets.section[sectionType] || 0) + 1;
    }

    // Maintenance type facet
    const maintType = inferMaintenanceType(result.heading, result.content);
    if (maintType) {
      facets.maintenanceType[maintType] = (facets.maintenanceType[maintType] || 0) + 1;
    }
  }

  // Convert to array format for UI rendering
  return {
    document: Object.entries(facets.document).map(([name, count]) => ({ label: name, count, key: name })),
    machine: Object.entries(facets.machine).map(([name, count]) => ({ label: name, count, key: name })),
    section: Object.entries(facets.section).map(([name, count]) => ({ label: name, count, key: name })),
    maintenanceType: Object.entries(facets.maintenanceType).map(([name, count]) => ({ label: name, count, key: name }))
  };
}

// ─── Search Insights ────────────────────────────────────────────────────

/**
 * Generate search insights panel data
 * @param {Array} results - Search results
 * @param {number} searchTimeMs - Search duration
 * @param {string} query - Original query
 * @returns {Object} Search insights
 */
export function generateSearchInsights(results, searchTimeMs, query) {
  if (!results || results.length === 0) {
    return {
      resultsFound: 0,
      documentsSearched: 0,
      averageConfidence: 'None',
      searchTimeMs: searchTimeMs || 0,
      matchingMachines: 0,
      matchingSOPs: 0
    };
  }

  const scores = results.map(r => r.score || 0);
  const avgScore = scores.reduce((a, b) => a + b, 0) / scores.length;
  const uniqueDocs = new Set(results.map(r => r.fileName)).size;
  const machines = new Set(results.map(r => detectMachineFromResult(r)).filter(Boolean));
  const sops = new Set(results.filter(r => (r.fileName || '').toLowerCase().includes('sop')).map(r => r.fileName));

  let confidenceLabel;
  if (avgScore >= 0.8) confidenceLabel = 'Very High';
  else if (avgScore >= 0.6) confidenceLabel = 'High';
  else if (avgScore >= 0.4) confidenceLabel = 'Good';
  else if (avgScore >= 0.2) confidenceLabel = 'Moderate';
  else confidenceLabel = 'Low';

  return {
    resultsFound: results.length,
    documentsSearched: uniqueDocs,
    averageConfidence: confidenceLabel,
    averageScore: parseFloat(avgScore.toFixed(3)),
    searchTimeMs: searchTimeMs || 0,
    matchingMachines: machines.size,
    matchingSOPs: sops.size,
    topScore: parseFloat(Math.max(...scores).toFixed(3)),
    query
  };
}

// ─── Matching Keywords ──────────────────────────────────────────────────

/**
 * Extract matching keywords for each result
 * @param {Array} results - Search results
 * @param {string} query - Original query
 * @returns {Array} Results with matchingKeywords field
 */
export function addMatchingKeywords(results, query) {
  if (!results || results.length === 0 || !query) return results;

  const queryTerms = query.toLowerCase().split(/\s+/).filter(t => t.length > 2);
  const stopWords = new Set(['the', 'for', 'and', 'are', 'how', 'what', 'does', 'show', 'tell', 'about', 'this', 'that', 'with']);

  const significantTerms = queryTerms.filter(t => !stopWords.has(t));

  return results.map(result => {
    const text = `${result.heading} ${result.content}`.toLowerCase();
    const matched = [];

    for (const term of significantTerms) {
      if (text.includes(term)) {
        matched.push(term);
      }
    }

    // Also extract domain-specific keywords from content
    const domainKeywords = extractDomainKeywords(result.heading, result.content);

    return {
      ...result,
      matchingKeywords: [...new Set([...matched, ...domainKeywords])].slice(0, 6)
    };
  });
}

/**
 * Extract domain-specific keywords from document content
 */
function extractDomainKeywords(heading, content) {
  const text = `${heading} ${content}`.toLowerCase();
  const keywords = [];

  const domainTerms = [
    'emergency stop', 'loto', 'lock-out', 'tag-out', 'ppe', 'safety',
    'preventive', 'corrective', 'inspection', 'calibration',
    'startup', 'shutdown', 'troubleshoot', 'diagnostic',
    'lubrication', 'coolant', 'spindle', 'bearing', 'hydraulic',
    'conveyor', 'belt', 'motor', 'pump', 'valve', 'sensor',
    'daily', 'weekly', 'monthly', 'quarterly', 'annual'
  ];

  for (const term of domainTerms) {
    if (text.includes(term)) {
      keywords.push(term.charAt(0).toUpperCase() + term.slice(1));
    }
  }

  return keywords.slice(0, 4);
}

// ─── Machine Context ────────────────────────────────────────────────────

/**
 * Generate machine context when query references a specific machine
 * @param {string} query - Original query
 * @param {Array} results - Search results
 * @returns {Object|null} Machine context or null
 */
export function generateMachineContext(query, results) {
  const queryLower = query.toLowerCase();
  const machines = getMachines();

  // Detect machine from query
  let matchedMachine = null;

  for (const m of machines) {
    const name = (m.Machine_Name || '').toLowerCase();
    const type = (m.Machine_Type || '').toLowerCase();
    const id = (m.Machine_ID || '').toLowerCase();

    if (queryLower.includes(name) || queryLower.includes(type) || queryLower.includes(id)) {
      matchedMachine = m;
      break;
    }
  }

  // Also try partial matches
  if (!matchedMachine) {
    const keywords = ['cnc', 'hydraulic', 'conveyor', 'press'];
    for (const kw of keywords) {
      if (queryLower.includes(kw)) {
        matchedMachine = machines.find(m =>
          (m.Machine_Type || '').toLowerCase().includes(kw) ||
          (m.Machine_Name || '').toLowerCase().includes(kw)
        );
        if (matchedMachine) break;
      }
    }
  }

  if (!matchedMachine) return null;

  // Get maintenance history
  const machineId = String(matchedMachine.Machine_ID || '');
  const logs = getRecentLogs(machineId);
  const recentLogs = logs.slice(0, 3);

  // Get related SOPs from results
  const relatedSOPs = [...new Set(results.map(r => getFriendlyDocName(r.fileName)))];

  return {
    machine: {
      id: matchedMachine.Machine_ID,
      name: matchedMachine.Machine_Name,
      type: matchedMachine.Machine_Type,
      status: matchedMachine.Status,
      location: matchedMachine.Location,
      manufacturer: matchedMachine.Manufacturer || 'N/A',
      criticality: matchedMachine.Criticality || 'Medium'
    },
    recentMaintenance: recentLogs.map(log => ({
      date: log.Date,
      issue: log.Issue,
      type: log.Maintenance_Type,
      severity: log.Severity,
      duration: log.Repair_Duration_Hours || log.Downtime_Hours
    })),
    relatedSOPs,
    totalMaintenanceEvents: logs.length
  };
}

// ─── Search Analytics (Developer Mode) ──────────────────────────────────

/**
 * Generate detailed search analytics for developer mode
 * @param {Object} params
 * @returns {Object} Analytics data
 */
export function generateSearchAnalytics({
  query,
  results,
  searchTimeMs,
  totalIndexed
}) {
  if (!results) return null;

  const scores = results.map(r => r.score || 0);

  return {
    query,
    intent: detectQueryIntent(query),
    totalIndexed: totalIndexed || 0,
    chunksRetrieved: results.length,
    averageSimilarity: scores.length > 0 ? parseFloat((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(4)) : 0,
    topScore: scores.length > 0 ? parseFloat(Math.max(...scores).toFixed(4)) : 0,
    bottomScore: scores.length > 0 ? parseFloat(Math.min(...scores).toFixed(4)) : 0,
    scoreSpread: scores.length > 1 ? parseFloat((Math.max(...scores) - Math.min(...scores)).toFixed(4)) : 0,
    latencyMs: searchTimeMs || 0,
    documentsMatched: new Set(results.map(r => r.fileName)).size,
    machinesDetected: [...new Set(results.map(r => detectMachineFromResult(r)).filter(Boolean))],
    resultDistribution: getResultDistribution(results)
  };
}

/**
 * Detect query intent for analytics
 */
function detectQueryIntent(query) {
  const lower = (query || '').toLowerCase();
  if (/emergency|stop|halt/i.test(lower)) return 'emergency_procedure';
  if (/how to|procedure|steps|guide/i.test(lower)) return 'sop_lookup';
  if (/troubleshoot|fix|repair|problem|issue/i.test(lower)) return 'troubleshooting';
  if (/preventive|schedule|routine|inspect/i.test(lower)) return 'preventive_maintenance';
  if (/startup|shutdown|start|stop/i.test(lower)) return 'startup_shutdown';
  if (/safety|ppe|hazard|precaution/i.test(lower)) return 'safety';
  if (/history|log|record|past/i.test(lower)) return 'maintenance_history';
  return 'general';
}

/**
 * Get result distribution by confidence level
 */
function getResultDistribution(results) {
  const dist = { excellent: 0, good: 0, medium: 0, low: 0 };
  const topScore = results[0]?.score || 1;

  for (const r of results) {
    const norm = topScore > 0 ? r.score / topScore : 0;
    if (norm >= 0.9) dist.excellent++;
    else if (norm >= 0.7) dist.good++;
    else if (norm >= 0.5) dist.medium++;
    else dist.low++;
  }

  return dist;
}

// ─── Utility ────────────────────────────────────────────────────────────

function detectMachineFromResult(result) {
  const fileName = (result.fileName || '').toLowerCase();
  if (fileName.includes('hydraulic') || fileName.includes('sop-001')) return 'Hydraulic Press';
  if (fileName.includes('cnc') || fileName.includes('sop-002')) return 'CNC Machine';
  if (fileName.includes('conveyor') || fileName.includes('sop-003')) return 'Conveyor System';
  return null;
}

function inferSectionType(heading) {
  if (!heading) return null;
  const lower = heading.toLowerCase();
  if (lower.includes('emergency') || lower.includes('safety')) return 'Safety & Emergency';
  if (lower.includes('preventive') || lower.includes('schedule') || lower.includes('inspect')) return 'Preventive Maintenance';
  if (lower.includes('troubleshoot') || lower.includes('diagnostic')) return 'Troubleshooting';
  if (lower.includes('startup') || lower.includes('shutdown')) return 'Operations';
  if (lower.includes('tool') || lower.includes('equipment')) return 'Tools & Equipment';
  if (lower.includes('lubrication') || lower.includes('coolant')) return 'Fluids & Lubrication';
  if (lower.includes('procedure') || lower.includes('step')) return 'Procedures';
  return 'General';
}

function inferMaintenanceType(heading, content) {
  const text = `${heading} ${content}`.toLowerCase();
  if (text.includes('preventive') || text.includes('routine') || text.includes('scheduled')) return 'Preventive';
  if (text.includes('corrective') || text.includes('repair') || text.includes('fix')) return 'Corrective';
  if (text.includes('emergency') || text.includes('breakdown')) return 'Emergency';
  if (text.includes('predictive') || text.includes('condition')) return 'Predictive';
  return null;
}

function getFriendlyDocName(fileName) {
  if (!fileName) return 'Unknown Document';
  if (fileName.includes('SOP-001') || fileName.includes('Hydraulic')) return 'Hydraulic Press Maintenance SOP';
  if (fileName.includes('SOP-002') || fileName.includes('CNC')) return 'CNC Machine Maintenance SOP';
  if (fileName.includes('SOP-003') || fileName.includes('Conveyor')) return 'Conveyor Belt Maintenance SOP';
  return fileName.replace('.docx', '').replace(/_/g, ' ');
}
