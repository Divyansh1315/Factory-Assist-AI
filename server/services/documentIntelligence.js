/**
 * Document Intelligence Service — Sprint 1
 * 
 * Generates AI-powered enhancements for document search results:
 * - AI Summary of search results
 * - Related search suggestions
 * - Enhanced metadata per result (confidence badge, reading time, AI description)
 * - AI Explanation for selected documents
 * - Related documents
 * - Follow-up questions
 * 
 * Does NOT modify the retrieval pipeline. Only enhances presentation.
 * All generation is done post-retrieval using the already-fetched results.
 */

// ─── AI Summary Generator ───────────────────────────────────────────────

/**
 * Generate an AI summary card for search results
 * @param {string} query - Original search query
 * @param {Array} results - Search results from documentAssistant
 * @returns {Object} AI summary object
 */
export function generateSearchSummary(query, results) {
  if (!results || results.length === 0) return null;

  // Group results by document
  const docGroups = {};
  for (const result of results) {
    const docName = getFriendlyDocName(result.fileName);
    if (!docGroups[docName]) {
      docGroups[docName] = { fileName: result.fileName, sections: [] };
    }
    docGroups[docName].sections.push(result.heading);
  }

  // Identify best match
  const bestMatch = results[0];
  const bestMatchDoc = getFriendlyDocName(bestMatch.fileName);
  const bestMatchSection = bestMatch.heading;

  // Build topic list from headings
  const topics = results.map(r => r.heading).filter(Boolean);

  // Build conversational summary
  const docCount = Object.keys(docGroups).length;
  const sectionCount = results.length;

  let summaryText = '';
  if (docCount === 1) {
    summaryText = `I found ${sectionCount} relevant section${sectionCount > 1 ? 's' : ''} in the **${bestMatchDoc}**.`;
  } else {
    summaryText = `I found ${sectionCount} relevant sections across ${docCount} documents.`;
  }

  // Build document breakdown
  const documents = Object.entries(docGroups).map(([name, info]) => ({
    name,
    fileName: info.fileName,
    sectionCount: info.sections.length,
    sections: info.sections
  }));

  return {
    text: summaryText,
    resultCount: sectionCount,
    documentCount: docCount,
    documents,
    topics,
    bestMatch: {
      document: bestMatchDoc,
      section: bestMatchSection,
      reason: generateMatchReason(query, bestMatch)
    }
  };
}

/**
 * Generate a reason why the best match was selected
 */
function generateMatchReason(query, result) {
  const heading = (result.heading || '').toLowerCase();
  const queryLower = query.toLowerCase();

  // Check for direct topic match
  const queryWords = queryLower.split(/\s+/).filter(w => w.length > 3);
  const headingWords = heading.split(/\s+/).filter(w => w.length > 3);
  const matchingWords = queryWords.filter(w => headingWords.some(hw => hw.includes(w)));

  if (matchingWords.length > 0) {
    return `The section heading directly matches your search for "${matchingWords.join(', ')}".`;
  }

  if (result.score > 0.8) {
    return 'This section has the highest semantic relevance to your query.';
  }

  return 'This section contains the most relevant content for your search.';
}

// ─── Related Search Suggestions ─────────────────────────────────────────

/**
 * Generate intelligent search suggestions based on results
 * @param {string} query - Original query
 * @param {Array} results - Search results
 * @returns {Array<{ text: string, icon: string }>}
 */
export function generateRelatedSuggestions(query, results) {
  if (!results || results.length === 0) return [];

  const suggestions = new Set();
  const queryLower = query.toLowerCase();

  // Extract topic-based suggestions from result headings
  for (const result of results) {
    const heading = result.heading || '';
    // Skip if heading is too similar to original query
    if (heading.toLowerCase() === queryLower) continue;
    if (heading.length > 5 && heading.length < 60) {
      suggestions.add(heading);
    }
  }

  // Add related topics based on detected machine type
  const machineTopics = getMachineRelatedTopics(query, results);
  machineTopics.forEach(t => suggestions.add(t));

  // Convert to objects with icons
  return [...suggestions].slice(0, 6).map(text => ({
    text,
    icon: getSuggestionIcon(text)
  }));
}

/**
 * Get related topics based on the machine type in the query/results
 */
