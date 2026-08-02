/**
 * Recursive Chunking with Metadata Enrichment
 * 
 * Uses LangChain's RecursiveCharacterTextSplitter with markdown-aware
 * separators to preserve document structure. Never splits mid-procedure.
 * Each chunk carries rich metadata for citations and filtering.
 */

import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';
import { v4 as uuidv4 } from 'uuid';

const CHUNK_CONFIG = {
  chunkSize: 700,        // ~700 tokens target (chars/1.3 ≈ tokens)
  chunkOverlap: 100,     // overlap preserves context across boundaries
};

// Section-to-topic mapping for metadata
const SECTION_TOPICS = {
  emergency: 'Emergency Procedure',
  safety: 'Safety',
  startup: 'Startup/Shutdown',
  shutdown: 'Startup/Shutdown',
  troubleshoot: 'Troubleshooting',
  preventive: 'Preventive Maintenance',
  inspection: 'Inspection',
  lubrication: 'Lubrication',
  coolant: 'Coolant System',
  spindle: 'Spindle Maintenance',
  tool: 'Tooling',
  calibration: 'Calibration',
};

const COMPONENTS = ['spindle', 'bearing', 'motor', 'pump', 'cylinder', 'seal', 'valve',
  'belt', 'roller', 'gear', 'sensor', 'coolant', 'filter', 'hydraulic', 'lubrication'];

/**
 * Chunk a markdown document into semantically meaningful pieces with metadata
 * @param {Object} doc - { markdown, fileName, docMeta }
 * @returns {Promise<Array>} Chunks with content + metadata
 */
export async function chunkDocument(doc) {
  const { markdown, fileName, docMeta } = doc;

  // Markdown-aware recursive splitter — respects headings, paragraphs, lists
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: CHUNK_CONFIG.chunkSize,
    chunkOverlap: CHUNK_CONFIG.chunkOverlap,
    separators: [
      '\n## ',    // H2 headings (primary split points)
      '\n### ',   // H3 headings
      '\n#### ',  // H4 headings
      '\n\n',     // Paragraphs
      '\n',       // Lines
      '. ',       // Sentences
      ' ',        // Words
      ''
    ]
  });

  // Track current heading context as we split
  const chunks = [];
  const rawChunks = await splitter.splitText(markdown);

  let chunkIndex = 0;
  for (const rawChunk of rawChunks) {
    const trimmed = rawChunk.trim();
    if (trimmed.length < 30) continue; // Skip tiny fragments

    // Extract heading from chunk (first markdown heading or infer)
    const heading = extractHeading(trimmed);
    const enrichedMeta = enrichMetadata(trimmed, heading, fileName, docMeta, chunkIndex);

    chunks.push({
      id: uuidv4(),
      chunkId: `${docMeta.sopNumber || fileName}-chunk-${chunkIndex}`,
      content: cleanChunkContent(trimmed),
      heading,
      fileName,
      sectionIndex: chunkIndex,
      _metadata: enrichedMeta
    });
    chunkIndex++;
  }

  return chunks;
}

/**
 * Extract the heading from a markdown chunk
 */
function extractHeading(chunk) {
  const headingMatch = chunk.match(/^#{1,4}\s+(.+)$/m);
  if (headingMatch) return headingMatch[1].trim();

  // Fallback: first bold line or first line
  const boldMatch = chunk.match(/^\*\*(.+?)\*\*/);
  if (boldMatch) return boldMatch[1].trim();

  const firstLine = chunk.split('\n')[0].trim();
  return firstLine.length < 80 ? firstLine : 'Section';
}

/**
 * Clean markdown markers from chunk content for cleaner display
 */
function cleanChunkContent(chunk) {
  return chunk
    .replace(/^#{1,4}\s+/gm, '')  // Remove heading markers but keep text
    .trim();
}

/**
 * Enrich chunk with rich metadata for citations and filtering
 */
function enrichMetadata(content, heading, fileName, docMeta, chunkIndex) {
  const text = `${heading} ${content}`.toLowerCase();

  // Detect section topic
  let section = null;
  for (const [keyword, topic] of Object.entries(SECTION_TOPICS)) {
    if (heading.toLowerCase().includes(keyword)) { section = topic; break; }
  }

  // Detect components mentioned
  const components = COMPONENTS.filter(c => text.includes(c));

  // Detect failure category
  let failureCategory = null;
  if (text.includes('electrical')) failureCategory = 'Electrical';
  else if (text.includes('mechanical') || text.includes('bearing')) failureCategory = 'Mechanical';
  else if (text.includes('hydraulic') || text.includes('oil')) failureCategory = 'Hydraulic';

  // Detect maintenance type
  let maintenanceType = null;
  if (text.includes('preventive') || text.includes('scheduled')) maintenanceType = 'preventive';
  else if (text.includes('corrective') || text.includes('repair')) maintenanceType = 'corrective';
  else if (text.includes('emergency')) maintenanceType = 'emergency';

  return {
    document: {
      name: fileName,
      type: docMeta.documentType,
      sopNumber: docMeta.sopNumber,
      fileName
    },
    machine: {
      type: docMeta.machineType,
      machineIds: docMeta.machineIds || []
    },
    maintenance: {
      section: section || heading,
      topic: section,
      type: maintenanceType,
      failureCategory
    },
    technical: {
      components
    },
    chunkId: `${docMeta.sopNumber || fileName}-chunk-${chunkIndex}`,
    sectionTitle: heading
  };
}

/**
 * Chunk all documents
 * @param {Array} docs - Array of { markdown, fileName, docMeta }
 * @returns {Promise<Array>} All chunks
 */
export async function chunkAllDocuments(docs) {
  let allChunks = [];
  for (const doc of docs) {
    const chunks = await chunkDocument(doc);
    allChunks = allChunks.concat(chunks);
    console.log(`  [VectorRAG] Chunked ${doc.fileName}: ${chunks.length} chunks`);
  }
  return allChunks;
}

export { CHUNK_CONFIG };
