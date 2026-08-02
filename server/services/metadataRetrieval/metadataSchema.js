/**
 * Metadata Schema
 * Defines the structure of metadata attached to each document section
 * Extensible — add new fields without code changes to filtering logic
 */

/**
 * Create a metadata object for a document section
 * @param {Object} options - Metadata fields
 * @returns {Object} Structured metadata
 */
export function createMetadata(options = {}) {
  return {
    // Document metadata
    document: {
      name: options.documentName || null,
      type: options.documentType || null,  // 'SOP' | 'manual' | 'log' | 'report'
      fileName: options.fileName || null,
    },
    // Machine metadata
    machine: {
      name: options.machineName || null,
      type: options.machineType || null,
      manufacturer: options.manufacturer || null,
      machineIds: options.machineIds || [],
    },
    // Maintenance metadata
    maintenance: {
      type: options.maintenanceType || null,  // 'preventive' | 'corrective' | 'emergency'
      failureCategory: options.failureCategory || null,
      section: options.section || null,       // 'Troubleshooting' | 'Safety' | 'Startup' etc.
      topic: options.topic || null,
    },
    // Manufacturing metadata
    manufacturing: {
      plant: options.plant || null,
      productionLine: options.productionLine || null,
      department: options.department || null,
    },
    // Technical metadata
    technical: {
      components: options.components || [],
      severity: options.severity || null,
    }
  };
}