function getMachineRelatedTopics(query, results) {
  const topics = [];
  const context = `${query} ${results.map(r => r.fileName).join(' ')}`.toLowerCase();

  if (context.includes('cnc')) {
    topics.push('Spindle Maintenance', 'Coolant System', 'Tool Change Procedure', 'CNC Calibration');
  } else if (context.includes('hydraulic')) {
    topics.push('Hydraulic Oil Change', 'Pressure Adjustment', 'Seal Replacement', 'Hydraulic Safety');
  } else if (context.includes('conveyor')) {
    topics.push('Belt Tension Adjustment', 'Roller Inspection', 'Speed Calibration', 'Conveyor Safety');
  }

  // Filter out topics that are too similar to existing results
  const existingHeadings = new Set(results.map(r => (r.heading || '').toLowerCase()));
  return topics.filter(t => !existingHeadings.has(t.toLowerCase()));
}

/**
 * Get icon for a suggestion based on keywords
 */
function getSuggestionIcon(text) {
  const lower = text.toLowerCase();
  if (lower.includes('emergency') || lower.includes('stop')) return '🚨';
  if (lower.includes('safety') || lower.includes('precaution')) return '⚠️';
  if (lower.includes('startup') || lower.includes('shutdown')) return '⚡';
  if (lower.includes('inspect') || lower.includes('check')) return '🔍';
  if (lower.includes('preventive') || lower.includes('schedule')) return '📅';
  if (lower.includes('troubleshoot') || lower.includes('repair')) return '🔧';
  if (lower.includes('tool') || lower.includes('equipment')) return '🛠';
  if (lower.includes('lubrication') || lower.includes('oil')) return '🛢';
  if (lower.includes('coolant')) return '💧';
  if (lower.includes('calibrat')) return '📐';
  return '📋';
}

// ─── Enhanced Result Metadata ───────────────────────────────────────────

/**
 * Enhance each search result with additional metadata for the UI
 * @param {Array} results - Raw search results
 * @param {string} query - Original query
 * @returns {Array} Enhanced results
 */
export function enhanceResults(results, query) {
  if (!results || results.length === 0) return [];

  const topScore = results[0]?.score || 1;

  return results.map((result, index) => ({
    ...result,
    // Confidence badge
    confidenceBadge: getConfidenceBadge(result.score, topScore),
    // Reading time estimate
    readingTime: estimateReadingTime(result.content),
    // AI-generated short description
    description: generateShortDescription(result),
    // Breadcrumb navigation
    breadcrumb: generateBreadcrumb(result),
    // Document metadata
    documentMeta: getDocumentMeta(result.fileName),
    // Rank position
    rank: index + 1
  }));
}

/**
 * Get confidence badge based on score
 */
function getConfidenceBadge(score, topScore) {
  const normalizedScore = topScore > 0 ? score / topScore : 0;

  if (normalizedScore >= 0.9) return { level: 'excellent', label: 'Excellent Match', color: 'green', icon: '🟢' };
  if (normalizedScore >= 0.7) return { level: 'good', label: 'Good Match', color: 'blue', icon: '🟡' };
  if (normalizedScore >= 0.5) return { level: 'medium', label: 'Medium Match', color: 'orange', icon: '🟠' };
  return { level: 'low', label: 'Low Match', color: 'red', icon: '🔴' };
}

/**
 * Estimate reading time in minutes
 */
function estimateReadingTime(content) {
  if (!content) return '< 1 min';
  const words = content.split(/\s+/).length;
  const minutes = Math.ceil(words / 200); // Average reading speed
  return minutes <= 1 ? '< 1 min' : `${minutes} min read`;
}

/**
 * Generate a brief description of the result
 */
function generateShortDescription(result) {
  const content = result.content || '';
  // Take the first meaningful sentence
  const sentences = content.split(/[.!?\n]/).filter(s => s.trim().length > 20);
  if (sentences.length > 0) {
    const firstSentence = sentences[0].trim();
    return firstSentence.length > 120 ? firstSentence.substring(0, 117) + '...' : firstSentence;
  }
  return content.substring(0, 120) + (content.length > 120 ? '...' : '');
}

/**
 * Generate breadcrumb trail for a result
 */
function generateBreadcrumb(result) {
  const parts = [];

  // Document name
  parts.push({
    label: getDocShortName(result.fileName),
    type: 'document'
  });

  // Section category (inferred from heading)
  const category = inferCategory(result.heading);
  if (category) {
    parts.push({ label: category, type: 'category' });
  }

  // Section heading
  parts.push({
    label: result.heading || 'Section',
    type: 'section'
  });

  return parts;
}

/**
 * Infer a category from section heading
 */
