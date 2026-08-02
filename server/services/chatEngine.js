import { v4 as uuidv4 } from 'uuid';
import { QUERY_LIMITS } from '../models.js';
import { getMachines, getMaintenanceLogs, getRecentLogs } from './dataService.js';
import { searchDocuments } from './documentAssistant.js';
import { understandQuery, INTENTS } from './queryUnderstanding/index.js';
import { orchestrateResponse } from './promptOrchestrator/index.js';
import { composeAnswer } from './promptOrchestrator/answerComposer.js';
import { vectorRetrieve, isVectorRagReady } from './vectorRag/index.js';
import { rerank } from './reranker/index.js';
import { compressContext } from './contextCompressor/index.js';
import { generateIntelligentResponse, isAnswerIntelligenceEnabled } from './answerIntelligence/index.js';
import { getConversationState, updateConversationState, clearConversationState as clearConvState } from './conversation/stateManager.js';
import { rewriteQuery } from './conversation/queryRewriter.js';

// In-memory session storage
const sessions = new Map();

/**
 * Get or create a session
 * @param {string} sessionId - Session identifier
 * @returns {Object} Session object with context array
 */
function getSession(sessionId) {
  if (!sessions.has(sessionId)) {
    sessions.set(sessionId, { context: [] });
  }
  return sessions.get(sessionId);
}

/**
 * Add an exchange to session context (bounded to MAX_CONVERSATION_CONTEXT)
 * @param {string} sessionId - Session identifier
 * @param {Object} exchange - { query, answer }
 */
function addToContext(sessionId, exchange) {
  const session = getSession(sessionId);
  session.context.push(exchange);

  // Evict oldest if exceeding max
  if (session.context.length > QUERY_LIMITS.MAX_CONVERSATION_CONTEXT) {
    session.context = session.context.slice(-QUERY_LIMITS.MAX_CONVERSATION_CONTEXT);
  }
}

/**
 * Get conversation context for a session
 * @param {string} sessionId - Session identifier
 * @returns {Array} Previous exchanges
 */
export function getConversationContext(sessionId) {
  const session = getSession(sessionId);
  return session.context;
}

/**
 * Clear a session's context
 * @param {string} sessionId - Session identifier
 */
export function clearSession(sessionId) {
  sessions.delete(sessionId);
  clearConvState(sessionId);
}

/**
 * Detect if a query is about a specific machine
 * @param {string} query - User query
 * @returns {Object|null} Matched machine or null
 */
function detectMachineQuery(query) {
  const machines = getMachines();
  const queryLower = query.toLowerCase();

  // First pass: exact name match (e.g., "Hydraulic Press 01")
  for (const machine of machines) {
    const name = (machine.Machine_Name || machine.machine_name || machine.name || machine.Name || '').toLowerCase();
    if (name && queryLower.includes(name)) {
      return machine;
    }
  }

  // Second pass: match by machine type (e.g., "CNC machine", "hydraulic press")
  for (const machine of machines) {
    const type = (machine.Machine_Type || machine.machine_type || machine.type || machine.Type || '').toLowerCase();
    if (type && type.length > 3 && queryLower.includes(type)) {
      return machine;
    }
  }

  // Third pass: match by machine ID
  for (const machine of machines) {
    const id = String(machine.Machine_ID || machine.machine_id || machine.id || machine.ID || '').toLowerCase();
    if (id && queryLower.includes(id)) {
      return machine;
    }
  }

  return null;
}

/**
 * Detect ALL machines matching a query (by type or name)
 * @param {string} query - User query
 * @returns {Array} All matching machines
 */
