/**
 * Metadata Retrieval Configuration
 */

// Filter priority order (highest priority first for relaxation)
export const FILTER_PRIORITY = [
  'component',      // Lowest priority — relaxed first
  'failureCategory',
  'maintenanceType',
  'section',
  'machineType',    // Highest priority — relaxed last
];

// Minimum candidate count before relaxation kicks in
export const MIN_CANDIDATES = 1;

// Whether to enable metadata filtering (feature flag)
export const METADATA_FILTERING_ENABLED = true;

// Logging
export const ENABLE_LOGGING = true;
