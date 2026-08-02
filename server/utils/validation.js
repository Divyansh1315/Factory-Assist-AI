import { QUERY_LIMITS } from '../models.js';

/**
 * Validates a text query (chat or document search)
 * @param {string} query - The query string to validate
 * @returns {{ valid: boolean, error: string|null }}
 */
export function validateQuery(query) {
  if (!query || typeof query !== 'string') {
    return { valid: false, error: 'Query is required and must be a string' };
  }

  const trimmed = query.trim();

  if (trimmed.length === 0) {
    return { valid: false, error: 'Query must not be empty or whitespace-only' };
  }

  if (query.length > QUERY_LIMITS.MAX_QUERY_LENGTH) {
    return { valid: false, error: `Query must not exceed ${QUERY_LIMITS.MAX_QUERY_LENGTH} characters` };
  }

  return { valid: true, error: null };
}

/**
 * Validates a date range for report generation
 * @param {string} startDate - ISO 8601 date string
 * @param {string} endDate - ISO 8601 date string
 * @returns {{ valid: boolean, error: string|null }}
 */
export function validateDateRange(startDate, endDate) {
  if (!startDate || !endDate) {
    return { valid: false, error: 'Both startDate and endDate are required' };
  }

  const start = new Date(startDate);
  const end = new Date(endDate);

  if (isNaN(start.getTime())) {
    return { valid: false, error: 'startDate is not a valid date' };
  }

  if (isNaN(end.getTime())) {
    return { valid: false, error: 'endDate is not a valid date' };
  }

  if (start > end) {
    return { valid: false, error: 'startDate must not be after endDate' };
  }

  const diffDays = (end - start) / (1000 * 60 * 60 * 24);
  if (diffDays > QUERY_LIMITS.MAX_DATE_RANGE_DAYS) {
    return { valid: false, error: `Date range must not exceed ${QUERY_LIMITS.MAX_DATE_RANGE_DAYS} days` };
  }

  return { valid: true, error: null };
}