function detectAllMatchingMachines(query) {
  const machines = getMachines();
  const queryLower = query.toLowerCase();

  // Check if query matches a machine type (generic: "the hydraulic press", "CNC machine")
  const matchedByType = machines.filter(m => {
    const type = (m.Machine_Type || '').toLowerCase();
    return type && type.length > 3 && queryLower.includes(type);
  });

  if (matchedByType.length > 1) {
    // Check if a specific name is mentioned (e.g., "Hydraulic Press 01")
    const specificMatch = machines.find(m => {
      const name = (m.Machine_Name || '').toLowerCase();
      return name && queryLower.includes(name);
    });
    // If specific name found, return just that one; otherwise return all of the type
    if (specificMatch) return [specificMatch];
    return matchedByType;
  }

  return matchedByType;
}

/**
 * Generate a mock AI response based on context
 * This is used when AWS Bedrock is not configured
 * @param {string} query - User query
 * @param {Object} context - Gathered context data
 * @returns {Object} Generated response with answer and citations
 */
function generateMockResponse(query, context) {
  const { machine, logs, docResults, sessionContext } = context;
  let answer = '';
  const citations = [];

  // Machine-specific query
  if (machine) {
    const machineType = machine.Machine_Type || '';
    const status = machine.Status || 'Unknown';
    const location = machine.Location || '';

    // Check if we matched multiple machines of the same type
    const allMatches = detectAllMatchingMachines(query);
    const isMultipleMachines = allMatches.length > 1;

    if (logs.length > 0) {
      if (isMultipleMachines) {
        answer = `Here's the maintenance history for all **${machineType}** machines (${allMatches.length} machines: ${allMatches.map(m => m.Machine_Name).join(', ')}):\n\n`;
        answer += `Total: **${logs.length} maintenance record(s)** across all ${machineType} machines.\n\n`;
      } else {
        const machineName = machine.Machine_Name || machine.Machine_ID;
        answer = `Here's what I found about **${machineName}** (${machineType}, Status: ${status}, Location: ${location}):\n\n`;
        answer += `This machine has **${logs.length} maintenance record(s)**.\n\n`;
      }

      answer += `**Maintenance history:**\n`;
      logs.forEach((log, i) => {
        const date = log.Date || log.date || 'unknown';
        const type = log.Maintenance_Type || 'N/A';
        const issue = log.Issue || '';
        const duration = log.Repair_Duration_Hours || log.Downtime_Hours || 'N/A';
        const severity = log.Severity || '';
        const rootCause = log.Root_Cause || '';
        const recommendation = log.AI_Recommendation || '';
        const machineName = log._machineName || '';

        if (isMultipleMachines) {
          answer += `${i + 1}. **${date}** [${machineName}] — ${issue} (${type}, ${severity} severity, ${duration}h repair)\n`;
        } else {
          answer += `${i + 1}. **${date}** — ${issue} (${type}, ${severity} severity, ${duration}h repair)\n`;
        }
        if (rootCause) answer += `   Root cause: ${rootCause}\n`;
        if (recommendation) answer += `   Recommendation: ${recommendation}\n`;
      });

      citations.push({
        source: 'maintenance_logs.xlsx',
        excerpt: isMultipleMachines
          ? `${logs.length} records across ${allMatches.length} ${machineType} machines`
          : `${machine.Machine_Name} - ${logs.length} maintenance records`,
        section: 'Maintenance History'
      });
    } else {
      const machineName = machine.Machine_Name || machine.Machine_ID;
      answer = `I found **${machineName}** (${machineType}) in the system.\n\n`;
      answer += `- Status: ${status}\n- Location: ${location}\n- Manufacturer: ${machine.Manufacturer || 'N/A'}\n\n`;
      answer += `No maintenance records are available for this machine.`;
      citations.push({
        source: 'machines.xlsx',
        excerpt: `${machineName} - Status: ${status}`,
        section: 'Machine Inventory'
      });
    }
  }
  // Document search results (e.g., "how to maintain...")
  else if (docResults.length > 0) {
    // Format professionally — merge into one coherent answer
    const primaryDoc = docResults[0];
    const fileName = primaryDoc.fileName.replace('.docx', '').replace(/_/g, ' ');

    answer = `## ${primaryDoc.heading}\n`;
    answer += `*Source: ${fileName}*\n\n`;
    answer += `${primaryDoc.content}\n`;

    // Include additional relevant sections from the same document
    for (let i = 1; i < docResults.length; i++) {
      const result = docResults[i];
      if (result.content.length > 80) {
        answer += `\n---\n\n### ${result.heading}\n`;
        answer += `${result.content}\n`;
      }
    }

    docResults.forEach(result => {
      citations.push({
        source: result.fileName,
        excerpt: result.heading,
        section: result.heading
      });
    });
  }
  // General query with no specific match
  else {
    const queryLower = query.toLowerCase();

    if (queryLower.includes('how many') || queryLower.includes('total') || queryLower.includes('count') || queryLower.includes('status')) {
      const machines = getMachines();
      const allLogs = getMaintenanceLogs();
      const running = machines.filter(m => (m.Status || '').toLowerCase() === 'running').length;
      const maintenance = machines.filter(m => (m.Status || '').toLowerCase() === 'maintenance').length;
      const stopped = machines.filter(m => (m.Status || '').toLowerCase() === 'stopped').length;

      answer = `Here are the current factory statistics:\n\n`;
      answer += `**Machines:** ${machines.length} total\n`;
      answer += `- ✅ Running: ${running}\n`;
      answer += `- 🔧 Maintenance: ${maintenance}\n`;
      answer += `- ❌ Stopped: ${stopped}\n\n`;
      answer += `**Maintenance Events:** ${allLogs.length} total records\n`;

      citations.push({
        source: 'machines.xlsx / maintenance_logs.xlsx',
        excerpt: `${machines.length} machines, ${allLogs.length} maintenance events`,
        section: 'System Statistics'
      });
    } else if (queryLower.includes('common') || queryLower.includes('frequent') || queryLower.includes('failure') || queryLower.includes('issue')) {
      const allLogs = getMaintenanceLogs();
      // Count failure categories
      const categories = {};
      allLogs.forEach(log => {
        const cat = log.Failure_Category || log.Issue || 'Unknown';
        categories[cat] = (categories[cat] || 0) + 1;
      });
      const sorted = Object.entries(categories).sort((a, b) => b[1] - a[1]);

      answer = `Here are the most common failure types:\n\n`;
      sorted.slice(0, 5).forEach(([cat, count], i) => {
        answer += `${i + 1}. **${cat}** — ${count} occurrences\n`;
      });

      citations.push({
        source: 'maintenance_logs.xlsx',
        excerpt: `Top failure categories from ${allLogs.length} logs`,
        section: 'Failure Analysis'
      });
    } else if (queryLower.includes('maintenance') || queryLower.includes('repair') || queryLower.includes('fix') || queryLower.includes('downtime')) {
      const allLogs = getMaintenanceLogs();
      const avgRepair = allLogs.reduce((sum, l) => sum + (parseFloat(l.Repair_Duration_Hours || l.Downtime_Hours || 0)), 0) / (allLogs.length || 1);

      answer = `Here's a maintenance overview:\n\n`;
      answer += `- **Total maintenance events:** ${allLogs.length}\n`;
      answer += `- **Average repair duration:** ${avgRepair.toFixed(1)} hours\n\n`;
      answer += `Would you like details about a specific machine? Try asking "Tell me about CNC Machine 01" or "What issues does the Hydraulic Press have?"`;

      citations.push({
        source: 'maintenance_logs.xlsx',
        excerpt: `${allLogs.length} total events, avg ${avgRepair.toFixed(1)}h repair`,
        section: 'Maintenance Overview'
      });
    } else {
      answer = `I can help you with maintenance questions! Try asking:\n\n`;
      answer += `- "Tell me about CNC Machine 01"\n`;
      answer += `- "What are the common failures?"\n`;
      answer += `- "How to maintain the Hydraulic Press?"\n`;
      answer += `- "How many machines are operational?"\n`;
      answer += `- "What is the average downtime?"\n`;
      answer += `- "Show maintenance history for Conveyor System"`;
    }
  }

  return { answer, citations };
}

