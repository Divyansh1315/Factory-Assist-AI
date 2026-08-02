/**
 * Vector Retriever
 * 
 * Embeds the user query using the SAME Titan model used for documents,
 * searches the vector store, and returns chunks with metadata for citations.
 * Supports metadata pre-filtering aligned with Query Understanding constraints.
 */

import { embedText } from './embeddings.js';
import { search, isIndexReady } from './vectorStore.js';

/**
 * Retrieve relevant chunks for a query using vector similarity
 * @param {string} query - User query (or enriched query)
 * @param {number} topK - Number of results to retrieve
 * @param {Object} queryContext - Optional Query Understanding context for metadata filtering
 * @returns {Promise<Array|null>} Retrieved chunks with scores + metadata, or null if unavailable
 */
export async function retrieve(query, topK = 5, queryContext = null) {
  if (!isIndexReady()) {
    return null; // Signal caller to use fallback
  }

  try {
    // Embed the query using the SAME model as documents (critical for accuracy)
    const queryVector = await embedText(query);

    // Over-retrieve to allow metadata filtering without losing candidates
    const rawResults = search(queryVector, topK * 3);

    if (rawResults.length === 0) return [];

    // Apply metadata post-filtering if constraints exist
    let filtered = rawResults;
    if (queryContext) {
      filtered = applyMetadataBoost(rawResults, queryContext);
    }

    // Return top-K with normalized structure matching existing pipeline
    return filtered.slice(0, topK).map(r => ({
      id: r.id,
      chunkId: r.chunkId,
      fileName: r.fileName,
      heading: r.heading,
      content: r.content,
      sectionIndex: r.sectionIndex,
      score: r.score,
      _metadata: r._metadata,
      _retrievalSource: 'vector'
    }));
  } catch (err) {
    console.error('[VectorRetriever] Retrieval failed:', err.message);
    return null; // Signal caller to use keyword fallback
  }
}

/**
 * Boost results that match query metadata constraints (machine type, section, etc.)
 * Re-ranks by combining vector similarity with metadata alignment.
 * Hard-filters chunks from wrong machine documents when machine type is specified.
 */
function applyMetadataBoost(results, queryContext) {
  const { entities, retrievalConstraints } = queryContext;

  // Hard-filter: if machine type is specified, exclude chunks from other machine SOPs
  let filtered = results;
  if (entities?.machineTypes?.length > 0) {
    const machineFiltered = results.filter(r => {
      const meta = r._metadata || {};
      const fileName = (r.fileName || '').toLowerCase();

      // If chunk has machine metadata, check if it matches
      if (meta.machine?.type) {
        return entities.machineTypes.some(t =>
          meta.machine.type.toLowerCase().includes(t.toLowerCase())
        );
      }

      // Fallback: check filename for known machine keywords
      const knownMachineFiles = {
        'cnc': 'SOP-002',
        'hydraulic': 'SOP-001',
        'conveyor': 'SOP-003'
      };
      const isFromKnownMachineDoc = Object.entries(knownMachineFiles).some(
        ([keyword]) => fileName.includes(keyword)
      );
      if (isFromKnownMachineDoc) {
        // Only keep if filename matches one of the query machine types
        return entities.machineTypes.some(t => fileName.includes(t.toLowerCase()));
      }

      // Unknown source — keep it (could be general reference)
      return true;
    });

    // Only use filtered results if we still have at least 1 result
    if (machineFiltered.length > 0) {
      filtered = machineFiltered;
    }
  }

  return filtered.map(r => {
    let boost = 0;
    const meta = r._metadata || {};

    // Section match
    if (retrievalConstraints?.section && meta.maintenance?.section) {
      if (meta.maintenance.section.toLowerCase().includes(retrievalConstraints.section.toLowerCase())) {
        boost += 0.15;
      }
    }

    // Component match
    if (entities?.components?.length > 0 && meta.technical?.components?.length > 0) {
      if (entities.components.some(c => meta.technical.components.some(mc => mc.includes(c)))) {
        boost += 0.10;
      }
    }

    return { ...r, score: Math.min(r.score + boost, 1.0) };
  }).sort((a, b) => b.score - a.score);
}
