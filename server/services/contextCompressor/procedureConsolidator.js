/**
 * Procedure Consolidator
 * Merges overlapping step-by-step procedures across chunks
 */

/**
 * Consolidate overlapping procedures across chunks
 * If multiple chunks describe the same procedure (e.g., emergency stop),
 * merge into the most complete version
 * @param {Array} chunks - Document chunks
 * @returns {Array} Chunks with consolidated procedures
 */
export function consolidateProcedures(chunks) {
  if (chunks.length <= 1) return chunks;

  // Detect procedure chunks (those with numbered steps)
  const procedurePattern = /^\d+[\.\)]\s/m;
  const procedureChunks = [];
  const nonProcedureChunks = [];

  for (const chunk of chunks) {
    if (procedurePattern.test(chunk.content || '')) {
      procedureChunks.push(chunk);
    } else {
      nonProcedureChunks.push(chunk);
    }
  }

  if (procedureChunks.length <= 1) return chunks;

  // Group procedure chunks by similar heading/topic
  const groups = groupByTopic(procedureChunks);

  // Merge each group into the most complete version
  const merged = [];
  for (const group of Object.values(groups)) {
    if (group.length === 1) {
      merged.push(group[0]);
    } else {
      merged.push(mergeGroup(group));
    }
  }

  return [...merged, ...nonProcedureChunks];
}

/**
 * Group procedure chunks by similar topic/heading
 */
function groupByTopic(chunks) {
  const groups = {};

  for (const chunk of chunks) {
    const key = getTopicKey(chunk);
    if (!groups[key]) groups[key] = [];
    groups[key].push(chunk);
  }

  return groups;
}

/**
 * Generate a topic key from heading
 */
function getTopicKey(chunk) {
  const heading = (chunk.heading || '').toLowerCase()
    .replace(/^\d+[\.\)]\s*/, '')
    .replace(/[^a-z\s]/g, '')
    .trim();

  // Normalize common headings
  if (heading.includes('emergency')) return 'emergency';
  if (heading.includes('startup') || heading.includes('start up')) return 'startup';
  if (heading.includes('shutdown') || heading.includes('shut down')) return 'shutdown';
  if (heading.includes('safety')) return 'safety';
  if (heading.includes('troubleshoot')) return 'troubleshooting';
  if (heading.includes('preventive')) return 'preventive';
  if (heading.includes('inspection')) return 'inspection';
  if (heading.includes('tool')) return 'tools';

  return heading || chunk.fileName || 'default';
}

/**
 * Merge multiple chunks about the same procedure into the most complete version
 */
function mergeGroup(group) {
  // Use the chunk with the most content as the base
  group.sort((a, b) => (b.content || '').length - (a.content || '').length);
  const base = group[0];

  // Extract unique steps from all chunks
  const allSteps = new Set();
  const baseLines = (base.content || '').split('\n');

  for (const chunk of group) {
    const lines = (chunk.content || '').split('\n');
    for (const line of lines) {
      const normalized = line.trim().toLowerCase().replace(/^\d+[\.\)]\s*/, '').replace(/^[-•*]\s*/, '');
      if (normalized.length > 10) {
        allSteps.add(normalized);
      }
    }
  }

  // The base already has the most content — return it
  // (further step merging would risk reordering, which is dangerous for procedures)
  return base;
}
