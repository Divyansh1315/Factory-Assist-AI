/**
 * Shared data models and constants for FactoryAssist AI
 */

// Machine statuses
export const MACHINE_STATUS = {
  OPERATIONAL: 'Operational',
  UNDER_MAINTENANCE: 'Under Maintenance',
  FAULTED: 'Faulted'
};

// Maintenance types
export const MAINTENANCE_TYPE = {
  PREVENTIVE: 'Preventive',
  CORRECTIVE: 'Corrective',
  EMERGENCY: 'Emergency'
};

// Error codes
export const ERROR_CODES = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  NOT_FOUND: 'NOT_FOUND',
  DATA_LOAD_ERROR: 'DATA_LOAD_ERROR',
  AI_UNAVAILABLE: 'AI_UNAVAILABLE',
  AI_TIMEOUT: 'AI_TIMEOUT',
  INVALID_DATE_RANGE: 'INVALID_DATE_RANGE',
  INTERNAL_ERROR: 'INTERNAL_ERROR'
};

// Risk thresholds
export const RISK_CONFIG = {
  HIGH_RISK_THRESHOLD: 70,
  WINDOW_DAYS: 90,
  MIN_LOG_ENTRIES: 2,
  WEIGHTS: {
    FAILURE_FREQUENCY: 0.4,
    MAINTENANCE_OVERDUE: 0.35,
    MTBF_DEVIATION: 0.25
  },
  NORMALIZATION: {
    MAX_FAILURES: 5,      // 5+ failures in 90 days = max score
    MAX_OVERDUE_DAYS: 90, // 90+ days since maintenance = max score
    MAX_MTBF_DEVIATION: 50 // 50%+ deviation = max score
  }
};

// Query limits
export const QUERY_LIMITS = {
  MAX_QUERY_LENGTH: 500,
  MAX_CONVERSATION_CONTEXT: 20,
  SEARCH_TOP_K: 3,
  RECENT_LOGS_LIMIT: 10,
  AI_TIMEOUT_MS: 30000,
  MAX_DATE_RANGE_DAYS: 365
};

/**
 * Creates a standardized error response object
 * @param {string} message - Human-readable error message
 * @param {string} code - Machine-readable error code
 * @param {object} [details] - Optional additional context
 * @returns {object} Error response object
 */
export function createErrorResponse(message, code, details = null) {
  const response = { error: message, code };
  if (details) response.details = details;
  return response;
}

/**
 * Creates a standardized success response
 * @param {object} data - Response data
 * @returns {object} Success response
 */
export function createSuccessResponse(data) {
  return { success: true, data };
}
