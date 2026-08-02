/**
 * Conversation State Manager — Enterprise Conversational RAG
 * 
 * Tracks the active context across multi-turn conversations:
 * - Active machine (name, ID, type, department)
 * - Active document/SOP
 * - Active failure/issue being discussed
 * - Time filters
 * - Conversation mode (machine investigation, SOP lookup, etc.)
 * 
 * Updated automatically after every user interaction.
 * Designed for in-memory session state; architecture supports Redis replacement.
 */

import { getMachines } from '../dataService.js';

/**
 * @typedef {Object} ConversationState
 * @property {Object|null} activeMachine - Currently discussed machine
 * @property {string|null} activeDocumentName - Currently referenced SOP/document
 * @property {string|null} activeFailure - Currently discussed failure/issue
 * @property {string|null} activeDepartment - Current department context
 * @property {string|null} timeWindow - Active time filter
 * @property {string} mode - Conversation mode
 * @property {Array} mentionedEntities - All entities mentioned in this session
 * @property {number} lastUpdated - Timestamp of last state update
 */

// Session state store (keyed by sessionId)
const stateStore = new Map();

/**
 * Get conversation state for a session (creates default if new)
 * @param {string} sessionId
 * @returns {ConversationState}
 */
export function getConversationState(sessionId) {
  if (!stateStore.has(sessionId)) {
    stateStore.set(sessionId, createDefaultState());
  }
  return stateStore.get(sessionId);
}

/**
 * Update conversation state based on the latest query context and response
 * Called AFTER every successful query processing
 * @param {string} sessionId
 * @param {Object} queryContext - From Query Understanding layer
 * @param {string} query - Original user query
 * @param {Object} responseData - Response metadata (machines found, docs referenced, etc.)
 */
export function updateConversationState(sessionId, queryContext, query, responseData = {}) {
  const state = getConversationState(sessionId);

  // 1. Update active machine from query entities or response
  const machineFromQuery = extractMachineFromContext(queryContext);
  if (machineFromQuery) {
    state.activeMachine = machineFromQuery;
    state.activeDepartment = machineFromQuery.department || state.activeDepartment;
    state.mode = 'machine_investigation';
  }

  // Also check response data for machine references
  if (responseData.machines && responseData.machines.length > 0 && !state.activeMachine) {
    const m = responseData.machines[0];
    state.activeMachine = {
      name: m.Machine_Name || m.name,
      id: m.Machine_ID || m.id,
      type: m.Machine_Type || m.type,
      department: m.Location || m.Department || null
    };
    state.mode = 'machine_investigation';
  }

  // 2. Update active document from query or response
  if (queryContext?.entities?.sopName) {
    state.activeDocumentName = queryContext.entities.sopName;
    state.mode = 'sop_investigation';
  }
  if (responseData.docResults && responseData.docResults.length > 0) {
    state.activeDocumentName = state.activeDocumentName || responseData.docResults[0].fileName;
  }

  // 3. Update active failure if query mentions failure-related terms
  const failureTerms = extractFailureContext(query);
  if (failureTerms) {
    state.activeFailure = failureTerms;
  }

  // 4. Update time window
  if (queryContext?.entities?.dateRange) {
    state.timeWindow = queryContext.entities.dateRange;
  }

  // 5. Track mentioned entities for context
  if (queryContext?.entities?.machines?.length > 0) {
    state.mentionedEntities.push(...queryContext.entities.machines);
  }
  if (queryContext?.entities?.machineTypes?.length > 0) {
    state.mentionedEntities.push(...queryContext.entities.machineTypes);
  }
  if (queryContext?.entities?.components?.length > 0) {
    state.mentionedEntities.push(...queryContext.entities.components);
  }
  // Keep only last 20 unique
  state.mentionedEntities = [...new Set(state.mentionedEntities)].slice(-20);

  // 6. Update mode based on intent
  if (queryContext?.intent) {
    state.mode = inferMode(queryContext.intent, state.mode);
  }

  state.lastUpdated = Date.now();
  stateStore.set(sessionId, state);

  return state;
}

/**
 * Clear conversation state for a session
 * @param {string} sessionId
 */
export function clearConversationState(sessionId) {
  stateStore.delete(sessionId);
}

/**
 * Get a summary of the active context (for debug/logging)
 * @param {string} sessionId
 * @returns {Object}
 */
export function getStateSummary(sessionId) {
  const state = getConversationState(sessionId);
  return {
    activeMachine: state.activeMachine?.name || null,
    activeMachineId: state.activeMachine?.id || null,
    activeDocument: state.activeDocumentName,
    activeFailure: state.activeFailure,
    mode: state.mode,
    hasContext: !!(state.activeMachine || state.activeDocumentName)
  };
}

// ─── Private Helpers ────────────────────────────────────────────────────

function createDefaultState() {
  return {
    activeMachine: null,
    activeDocumentName: null,
    activeFailure: null,
    activeDepartment: null,
    timeWindow: null,
    mode: 'general',
    mentionedEntities: [],
    lastUpdated: Date.now()
  };
}

/**
 * Extract machine info from query context entities
 */
function extractMachineFromContext(queryContext) {
  if (!queryContext?.entities) return null;

  const machines = getMachines();

  // Try exact machine name match
  if (queryContext.entities.machines?.length > 0) {
    const matchName = queryContext.entities.machines[0].toLowerCase();
    const found = machines.find(m =>
      (m.Machine_Name || '').toLowerCase() === matchName ||
      (m.Machine_Name || '').toLowerCase().includes(matchName)
    );
    if (found) {
      return {
        name: found.Machine_Name,
        id: found.Machine_ID,
        type: found.Machine_Type,
        department: found.Location
      };
    }
  }

  // Try machine type match
  if (queryContext.entities.machineTypes?.length > 0) {
    const matchType = queryContext.entities.machineTypes[0].toLowerCase();
    const found = machines.find(m =>
      (m.Machine_Type || '').toLowerCase().includes(matchType)
    );
    if (found) {
      return {
        name: found.Machine_Name,
        id: found.Machine_ID,
        type: found.Machine_Type,
        department: found.Location
      };
    }
  }

  return null;
}

/**
 * Extract failure/issue context from query text
 */
function extractFailureContext(query) {
  const lower = query.toLowerCase();
  const failurePatterns = [
    /(?:bearing|motor|pump|seal|valve|belt|gear|sensor|relay)\s*(?:failure|issue|problem)/i,
    /(?:electrical|mechanical|hydraulic)\s*(?:failure|fault|issue)/i,
    /(?:failure|issue|problem|fault|breakdown)\s*(?:on|with|in|for)/i
  ];

  for (const pattern of failurePatterns) {
    const match = lower.match(pattern);
    if (match) return match[0];
  }

  return null;
}

/**
 * Infer conversation mode from intent
 */
function inferMode(intent, currentMode) {
  const modeMap = {
    'machine_status': 'machine_investigation',
    'maintenance_history': 'machine_investigation',
    'failure_analysis': 'failure_investigation',
    'troubleshooting': 'failure_investigation',
    'sop_lookup': 'sop_investigation',
    'emergency_procedure': 'sop_investigation',
    'startup_shutdown': 'sop_investigation',
    'safety': 'sop_investigation',
    'preventive_maintenance': 'maintenance_planning',
    'recommendation': 'maintenance_planning',
    'statistics': 'analytics',
    'general': currentMode // Keep current mode for general queries
  };

  return modeMap[intent] || currentMode;
}