function inferCategory(heading) {
  if (!heading) return null;
  const lower = heading.toLowerCase();

  if (lower.includes('emergency') || lower.includes('safety')) return 'Safety & Emergency';
  if (lower.includes('preventive') || lower.includes('schedule') || lower.includes('inspection')) return 'Preventive Maintenance';
  if (lower.includes('troubleshoot') || lower.includes('diagnostic')) return 'Troubleshooting';
  if (lower.includes('startup') || lower.includes('shutdown')) return 'Operations';
  if (lower.includes('tool') || lower.includes('equipment')) return 'Tools & Equipment';
  if (lower.includes('lubrication') || lower.includes('coolant') || lower.includes('oil')) return 'Fluids & Lubrication';
  if (lower.includes('calibrat') || lower.includes('alignment')) return 'Calibration';
  return null;
}

/**
 * Get short document name for breadcrumb
 */
function getDocShortName(fileName) {
  if (!fileName) return 'Document';
  if (fileName.includes('SOP-001') || fileName.includes('Hydraulic')) return 'Hydraulic Press SOP';
  if (fileName.includes('SOP-002') || fileName.includes('CNC')) return 'CNC Machine SOP';
  if (fileName.includes('SOP-003') || fileName.includes('Conveyor')) return 'Conveyor Belt SOP';
  return fileName.replace('.docx', '').replace(/_/g, ' ');
}

/**
 * Get document metadata
 */
function getDocumentMeta(fileName) {
  const metaMap = {
    'SOP-001_Hydraulic_Press_Maintenance.docx': {
      sopNumber: 'SOP-001',
      type: 'Standard Operating Procedure',
      machine: 'Hydraulic Press',
      department: 'Maintenance',
      revision: '3.1',
      lastUpdated: '2024-11-15'
    },
    'SOP-002_CNC_Machine_Maintenance.docx': {
      sopNumber: 'SOP-002',
      type: 'Standard Operating Procedure',
      machine: 'CNC Machine',
      department: 'Maintenance',
      revision: '3.2',
      lastUpdated: '2024-12-01'
    },
    'SOP-003_Conveyor_Belt.docx': {
      sopNumber: 'SOP-003',
      type: 'Standard Operating Procedure',
      machine: 'Conveyor System',
      department: 'Maintenance',
      revision: '2.4',
      lastUpdated: '2024-10-20'
    }
  };

  return metaMap[fileName] || {
    sopNumber: 'N/A',
    type: 'Document',
    machine: 'Unknown',
    department: 'Maintenance',
    revision: '1.0',
    lastUpdated: 'N/A'
  };
}

// ─── AI Explanation ─────────────────────────────────────────────────────

/**
 * Generate an AI explanation for a selected document section
 * (Non-LLM version — based on content analysis)
 * @param {Object} result - Selected result
 * @returns {string} AI explanation text
 */
export function generateAIExplanation(result) {
  if (!result) return '';

  const heading = result.heading || '';
  const content = result.content || '';
  const docName = getFriendlyDocName(result.fileName);

  // Analyze content type
  const hasSteps = /\d+[\.\)]\s/.test(content);
  const hasBullets = /^[-•*]\s/m.test(content);
  const hasWarnings = /warning|caution|danger|safety|ppe|loto/i.test(content);

  let explanation = `This section from the **${docName}** covers "${heading}". `;

  if (hasSteps) {
    const stepCount = (content.match(/\d+[\.\)]\s/g) || []).length;
    explanation += `It contains a ${stepCount}-step procedure. `;
  }

  if (hasBullets) {
    explanation += `Key items are listed for quick reference. `;
  }

  if (hasWarnings) {
    explanation += `⚠️ This section includes safety-critical information that should be followed carefully. `;
  }

  // Content-specific context
  const lower = heading.toLowerCase();
  if (lower.includes('emergency')) {
    explanation += 'Follow these steps immediately during an emergency situation.';
  } else if (lower.includes('preventive')) {
    explanation += 'These activities should be performed on the scheduled frequency to prevent unplanned downtime.';
  } else if (lower.includes('troubleshoot')) {
    explanation += 'Use this guide to systematically diagnose and resolve the issue.';
  } else if (lower.includes('startup') || lower.includes('shutdown')) {
    explanation += 'Complete all steps in sequence to ensure safe machine operation.';
  } else if (lower.includes('tool') || lower.includes('equipment')) {
    explanation += 'Ensure all listed items are available before beginning the procedure.';
  } else {
    explanation += 'Review the content below for detailed instructions.';
  }

  return explanation;
}

// ─── Related Documents ──────────────────────────────────────────────────

/**
 * Generate related document suggestions
 * @param {Object} selectedResult - Currently selected result
 * @param {Array} allResults - All search results
 * @returns {Array} Related documents
 */
