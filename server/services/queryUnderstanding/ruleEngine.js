import {
  INTENTS, QUERY_TYPES, INTENT_PATTERNS,
  COMPONENT_DICTIONARY, MAINTENANCE_TYPES,
  SEVERITY_KEYWORDS, SHIFT_KEYWORDS, CONFIDENCE_THRESHOLD
} from './config.js';
import { getMachines } from '../dataService.js';

// Dynamic dictionaries built from data at startup
let machineNames = [];
let machineTypes = [];
let machineIds = [];
let failureCategories = [];

/**
 * Initialize rule engine with data from the loaded datasets
 * Called after data is loaded in server startup
 */
export function initRuleEngine() {
  const machines = getMachines();

  machineNames = machines.map(m => (m.Machine_Name || '').toLowerCase()).filter(Boolean);
  machineTypes = [...new Set(machines.map(m => (m.Machine_Type || '').toLowerCase()).filter(Boolean))];
  machineIds = machines.map(m => (m.Machine_ID || '').toLowerCase()).filter(Boolean);

  // Extract failure categories from logs would require importing logs — skip for now
  failureCategories = ['electrical', 'mechanical', 'hydraulic', 'planned'];

  console.log(`[Rule Engine] Initialized: ${machineNames.length} machines, ${machineTypes.length} types`);
}

/**
 * Fast deterministic query analysis without LLM
 * @param {string} query - User query
 * @param {Array} conversationHistory - Previous exchanges
 * @returns {{ intent, confidence, entities, queryType, ambiguous, enrichedQuery, retrievalConstraints }}
 */
export function analyzeQuery(query, conversationHistory = []) {
  const queryLower = query.toLowerCase().trim();
  const startTime = Date.now();

  // 1. Detect Intent
  const intentResult = detectIntent(queryLower);

  // 2. Extract Entities
  const entities = extractEntities(queryLower);

  // 3. Classify Query Type
  const queryType = classifyQueryType(queryLower, entities, conversationHistory);

  // 4. Detect Ambiguity
  const ambiguity = detectAmbiguity(queryLower, intentResult.intent, entities);

  // 5. Enrich Query
  const enrichedQuery = enrichQuery(queryLower, intentResult.intent, entities);

  // 6. Build Retrieval Constraints
  const retrievalConstraints = buildRetrievalConstraints(intentResult.intent, entities);

  // 7. Calculate final confidence
  let confidence = intentResult.confidence;
  // Boost confidence if entities are found
  if (entities.machines.length > 0 || entities.machineTypes.length > 0) confidence = Math.min(confidence + 0.05, 1.0);
  if (entities.components.length > 0) confidence = Math.min(confidence + 0.03, 1.0);
  // Reduce confidence for ambiguous queries
  if (ambiguity.ambiguous) confidence *= 0.7;

  return {
    intent: intentResult.intent,
    confidence: parseFloat(confidence.toFixed(3)),
    entities,
    queryType,
    ambiguous: ambiguity.ambiguous,
    clarificationRequired: ambiguity.clarificationRequired,
    clarificationMessage: ambiguity.clarificationMessage,
    clarificationOptions: ambiguity.clarificationOptions,
    enrichedQuery,
    retrievalConstraints,
    processingTimeMs: Date.now() - startTime,
    source: 'rule_engine'
  };
}

/**
 * Detect intent using keyword pattern matching
 */
function detectIntent(queryLower) {
  let bestIntent = INTENTS.GENERAL;
  let bestScore = 0;

  for (const [intent, config] of Object.entries(INTENT_PATTERNS)) {
    let score = 0;
    let matchCount = 0;

    for (const keyword of config.keywords) {
      if (queryLower.includes(keyword)) {
        // Longer keyword matches are more specific
        score += keyword.length * 0.1;
        matchCount++;
      }
    }

    if (matchCount > 0) {
      // Normalize by number of keywords and apply weight
      const normalizedScore = (score / config.keywords.length) * config.weight;
      const finalScore = Math.min(normalizedScore + (matchCount * 0.15), config.weight);

      if (finalScore > bestScore) {
        bestScore = finalScore;
        bestIntent = intent;
      }
    }
  }

  // Differentiate "how to maintain" (procedural) from "what maintenance was done" (history)
  if (bestIntent === INTENTS.SOP_LOOKUP || bestIntent === INTENTS.MAINTENANCE_HISTORY) {
    const historyIndicators = ['was done', 'has been', 'were', 'did', 'happened', 'last', 'recent', 'past', 'history', 'show me', 'list'];
    const proceduralIndicators = ['how to', 'how do', 'steps to', 'procedure for', 'guide to', 'instructions for'];

    const isHistory = historyIndicators.some(w => queryLower.includes(w));
    const isProcedural = proceduralIndicators.some(w => queryLower.includes(w));

    if (isHistory && !isProcedural) bestIntent = INTENTS.MAINTENANCE_HISTORY;
    if (isProcedural && !isHistory) bestIntent = INTENTS.SOP_LOOKUP;
  }

  return { intent: bestIntent, confidence: bestScore || 0.3 };
}

