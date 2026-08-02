import { invokeModel } from '../bedrockClient.js';
import { INTENTS, QUERY_TYPES } from './config.js';

const INTENT_PARSING_PROMPT = `You are a query analysis engine for a factory maintenance AI system. Your ONLY job is to analyze the user's query and return structured JSON. Do NOT answer the question. Do NOT generate conversational text.

AVAILABLE INTENTS:
- sop_lookup: User wants to see a standard operating procedure
- troubleshooting: User has a problem and needs solutions
- maintenance_history: User wants to see past maintenance records
- preventive_maintenance: User asks about maintenance schedules
- machine_status: User asks about current machine condition
- statistics: User wants numbers, averages, counts
- emergency_procedure: User asks about emergency stops or safety shutdowns
- startup_shutdown: User asks about powering machines on/off
- safety: User asks about safety precautions or PPE
- failure_analysis: User wants to understand failure patterns
- recommendation: User wants advice on what to do next
- general: None of the above

AVAILABLE MACHINE TYPES: Hydraulic Press, CNC Machine, Conveyor System, Robotic Arm, Air Compressor, Cooling System, Lathe Machine, Drilling Machine, Packaging Robot, Laser Cutter, Painting System, Injection Molding, Vision Inspection System

AVAILABLE FAILURE CATEGORIES: Electrical, Mechanical, Hydraulic, Planned

AVAILABLE COMPONENTS: spindle, bearing, motor, pump, cylinder, seal, valve, belt, roller, gear, sensor, relay, coolant, filter, compressor, hydraulic, pneumatic, control panel

Return ONLY valid JSON with this exact structure (no markdown, no explanation):
{
  "intent": "<intent_name>",
  "entities": {
    "machines": [],
    "machineTypes": [],
    "components": [],
    "failureCategories": [],
    "maintenanceType": null,
    "severity": null
  },
  "queryType": "specific|broad|ambiguous|multi_part|follow_up",
  "ambiguous": false,
  "confidence": 0.0,
  "clarificationRequired": false,
  "retrievalConstraints": {
    "section": null,
    "documentType": null
  }
}`;

/**
 * Use Amazon Bedrock to parse query intent when Rule Engine confidence is low
 * @param {string} query - User query
 * @param {Array} conversationHistory - Previous exchanges for context
 * @returns {Object|null} Parsed intent object or null on failure
 */
export async function parseIntentWithBedrock(query, conversationHistory = []) {
  try {
    // Build context from recent conversation
    let contextNote = '';
    if (conversationHistory.length > 0) {
      const lastExchange = conversationHistory[conversationHistory.length - 1];
      contextNote = `\n\nPrevious question: "${lastExchange.query}"`;
    }

    const userMessage = `Analyze this query: "${query}"${contextNote}\n\nReturn ONLY JSON.`;

    const response = await invokeModel(INTENT_PARSING_PROMPT, userMessage, []);

    // Parse JSON from response (handle potential markdown wrapping)
    let jsonStr = response.trim();
    if (jsonStr.startsWith('```')) {
      jsonStr = jsonStr.replace(/```json?\n?/g, '').replace(/```/g, '').trim();
    }

    const parsed = JSON.parse(jsonStr);

    // Validate structure
    if (!parsed.intent || !INTENTS[parsed.intent.toUpperCase()] && !Object.values(INTENTS).includes(parsed.intent)) {
      parsed.intent = INTENTS.GENERAL;
    }

    return {
      intent: parsed.intent,
      confidence: Math.min(parsed.confidence || 0.85, 1.0),
      entities: {
        machines: parsed.entities?.machines || [],
        machineTypes: parsed.entities?.machineTypes || [],
        components: parsed.entities?.components || [],
        failureCategories: parsed.entities?.failureCategories || [],
        maintenanceType: parsed.entities?.maintenanceType || null,
        severity: parsed.entities?.severity || null,
        shift: null,
        dateRange: null,
        sopName: null
      },
      queryType: parsed.queryType || QUERY_TYPES.SPECIFIC,
      ambiguous: parsed.ambiguous || false,
      clarificationRequired: parsed.clarificationRequired || false,
      clarificationMessage: parsed.ambiguous ? 'Could you be more specific about which machine or procedure you need?' : null,
      clarificationOptions: [],
      enrichedQuery: null,
      retrievalConstraints: parsed.retrievalConstraints || {},
      source: 'bedrock_parser'
    };
  } catch (err) {
    console.error('[Intent Parser] Bedrock parsing failed:', err.message);
    return null;
  }
}
