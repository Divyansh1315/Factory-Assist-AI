/**
 * Entity Resolver + Context-Aware Query Rewriter
 * 
 * Resolves pronouns and ambiguous references using conversation state,
 * then rewrites follow-up queries into complete, self-contained retrieval queries.
 * 
 * Example:
 *   State: activeMachine = "CNC Machine 01"
 *   User: "Any open issues?"
 *   Rewritten: "Show open maintenance issues for CNC Machine"
 * 
 *   User: "What caused it?"
 *   Rewritten: "What caused the latest failure on CNC Machine?"
 * 
 * The rewritten query is used ONLY for retrieval. The user never sees it.
 */

/**
 * Pronoun and reference patterns that indicate a follow-up
 */
const PRONOUN_PATTERNS = [
  /\b(it|its|it's)\b/i,
  /\b(this|that|these|those)\b/i,
  /\b(them|they|their)\b/i,
  /\b(the machine|this machine|that machine)\b/i,
  /\b(the same|same one|the one)\b/i,
  /\b(the sop|its sop|the procedure)\b/i,
  /\b(the report|the issue|the failure|the problem)\b/i,
  /\b(here|there)\b/i
];

/**
 * Short queries that are almost certainly follow-ups when state exists
 */
const IMPLICIT_FOLLOWUP_PATTERNS = [
  /^(show|tell|give|list|get|find|what about|how about)\s+(me\s+)?(the\s+)?/i,
  /^(any|are there|is there|how many)\s+/i,
  /^(open|pending|recent|latest|last|common|frequent)/i,
  /^(maintenance|failures?|issues?|problems?|downtime)/i,
  /^(sop|procedure|checklist|schedule|history|report)/i,
  /^(compare|versus|vs|difference)/i,
  /^(why|when|how often|how long|what caused)/i
];

/**
 * Determine if a query needs rewriting based on conversation state
 * @param {string} query - User's raw query
 * @param {Object} state - Conversation state from stateManager
 * @param {Array} conversationHistory - Previous exchanges
 * @returns {boolean}
 */
export function needsRewriting(query, state, conversationHistory = []) {
  // No state context = nothing to resolve
  if (!state.activeMachine && !state.activeDocumentName && !state.activeFailure) {
    return false;
  }

  // No conversation history = first message, no rewriting
  if (conversationHistory.length === 0) return false;

  const lower = query.toLowerCase().trim();

  // Check for pronouns/references
  if (PRONOUN_PATTERNS.some(p => p.test(lower))) return true;

  // Check for implicit follow-ups (short queries without explicit machine/doc reference)
  if (IMPLICIT_FOLLOWUP_PATTERNS.some(p => p.test(lower))) {
    // Only rewrite if the query doesn't already contain a machine name
    const hasMachineRef = /cnc|hydraulic|conveyor|press|belt/i.test(lower);
    if (!hasMachineRef) return true;
  }

  // Very short query (< 6 words) with active context = likely follow-up
  if (lower.split(/\s+/).length <= 5 && state.activeMachine) {
    const hasMachineRef = /cnc|hydraulic|conveyor|press|belt/i.test(lower);
    if (!hasMachineRef) return true;
  }

  return false;
}

/**
 * Rewrite a query by resolving entities from conversation state
 * @param {string} query - User's raw query
 * @param {Object} state - Conversation state
 * @param {Array} conversationHistory - Previous exchanges
 * @returns {{ rewrittenQuery: string, wasRewritten: boolean, resolution: string }}
 */
export function rewriteQuery(query, state, conversationHistory = []) {
  if (!needsRewriting(query, state, conversationHistory)) {
    return { rewrittenQuery: query, wasRewritten: false, resolution: null };
  }

  const lower = query.toLowerCase().trim();
  let rewritten = query;
  let resolution = null;

  // Determine what entity to inject
  const machineContext = state.activeMachine
    ? (state.activeMachine.type || state.activeMachine.name || '')
    : '';
  const docContext = state.activeDocumentName || '';
  const failureContext = state.activeFailure || '';

  // Strategy 1: Replace pronouns with the active entity
  if (/\b(it|its|it's)\b/i.test(lower)) {
    if (state.activeMachine) {
      rewritten = query.replace(/\b(it|its|it's)\b/gi, machineContext);
      resolution = `Resolved "it" → "${machineContext}"`;
    } else if (docContext) {
      rewritten = query.replace(/\b(it|its|it's)\b/gi, docContext);
      resolution = `Resolved "it" → "${docContext}"`;
    }
  }
  // Strategy 2: Replace "this/that machine" with specific machine
  else if (/\b(this machine|that machine|the machine)\b/i.test(lower)) {
    if (machineContext) {
      rewritten = query.replace(/\b(this|that|the)\s+machine\b/gi, machineContext);
      resolution = `Resolved "the machine" → "${machineContext}"`;
    }
  }
  // Strategy 3: Replace "the SOP/procedure" with specific document
  else if (/\b(the sop|its sop|the procedure|this procedure)\b/i.test(lower)) {
    if (docContext) {
      rewritten = query.replace(/\b(the|its|this)\s+(sop|procedure)\b/gi, docContext);
      resolution = `Resolved "the SOP" → "${docContext}"`;
    }
  }
  // Strategy 4: Replace "the failure/issue/problem" with specific failure
  else if (/\b(the failure|the issue|the problem|that issue)\b/i.test(lower)) {
    if (failureContext) {
      rewritten = query.replace(/\b(the|that)\s+(failure|issue|problem)\b/gi, failureContext);
      resolution = `Resolved "the failure" → "${failureContext}"`;
    } else if (machineContext) {
      rewritten = query.replace(/\b(the|that)\s+(failure|issue|problem)\b/gi, `failure on ${machineContext}`);
      resolution = `Resolved with machine context: "${machineContext}"`;
    }
  }
  // Strategy 5: Implicit follow-up — append machine context to the query
  else if (machineContext && !lower.includes(machineContext.toLowerCase())) {
    rewritten = appendMachineContext(query, machineContext, state);
    resolution = `Appended context: "${machineContext}"`;
  }

  // Clean up double spaces
  rewritten = rewritten.replace(/\s{2,}/g, ' ').trim();

  // If rewrite didn't change anything meaningful, try context append
  if (rewritten.toLowerCase() === query.toLowerCase() && machineContext) {
    rewritten = appendMachineContext(query, machineContext, state);
    resolution = `Appended context: "${machineContext}"`;
  }

  const wasRewritten = rewritten.toLowerCase() !== query.toLowerCase();

  return {
    rewrittenQuery: wasRewritten ? rewritten : query,
    wasRewritten,
    resolution
  };
}

/**
 * Append machine/context to a query intelligently
 */
function appendMachineContext(query, machineContext, state) {
  const lower = query.toLowerCase().trim();

  // If query starts with a question word, insert context naturally
  if (/^(what|show|list|any|are there|how many|get|find)\b/i.test(lower)) {
    // "Any open issues?" → "Any open issues for CNC Machine?"
    // "Show maintenance history" → "Show maintenance history for CNC Machine"
    if (query.endsWith('?')) {
      return query.slice(0, -1) + ` for ${machineContext}?`;
    }
    return `${query} for ${machineContext}`;
  }

  if (/^(why|when|how|what caused)\b/i.test(lower)) {
    // "Why did it fail?" → "Why did CNC Machine fail?"
    return `${query} (context: ${machineContext})`;
  }

  // Default: append "for [machine]"
  return `${query} for ${machineContext}`;
}

/**
 * Get a human-readable explanation of what was resolved (for debug mode)
 * @param {string} original - Original query
 * @param {string} rewritten - Rewritten query
 * @param {Object} state - Conversation state
 * @returns {Object}
 */
export function getResolutionExplanation(original, rewritten, state) {
  return {
    original,
    rewritten,
    activeMachine: state.activeMachine?.name || null,
    activeDocument: state.activeDocumentName || null,
    activeFailure: state.activeFailure || null,
    mode: state.mode
  };
}