export function generateRelatedDocuments(selectedResult, allResults) {
  if (!selectedResult) return [];

  const related = [];
  const selectedFile = selectedResult.fileName;

  // Other sections from the same document
  const sameDocs = allResults.filter(r =>
    r.fileName === selectedFile && r.id !== selectedResult.id
  );
  for (const doc of sameDocs.slice(0, 2)) {
    related.push({
      type: 'same_document',
      label: doc.heading,
      fileName: doc.fileName,
      friendlyName: getFriendlyDocName(doc.fileName),
      icon: '📄'
    });
  }

  // Sections from other documents
  const otherDocs = allResults.filter(r => r.fileName !== selectedFile);
  for (const doc of otherDocs.slice(0, 2)) {
    related.push({
      type: 'related_document',
      label: `${doc.heading}`,
      fileName: doc.fileName,
      friendlyName: getFriendlyDocName(doc.fileName),
      icon: '📚'
    });
  }

  // Always suggest known related SOPs not in results
  const allSOPs = [
    { fileName: 'SOP-001_Hydraulic_Press_Maintenance.docx', name: 'Hydraulic Press SOP' },
    { fileName: 'SOP-002_CNC_Machine_Maintenance.docx', name: 'CNC Machine SOP' },
    { fileName: 'SOP-003_Conveyor_Belt.docx', name: 'Conveyor Belt SOP' }
  ];

  const resultFiles = new Set(allResults.map(r => r.fileName));
  const unmentioned = allSOPs.filter(s => !resultFiles.has(s.fileName));
  for (const sop of unmentioned.slice(0, 1)) {
    related.push({
      type: 'other_sop',
      label: sop.name,
      fileName: sop.fileName,
      friendlyName: sop.name,
      icon: '📘'
    });
  }

  return related.slice(0, 4);
}

// ─── Follow-up Questions ────────────────────────────────────────────────

/**
 * Generate contextual follow-up questions for the document page
 * @param {string} query - Original query
 * @param {Object} selectedResult - Selected result
 * @returns {Array<{ text: string, icon: string }>}
 */
export function generateDocFollowUps(query, selectedResult) {
  if (!selectedResult) return [];

  const heading = (selectedResult.heading || '').toLowerCase();
  const fileName = (selectedResult.fileName || '').toLowerCase();
  const followUps = [];

  // Machine-specific follow-ups
  let machine = '';
  if (fileName.includes('cnc')) machine = 'CNC Machine';
  else if (fileName.includes('hydraulic')) machine = 'Hydraulic Press';
  else if (fileName.includes('conveyor')) machine = 'Conveyor Belt';

  // Contextual questions based on current section
  if (heading.includes('emergency') || heading.includes('stop')) {
    followUps.push({ text: `Show startup procedure for ${machine}`, icon: '⚡' });
    followUps.push({ text: `Safety precautions for ${machine}`, icon: '⚠️' });
    followUps.push({ text: 'Explain Lock-Out/Tag-Out procedure', icon: '🔒' });
  } else if (heading.includes('preventive') || heading.includes('schedule')) {
    followUps.push({ text: `Show inspection checklist for ${machine}`, icon: '✅' });
    followUps.push({ text: `Required tools for maintenance`, icon: '🛠' });
    followUps.push({ text: `Troubleshooting guide for ${machine}`, icon: '🔧' });
  } else if (heading.includes('troubleshoot')) {
    followUps.push({ text: `Common failures on ${machine}`, icon: '📊' });
    followUps.push({ text: `Maintenance history for ${machine}`, icon: '📋' });
    followUps.push({ text: `Preventive maintenance schedule`, icon: '📅' });
  } else if (heading.includes('startup') || heading.includes('shutdown')) {
    followUps.push({ text: `Emergency stop procedure for ${machine}`, icon: '🚨' });
    followUps.push({ text: `Safety checks before startup`, icon: '⚠️' });
    followUps.push({ text: `Daily inspection checklist`, icon: '✅' });
  } else {
    followUps.push({ text: `Show full SOP for ${machine}`, icon: '📘' });
    followUps.push({ text: `Safety precautions for ${machine}`, icon: '⚠️' });
    followUps.push({ text: `Maintenance schedule for ${machine}`, icon: '📅' });
  }

  return followUps.slice(0, 3);
}

// ─── Utility ────────────────────────────────────────────────────────────

function getFriendlyDocName(fileName) {
  if (!fileName) return 'Unknown Document';
  if (fileName.includes('SOP-001') || fileName.includes('Hydraulic')) return 'Hydraulic Press Maintenance SOP';
  if (fileName.includes('SOP-002') || fileName.includes('CNC')) return 'CNC Machine Maintenance SOP';
  if (fileName.includes('SOP-003') || fileName.includes('Conveyor')) return 'Conveyor Belt Maintenance SOP';
  return fileName.replace('.docx', '').replace(/_/g, ' ');
}