/**
 * Extract named entities from query
 */
function extractEntities(queryLower) {
  const entities = {
    machines: [],
    machineTypes: [],
    components: [],
    failureCategories: [],
    maintenanceType: null,
    severity: null,
    shift: null,
    dateRange: null,
    sopName: null
  };

  // Extract machine names
  for (const name of machineNames) {
    if (queryLower.includes(name)) {
      entities.machines.push(name);
    }
  }

  // Extract machine types (supports partial matches: "cnc" → "cnc machine")
  // Generic suffixes that shouldn't trigger a match on their own
  const genericTypeWords = new Set(['machine', 'system', 'press', 'unit', 'line', 'equipment']);

  for (const type of machineTypes) {
    if (queryLower.includes(type)) {
      entities.machineTypes.push(type);
    } else {
      // Check if a distinctive word from the machine type appears in the query
      // e.g., "cnc" matches "cnc machine", "conveyor" matches "conveyor system"
      const typeWords = type.split(/\s+/);
      // Strip punctuation from query words for matching
      const queryWords = queryLower.split(/\s+/).map(w => w.replace(/[^a-z0-9]/g, ''));
      const significantMatch = typeWords.some(tw =>
        tw.length >= 3 && !genericTypeWords.has(tw) &&
        queryWords.some(qw => qw === tw || qw === tw + 's')
      );
      if (significantMatch) {
        entities.machineTypes.push(type);
      }
    }
  }

  // Extract machine IDs (e.g., M001, M004)
  const idMatches = queryLower.match(/m\d{3}/gi);
  if (idMatches) {
    entities.machines.push(...idMatches.map(id => id.toUpperCase()));
  }

  // Extract components
  for (const comp of COMPONENT_DICTIONARY) {
    if (queryLower.includes(comp)) {
      entities.components.push(comp);
    }
  }

  // Extract failure categories
  for (const cat of failureCategories) {
    if (queryLower.includes(cat)) {
      entities.failureCategories.push(cat);
    }
  }

  // Extract maintenance type
  for (const type of MAINTENANCE_TYPES) {
    if (queryLower.includes(type)) {
      entities.maintenanceType = type;
      break;
    }
  }

  // Extract severity
  for (const sev of SEVERITY_KEYWORDS) {
    if (queryLower.includes(sev)) {
      entities.severity = sev;
      break;
    }
  }

  // Extract shift
  for (const shift of SHIFT_KEYWORDS) {
    if (queryLower.includes(shift)) {
      entities.shift = shift;
      break;
    }
  }

  // Detect SOP references
  if (queryLower.includes('sop-001') || queryLower.includes('hydraulic press sop')) {
    entities.sopName = 'SOP-001_Hydraulic_Press_Maintenance.docx';
  } else if (queryLower.includes('sop-002') || queryLower.includes('cnc sop') || queryLower.includes('cnc machine sop')) {
    entities.sopName = 'SOP-002_CNC_Machine_Maintenance.docx';
  } else if (queryLower.includes('sop-003') || queryLower.includes('conveyor sop') || queryLower.includes('conveyor belt sop')) {
    entities.sopName = 'SOP-003_Conveyor_Belt.docx';
  }

  // Date extraction (simple patterns)
  const dateMatch = queryLower.match(/(\d{4}-\d{2}-\d{2})/);
  if (dateMatch) {
    entities.dateRange = { start: dateMatch[1], end: dateMatch[1] };
  }
  if (queryLower.includes('this month')) {
    const now = new Date();
    entities.dateRange = {
      start: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`,
      end: now.toISOString().split('T')[0]
    };
  }
  if (queryLower.includes('last month')) {
    const now = new Date();
    const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0);
    entities.dateRange = {
      start: lastMonth.toISOString().split('T')[0],
      end: lastMonthEnd.toISOString().split('T')[0]
    };
  }

  return entities;
}

/**
 * Classify the query type
 */
function classifyQueryType(queryLower, entities, conversationHistory) {
  // Follow-up detection
  const followUpIndicators = ['it', 'that', 'this', 'them', 'those', 'the same', 'more about', 'tell me more', 'and also', 'what about'];
  if (conversationHistory.length > 0 && followUpIndicators.some(w => queryLower.startsWith(w) || queryLower.includes(w))) {
    return QUERY_TYPES.FOLLOW_UP;
  }

  // Multi-part detection
  if (queryLower.includes(' and ') && queryLower.split(' and ').length > 1) {
    const parts = queryLower.split(' and ');
    if (parts.every(p => p.trim().length > 10)) {
      return QUERY_TYPES.MULTI_PART;
    }
  }

  // Specific vs broad
  const hasSpecificEntity = entities.machines.length > 0 || entities.machineTypes.length > 0 || entities.sopName;
  if (hasSpecificEntity) return QUERY_TYPES.SPECIFIC;

  // Very short or vague queries
  if (queryLower.split(' ').length <= 3) return QUERY_TYPES.BROAD;

  return QUERY_TYPES.SPECIFIC;
}

/**
 * Detect ambiguity and generate clarification if needed
 */
function detectAmbiguity(queryLower, intent, entities) {
  const result = {
    ambiguous: false,
    clarificationRequired: false,
    clarificationMessage: null,
    clarificationOptions: []
  };

  // Ambiguous: SOP/procedural intent but no machine specified
  const proceduralIntents = [INTENTS.SOP_LOOKUP, INTENTS.TROUBLESHOOTING, INTENTS.EMERGENCY_PROCEDURE, INTENTS.STARTUP_SHUTDOWN, INTENTS.SAFETY, INTENTS.PREVENTIVE_MAINTENANCE];
  if (proceduralIntents.includes(intent) && entities.machines.length === 0 && entities.machineTypes.length === 0) {
    // Check if query is too vague
    const vagueQueries = ['show sop', 'show procedure', 'troubleshooting', 'maintenance procedure', 'show guide'];
    if (vagueQueries.some(v => queryLower.includes(v)) && queryLower.split(' ').length <= 4) {
      result.ambiguous = true;
      result.clarificationRequired = true;
      result.clarificationMessage = `I found procedures for multiple machines. Which one are you looking for?`;
      result.clarificationOptions = machineTypes.map(t => t.charAt(0).toUpperCase() + t.slice(1));
      return result;
    }
  }

  // Ambiguous: "it", "that machine" without conversation context
  const pronouns = ['it', 'that', 'this machine', 'that machine'];
  if (pronouns.some(p => queryLower === p || queryLower.startsWith(p + ' '))) {
    result.ambiguous = true;
    result.clarificationRequired = true;
    result.clarificationMessage = 'Which machine are you referring to?';
    result.clarificationOptions = machineTypes.map(t => t.charAt(0).toUpperCase() + t.slice(1));
  }

  return result;
}

/**
 * Enrich vague queries into richer internal search terms
 */
function enrichQuery(queryLower, intent, entities) {
  const enrichments = [];

  // Add machine type context
  if (entities.machineTypes.length > 0) {
    enrichments.push(...entities.machineTypes);
  }

  // Intent-specific enrichment
  switch (intent) {
    case INTENTS.TROUBLESHOOTING:
      enrichments.push('troubleshooting', 'problem', 'solution', 'corrective action', 'root cause');
      if (entities.components.length > 0) {
        enrichments.push(`${entities.components[0]} failure`, `${entities.components[0]} repair`);
      }
      break;
    case INTENTS.EMERGENCY_PROCEDURE:
      enrichments.push('emergency stop', 'LOTO', 'shutdown', 'safety');
      break;
    case INTENTS.PREVENTIVE_MAINTENANCE:
      enrichments.push('preventive', 'schedule', 'inspection', 'routine', 'frequency');
      break;
    case INTENTS.STARTUP_SHUTDOWN:
      enrichments.push('startup procedure', 'shutdown procedure', 'power on', 'power off');
      break;
    case INTENTS.SAFETY:
      enrichments.push('safety precautions', 'PPE', 'hazard', 'LOTO', 'interlock');
      break;
    case INTENTS.FAILURE_ANALYSIS:
      enrichments.push('failure', 'common', 'recurring', 'frequency', 'pattern');
      break;
    default:
      break;
  }

  if (enrichments.length === 0) return null;
  return `${queryLower} ${enrichments.join(' ')}`;
}

/**
 * Build structured retrieval constraints
 */
function buildRetrievalConstraints(intent, entities) {
  const constraints = {
    section: null,
    documentType: null,
    machineFilter: null,
    dateFilter: null
  };

  // Section constraint based on intent
  const sectionMap = {
    [INTENTS.TROUBLESHOOTING]: 'Troubleshooting',
    [INTENTS.EMERGENCY_PROCEDURE]: 'Emergency Stop Procedure',
    [INTENTS.STARTUP_SHUTDOWN]: 'Startup Procedure',
    [INTENTS.SAFETY]: 'Safety Precautions',
    [INTENTS.PREVENTIVE_MAINTENANCE]: 'Preventive Maintenance Schedule'
  };
  constraints.section = sectionMap[intent] || null;

  // Document type
  const sopIntents = [INTENTS.SOP_LOOKUP, INTENTS.TROUBLESHOOTING, INTENTS.EMERGENCY_PROCEDURE, INTENTS.STARTUP_SHUTDOWN, INTENTS.SAFETY, INTENTS.PREVENTIVE_MAINTENANCE];
  if (sopIntents.includes(intent)) {
    constraints.documentType = 'SOP';
  } else if (intent === INTENTS.MAINTENANCE_HISTORY || intent === INTENTS.FAILURE_ANALYSIS) {
    constraints.documentType = 'maintenance_logs';
  }

  // Machine filter
  if (entities.machines.length > 0) {
    constraints.machineFilter = entities.machines;
  } else if (entities.machineTypes.length > 0) {
    constraints.machineFilter = entities.machineTypes;
  }

  // Date filter
  if (entities.dateRange) {
    constraints.dateFilter = entities.dateRange;
  }

  return constraints;
}
