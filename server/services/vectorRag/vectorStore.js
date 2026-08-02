/**
 * Vector Store — FAISS with pure-JS cosine similarity fallback
 * 
 * Stores vector embeddings + parallel metadata for citations.
 * Primary: FAISS (faiss-node) for fast approximate search.
 * Fallback: pure-JS cosine similarity (no native deps) if FAISS unavailable.
 */

import { EMBED_CONFIG } from './embeddings.js';

let faissIndex = null;      // FAISS IndexFlatL2 instance (if available)
let useFaiss = false;       // Whether FAISS loaded successfully
let vectors = [];           // Parallel array of vectors (fallback + metadata lookup)
let metadataStore = [];     // Parallel array of chunk metadata (index-aligned with vectors)
let FaissModule = null;

/**
 * Attempt to load faiss-node. Falls back gracefully if unavailable.
 * FAISS is opt-in via USE_FAISS=true — for small corpora (<1000 chunks),
 * pure-JS cosine similarity is instant and avoids native-binding crash risk.
 */
async function tryLoadFaiss() {
  if (FaissModule !== null) return useFaiss;

  // Only use FAISS if explicitly enabled (avoids native crash risk on Windows)
  if (process.env.USE_FAISS !== 'true') {
    FaissModule = false;
    useFaiss = false;
    console.log('[VectorStore] Using pure-JS cosine similarity (set USE_FAISS=true to enable FAISS)');
    return false;
  }

  try {
    FaissModule = await import('faiss-node');
    useFaiss = true;
    console.log('[VectorStore] FAISS loaded — using native vector index');
  } catch (err) {
    FaissModule = false;
    useFaiss = false;
    console.log('[VectorStore] FAISS unavailable — using pure-JS cosine similarity fallback');
  }
  return useFaiss;
}

/**
 * Build the vector index from chunks with their embeddings
 * @param {Array} chunks - Chunks with { ...chunk, embedding: number[] }
 */
export async function buildIndex(chunks) {
  await tryLoadFaiss();

  vectors = [];
  metadataStore = [];

  // Store all vectors and metadata (index-aligned)
  for (const chunk of chunks) {
    if (!chunk.embedding || chunk.embedding.length === 0) continue;
    vectors.push(chunk.embedding);
    metadataStore.push({
      id: chunk.id,
      chunkId: chunk.chunkId,
      content: chunk.content,
      heading: chunk.heading,
      fileName: chunk.fileName,
      sectionIndex: chunk.sectionIndex,
      _metadata: chunk._metadata
    });
  }

  // Build FAISS index if available
  if (useFaiss && vectors.length > 0) {
    try {
      const { IndexFlatL2 } = FaissModule;
      faissIndex = new IndexFlatL2(EMBED_CONFIG.dimensions);
      // FAISS expects a flat Float32 array
      for (const vec of vectors) {
        faissIndex.add(vec);
      }
      console.log(`[VectorStore] FAISS index built with ${vectors.length} vectors`);
    } catch (err) {
      console.error('[VectorStore] FAISS index build failed, using fallback:', err.message);
      useFaiss = false;
    }
  } else {
    console.log(`[VectorStore] In-memory index built with ${vectors.length} vectors (cosine fallback)`);
  }
}

/**
 * Search the vector store for the top-K most similar chunks
 * @param {number[]} queryVector - Query embedding
 * @param {number} topK - Number of results
 * @returns {Array} Top-K chunks with similarity scores
 */
export function search(queryVector, topK = 5) {
  if (vectors.length === 0) return [];

  if (useFaiss && faissIndex) {
    return faissSearch(queryVector, topK);
  }
  return cosineSearch(queryVector, topK);
}

/**
 * FAISS-based search (L2 distance → convert to similarity score)
 */
function faissSearch(queryVector, topK) {
  const k = Math.min(topK, vectors.length);
  const results = faissIndex.search(queryVector, k);

  return results.labels.map((label, i) => {
    const meta = metadataStore[label];
    // Convert L2 distance to a 0-1 similarity score
    const distance = results.distances[i];
    const score = 1 / (1 + distance);
    return { ...meta, score: parseFloat(score.toFixed(4)) };
  });
}

/**
 * Pure-JS cosine similarity search (fallback, no native deps)
 */
function cosineSearch(queryVector, topK) {
  const scored = vectors.map((vec, i) => ({
    ...metadataStore[i],
    score: cosineSimilarity(queryVector, vec)
  }));

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
    .map(r => ({ ...r, score: parseFloat(r.score.toFixed(4)) }));
}

/**
 * Cosine similarity between two vectors
 */
function cosineSimilarity(a, b) {
  let dot = 0, normA = 0, normB = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * Get total indexed vector count
 */
export function getIndexSize() {
  return vectors.length;
}

/**
 * Whether the index is ready for search
 */
export function isIndexReady() {
  return vectors.length > 0;
}

/**
 * Whether FAISS is being used (vs fallback)
 */
export function isUsingFaiss() {
  return useFaiss;
}