/**
 * Process a user query and return an AI response
 * Uses Amazon Bedrock with RAG (retrieval-augmented generation) if available,
 * falls back to mock responses
 * @param {string} query - User's natural language question
 * @param {string} [sessionId] - Session identifier (auto-generated if not provided)
 * @returns {Promise<Object>} ChatResponse with answer, citations, and sessionId
 */
export async function processQuery(query, sessionId = null) {
  if (!sessionId) {
    sessionId = uuidv4();
  }

  const sessionContext = getConversationContext(sessionId);

  // ═══════════════════════════════════════════════════════════════
  // CONVERSATIONAL CONTEXT — Entity Resolution & Query Rewriting
  // Resolves pronouns ("it", "this machine") and rewrites follow-up
  // queries into complete self-contained retrieval queries
  // ═══════════════════════════════════════════════════════════════
  const convState = getConversationState(sessionId);
  const { rewrittenQuery, wasRewritten, resolution } = rewriteQuery(query, convState, sessionContext);
  const effectiveQuery = wasRewritten ? rewrittenQuery : query;

  if (wasRewritten) {
    console.log(`[Query Rewriter] "${query}" → "${rewrittenQuery}" (${resolution})`);
  }

  // ═══════════════════════════════════════════════════════════════
  // QUERY UNDERSTANDING LAYER (Phase 2)
  // Runs before retrieval to understand intent and entities
  // Uses the REWRITTEN query for better entity extraction
  // ═══════════════════════════════════════════════════════════════
  const queryContext = await understandQuery(effectiveQuery, sessionContext);

  // If clarification is required, return early with clarification prompt
  if (queryContext.clarificationRequired) {
    const clarificationAnswer = `${queryContext.clarificationMessage}\n\n${queryContext.clarificationOptions.map(opt => `• ${opt}`).join('\n')}`;
    addToContext(sessionId, { query, answer: clarificationAnswer });
    return {
      answer: clarificationAnswer,
      citations: [],
      sessionId,
      queryContext // Expose for debugging
    };
  }

  // Use Query Understanding results to guide retrieval
  const procedural = [INTENTS.SOP_LOOKUP, INTENTS.EMERGENCY_PROCEDURE, INTENTS.STARTUP_SHUTDOWN, INTENTS.SAFETY, INTENTS.PREVENTIVE_MAINTENANCE, INTENTS.TROUBLESHOOTING, INTENTS.CHECKLIST_GENERATION].includes(queryContext.intent);

  // Use enriched query for document search if available
  // Priority: enrichedQuery (intent-enhanced) > rewrittenQuery (context-resolved) > original
  const searchQuery = queryContext.enrichedQuery || effectiveQuery;
  const topK = procedural ? 5 : 3;

  // RAG Retrieval — Primary: Vector search (FAISS + Titan embeddings)
  //                 Fallback: Keyword hybrid search
  let docResults = null;

  if (isVectorRagReady()) {
    const vectorChunks = await vectorRetrieve(searchQuery, topK * 2, queryContext);
    if (vectorChunks && vectorChunks.length > 0) {
      // Feed vector results through the same reranker + compressor
      const reranked = rerank(vectorChunks, queryContext);
      docResults = compressContext(reranked && reranked.length > 0 ? reranked : vectorChunks, queryContext);
      console.log(`[Retrieval] Vector RAG: ${vectorChunks.length} retrieved → ${docResults.length} final`);
    }
  }

  // Fallback to keyword hybrid search if vector retrieval unavailable/empty
  if (!docResults || docResults.length === 0) {
    docResults = searchDocuments(searchQuery, topK, queryContext);
    console.log(`[Retrieval] Keyword fallback: ${docResults.length} results`);
  }

  // ═══════════════════════════════════════════════════════════════
  // POST-RETRIEVAL FILTERING
  // When query specifies a machine type, hard-filter results from
  // other machines' SOP documents to prevent cross-document answers
  // ═══════════════════════════════════════════════════════════════
  if (docResults && docResults.length > 1 && queryContext.entities?.machineTypes?.length > 0) {
    const queryMachineTypes = queryContext.entities.machineTypes.map(t => t.toLowerCase());
    const machineFileMap = {
      'cnc': 'sop-002',
      'cnc machine': 'sop-002',
      'hydraulic': 'sop-001',
      'hydraulic press': 'sop-001',
      'conveyor': 'sop-003',
      'conveyor belt': 'sop-003',
      'conveyor system': 'sop-003'
    };

    // Determine which SOP files are relevant for the queried machine type
    const relevantFiles = new Set();
    for (const machineType of queryMachineTypes) {
      for (const [keyword, sopFile] of Object.entries(machineFileMap)) {
        if (machineType.includes(keyword) || keyword.includes(machineType)) {
          relevantFiles.add(sopFile);
        }
      }
    }

    if (relevantFiles.size > 0) {
      const filtered = docResults.filter(doc => {
        const fileName = (doc.fileName || '').toLowerCase();
        // Keep if matches a relevant SOP file
        for (const sopFile of relevantFiles) {
          if (fileName.includes(sopFile)) return true;
        }
        // Keep if not from any known SOP (e.g., general docs)
        const isFromKnownSOP = ['sop-001', 'sop-002', 'sop-003'].some(s => fileName.includes(s));
        return !isFromKnownSOP;
      });

      if (filtered.length > 0) {
        console.log(`[Post-Retrieval Filter] ${docResults.length} → ${filtered.length} (removed ${docResults.length - filtered.length} cross-document results)`);
        docResults = filtered;
      }
    }
  }

  // Detect machine context (use effective query for follow-ups)
  const machine = detectMachineQuery(effectiveQuery) || detectMachineQuery(query);
  const allMatchingMachines = detectAllMatchingMachines(effectiveQuery).length > 0
    ? detectAllMatchingMachines(effectiveQuery)
    : detectAllMatchingMachines(query);
  const machineId = machine ? String(machine.Machine_ID || machine.id || '') : null;

  // Get logs for ALL matching machines (not just one)
  let logs = [];
  if (allMatchingMachines.length > 0) {
    for (const m of allMatchingMachines) {
      const mId = String(m.Machine_ID || m.id || '');
      const machineLogs = getRecentLogs(mId);
      logs = logs.concat(machineLogs.map(l => ({ ...l, _machineName: m.Machine_Name || mId })));
    }
    // Sort all combined logs by date descending
    logs.sort((a, b) => new Date(b.Date || 0) - new Date(a.Date || 0));
  } else if (machineId) {
    logs = getRecentLogs(machineId);
  }

  let answer = '';
  let citations = [];
  let followUps = [];
  let confidence = null;
  let actions = [];
  let responseMetadata = null;
  let debugData = null;

  try {
    const allMachines = getMachines();
    const allLogs = getMaintenanceLogs();
    const machinesList = allMatchingMachines.length > 0 ? allMatchingMachines : (machine ? [machine] : []);

    // ═══════════════════════════════════════════════════════════════
    // ANSWER INTELLIGENCE ENGINE (Phase 9)
    // Enterprise-grade response pipeline: Evidence → Conflicts →
    // Template → Compose → Validate → Enrich
    // Falls back to Phase 3 orchestrator if disabled or on error
    // ═══════════════════════════════════════════════════════════════
    if (isAnswerIntelligenceEnabled() && docResults.length > 0) {
      const intelligentResult = await generateIntelligentResponse({
        queryContext,
        docResults,
        machines: machinesList,
        logs,
        stats: { totalMachines: allMachines.length, totalLogs: allLogs.length },
        conversationHistory: sessionContext,
        debugOptions: {} // Can be populated from request headers/params
      });

      if (intelligentResult.answer) {
        answer = intelligentResult.answer;
        citations = intelligentResult.citations;
        followUps = intelligentResult.followUps || [];
        confidence = intelligentResult.confidence || null;
        actions = intelligentResult.actions || [];
        responseMetadata = intelligentResult.metadata || null;
        debugData = intelligentResult.debug || null;
      } else {
        // Answer Intelligence returned null answer — use fallback
        console.log('[Answer Intelligence] Returned null, falling back to Phase 3 orchestrator');
        const result = await orchestrateResponse({
          queryContext,
          docResults,
          machines: machinesList,
          logs,
          stats: { totalMachines: allMachines.length, totalLogs: allLogs.length },
          conversationHistory: sessionContext
        });
        answer = result.answer;
        citations = result.citations;
      }
    } else {
      // ═══════════════════════════════════════════════════════════════
      // FALLBACK: PROMPT ORCHESTRATION LAYER (Phase 3)
      // Used when Answer Intelligence is disabled or no documents found
      // ═══════════════════════════════════════════════════════════════
      const result = await orchestrateResponse({
        queryContext,
        docResults,
        machines: machinesList,
        logs,
        stats: { totalMachines: allMachines.length, totalLogs: allLogs.length },
        conversationHistory: sessionContext
      });
      answer = result.answer;
      citations = result.citations;
    }

  } catch (err) {
    console.error('[Bedrock ERROR]', err.message);

    // Fallback: Use mock response — still pass through Answer Composer
    let rawFallback = '';

    if (procedural && docResults.length > 0) {
      // Procedural question — build raw content from SOPs
      const fileName = docResults[0].fileName.replace('.docx', '').replace(/_/g, ' ');
      rawFallback = `# ${fileName}\n\n`;
      docResults.forEach(result => {
        if (result.content.length > 50) {
          rawFallback += `## ${result.heading}\n\n`;
          rawFallback += `${result.content}\n\n`;
        }
      });
    } else {
      // Non-procedural question — use mock generator
      const mockResult = generateMockResponse(query, { machine, logs, docResults: [], sessionContext });
      rawFallback = mockResult.answer;
      citations = mockResult.citations;
    }

    // Pass fallback through Answer Composer for cleanup and formatting
    const composed = composeAnswer(rawFallback, {
      queryContext,
      docResults,
      machines: allMatchingMachines.length > 0 ? allMatchingMachines : (machine ? [machine] : []),
      logs
    });

    answer = composed.answer;
    if (citations.length === 0) citations = composed.citations;
  }

  // Store exchange in session context
  addToContext(sessionId, { query, answer });

  // ═══════════════════════════════════════════════════════════════
  // UPDATE CONVERSATION STATE
  // Tracks active machine, document, failure for future follow-ups
  // ═══════════════════════════════════════════════════════════════
  const machinesList = allMatchingMachines?.length > 0 ? allMatchingMachines : (machine ? [machine] : []);
  updateConversationState(sessionId, queryContext, effectiveQuery, {
    machines: machinesList,
    docResults: docResults || []
  });

  return {
    answer,
    citations,
    sessionId,
    // Phase 9 enrichment data (UI uses these for enterprise rendering)
    followUps,
    confidence,
    actions,
    metadata: responseMetadata,
    debug: debugData
  };
}

/**
 * Hydrate an in-memory session from persisted UI messages.
 * Existing in-memory context always wins to avoid replaying duplicate exchanges.
 * @param {string} sessionId - Internal, user-scoped session identifier
 * @param {Array} messages - Persisted user/assistant messages
 */
export function hydrateSession(sessionId, messages = []) {
  if (sessions.has(sessionId)) return;

  const context = [];
  for (let index = 0; index < messages.length; index++) {
    const userMessage = messages[index];
    const assistantMessage = messages[index + 1];

    if (userMessage?.role === 'user' && assistantMessage?.role === 'assistant') {
      context.push({ query: userMessage.content, answer: assistantMessage.content });
      index++;
    }
  }

  sessions.set(sessionId, {
    context: context.slice(-QUERY_LIMITS.MAX_CONVERSATION_CONTEXT),
  });
}
