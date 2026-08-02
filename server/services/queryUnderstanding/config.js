/**
 * Query Understanding Configuration
 * All knowledge dictionaries loaded from data at startup.
 * Adding a new machine or SOP requires NO code changes — just update data files.
 */

// Confidence threshold — above this, Rule Engine result is used without Bedrock
export const CONFIDENCE_THRESHOLD = 0.80;

// Cache TTL in milliseconds (5 minutes)
export const CACHE_TTL_MS = 5 * 60 * 1000;

// Maximum cache entries
export const MAX_CACHE_SIZE = 200;

// Intent definitions
export const INTENTS = {
  SOP_LOOKUP: 'sop_lookup',
  TROUBLESHOOTING: 'troubleshooting',
  MAINTENANCE_HISTORY: 'maintenance_history',
  PREVENTIVE_MAINTENANCE: 'preventive_maintenance',
  MACHINE_STATUS: 'machine_status',
  STATISTICS: 'statistics',
  EMERGENCY_PROCEDURE: 'emergency_procedure',
  STARTUP_SHUTDOWN: 'startup_shutdown',
  SAFETY: 'safety',
  FAILURE_ANALYSIS: 'failure_analysis',
  RECOMMENDATION: 'recommendation',
  CHECKLIST_GENERATION: 'checklist_generation',
  GENERAL: 'general'
};

// Query type classifications
export const QUERY_TYPES = {
  SPECIFIC: 'specific',
  BROAD: 'broad',
  AMBIGUOUS: 'ambiguous',
  MULTI_PART: 'multi_part',
  FOLLOW_UP: 'follow_up'
};

// Intent keyword patterns (loaded at startup, extended by machine data)
export const INTENT_PATTERNS = {
  [INTENTS.EMERGENCY_PROCEDURE]: {
    keywords: ['emergency', 'emergency stop', 'e-stop', 'loto', 'lock out', 'lockout'],
    weight: 0.95
  },
  [INTENTS.TROUBLESHOOTING]: {
    keywords: ['troubleshoot', 'problem', 'fix', 'repair', 'issue', 'error', 'fault', 'not working', 'broken', 'diagnose', 'root cause'],
    weight: 0.90
  },
  [INTENTS.SOP_LOOKUP]: {
    keywords: ['sop', 'procedure', 'steps', 'how to', 'how do', 'guide', 'instructions', 'checklist', 'process'],
    weight: 0.88
  },
  [INTENTS.PREVENTIVE_MAINTENANCE]: {
    keywords: ['preventive', 'pm schedule', 'maintenance schedule', 'planned maintenance', 'routine', 'inspection schedule', 'service schedule'],
    weight: 0.90
  },
  [INTENTS.MAINTENANCE_HISTORY]: {
    keywords: ['what maintenance', 'history', 'was done', 'past maintenance', 'previous', 'log', 'record', 'show maintenance', 'last maintenance'],
    weight: 0.88
  },
  [INTENTS.MACHINE_STATUS]: {
    keywords: ['status', 'operational', 'running', 'stopped', 'down', 'working', 'current state', 'condition'],
    weight: 0.85
  },
  [INTENTS.STATISTICS]: {
    keywords: ['how many', 'total', 'count', 'average', 'mean', 'mttr', 'mtbf', 'summary', 'overview', 'statistics'],
    weight: 0.85
  },
  [INTENTS.STARTUP_SHUTDOWN]: {
    keywords: ['startup', 'start up', 'shutdown', 'shut down', 'power on', 'power off', 'turn on', 'turn off', 'boot'],
    weight: 0.92
  },
  [INTENTS.SAFETY]: {
    keywords: ['safety', 'precaution', 'ppe', 'protective', 'hazard', 'warning', 'danger', 'interlock'],
    weight: 0.90
  },
  [INTENTS.FAILURE_ANALYSIS]: {
    keywords: ['common failure', 'frequent', 'recurring', 'pattern', 'trend', 'failure analysis', 'failure rate', 'most common'],
    weight: 0.88
  },
  [INTENTS.RECOMMENDATION]: {
    keywords: ['recommend', 'suggestion', 'what should', 'advise', 'next action', 'what to do', 'best practice'],
    weight: 0.82
  },
  [INTENTS.CHECKLIST_GENERATION]: {
    keywords: ['checklist', 'generate checklist', 'maintenance checklist', 'inspection checklist', 'create checklist', 'update checklist', 'checksheet', 'check sheet', 'maintenance check'],
    weight: 0.92
  }
};

// Component dictionary (static — extended by SOP content at runtime)
export const COMPONENT_DICTIONARY = [
  'spindle', 'bearing', 'motor', 'pump', 'cylinder', 'seal', 'valve',
  'belt', 'roller', 'gear', 'sensor', 'relay', 'contactor', 'switch',
  'compressor', 'filter', 'coolant', 'lubrication', 'hydraulic',
  'pneumatic', 'electrical', 'control panel', 'plc', 'servo',
  'tool holder', 'chuck', 'conveyor chain', 'actuator'
];

// Maintenance type keywords
export const MAINTENANCE_TYPES = ['preventive', 'corrective', 'emergency', 'planned', 'unplanned', 'breakdown'];

// Severity keywords
export const SEVERITY_KEYWORDS = ['low', 'medium', 'high', 'critical', 'severe', 'minor', 'major'];

// Shift keywords
export const SHIFT_KEYWORDS = ['morning', 'evening', 'night', 'day', 'first shift', 'second shift', 'third shift'];
