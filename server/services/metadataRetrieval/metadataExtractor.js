/**
 * Metadata Extractor
 * Automatically extracts metadata from document sections during ingestion
 * Uses filenames, headings, content, and machine master data
 */

import { createMetadata } from './metadataSchema.js';

// Machine type to filename mapping
const MACHINE_FILE_MAP = {
  'hydraulic press': { file: 'SOP-001', type: 'Hydraulic Press', ids: ['M001', 'M002', 'M003'] },
  'cnc machine': { file: 'SOP-002', type: 'CNC Machine', ids: ['M004', 'M005', 'M006'] },
  'conveyor': { file: 'SOP-003', type: 'Conveyor System', ids: ['M007', 'M008', 'M009'] },
};

// Section heading to topic mapping
const SECTION_TOPIC_MAP = {
  'emergency': 'Emergency Procedure',
  'safety': 'Safety',
  'startup': 'Startup/Shutdown',
  'shutdown': 'Startup/Shutdown',
  'troubleshoot': 'Troubleshooting',
  'preventive': 'Preventive Maintenance',
  'inspection': 'Inspection',
  'lubrication': 'Lubrication',
  'coolant': 'Coolant System',
  'spindle': 'Spindle Maintenance',
  'tool': 'Tooling',
  'calibration': 'Calibration',
  'record': 'Record Keeping',
  'scope': 'Document Info',
  'introduction': 'Document Info',
};

// Component keywords
const COMPONENT_KEYWORDS = [
  'spindle', 'bearing', 'motor', 'pump', 'cylinder', 'seal', 'valve',
  'belt', 'roller', 'gear', 'sensor', 'relay', 'coolant', 'filter',
  'compressor', 'hydraulic', 'pneumatic', 'control panel', 'plc',
  'servo', 'tool holder', 'chuck', 'conveyor chain', 'actuator'
];

/**
 * Extract metadata from a document section
 * @param {Object} section - { id, fileName, heading, content, sectionIndex }
 * @returns {Object} Metadata object
 */
export function extractMetadata(section) {
  const { fileName, heading, content } = section;
  const fileNameLower = (fileName || '').toLowerCase();
  const headingLower = (heading || '').toLowerCase();
  const contentLower = (content || '').toLowerCase();
  const fullText = `${headingLower} ${contentLower}`;

  // 1. Detect machine type from filename
  let machineType = null;
  let machineIds = [];
  let manufacturer = null;

  for (const [key, info] of Object.entries(MACHINE_FILE_MAP)) {
    if (fileNameLower.includes(info.file.toLowerCase()) || fileNameLower.includes(key)) {
      machineType = info.type;
      machineIds = info.ids;
      break;
    }
  }

  // 2. Detect document type
  let documentType = 'SOP';
  if (fileNameLower.includes('sop')) documentType = 'SOP';
  else if (fileNameLower.includes('manual')) documentType = 'manual';
  else if (fileNameLower.includes('log')) documentType = 'log';

  // 3. Detect section/topic from heading
  let sectionTopic = null;
  for (const [keyword, topic] of Object.entries(SECTION_TOPIC_MAP)) {
    if (headingLower.includes(keyword)) {
      sectionTopic = topic;
      break;
    }
  }

  // 4. Detect components from content
  const components = COMPONENT_KEYWORDS.filter(comp => fullText.includes(comp));

  // 5. Detect failure category from content
  let failureCategory = null;
  if (fullText.includes('electrical') || fullText.includes('wiring') || fullText.includes('circuit')) failureCategory = 'Electrical';
  else if (fullText.includes('mechanical') || fullText.includes('bearing') || fullText.includes('gear')) failureCategory = 'Mechanical';
  else if (fullText.includes('hydraulic') || fullText.includes('oil') || fullText.includes('cylinder')) failureCategory = 'Hydraulic';

  // 6. Detect maintenance type
  let maintenanceType = null;
  if (fullText.includes('preventive') || fullText.includes('scheduled') || fullText.includes('routine')) maintenanceType = 'preventive';
  else if (fullText.includes('corrective') || fullText.includes('repair') || fullText.includes('fix')) maintenanceType = 'corrective';
  else if (fullText.includes('emergency')) maintenanceType = 'emergency';

  return createMetadata({
    documentName: fileName,
    documentType,
    fileName,
    machineName: machineType ? `${machineType}` : null,
    machineType,
    manufacturer,
    machineIds,
    maintenanceType,
    failureCategory,
    section: sectionTopic,
    topic: sectionTopic,
    plant: 'Plant A',
    department: 'Maintenance',
    components,
  });
}

/**
 * Enrich all document sections with metadata
 * @param {Array} documents - Array of document sections
 * @returns {Array} Documents with _metadata field attached
 */
export function enrichDocumentsWithMetadata(documents) {
  return documents.map(doc => ({
    ...doc,
    _metadata: extractMetadata(doc)
  }));
}
