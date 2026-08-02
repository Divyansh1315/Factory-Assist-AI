/**
 * Vector RAG Pipeline — Main Orchestration
 * 
 * Full pipeline: Parse (LangChain) → Markdown → Chunk → Embed (Titan) → Index (FAISS)
 * 
 * Retrieval: Embed query (same model) → FAISS search → return chunks with citations
 * 
 * Degrades gracefully: if embeddings/FAISS unavailable, retrieval returns null
 * and the caller falls back to the existing keyword search pipeline.
 */

import { parseAllToMarkdown } from './documentParser.js';
import { chunkAllDocuments } from './chunker.js';
import { embedBatch } from './embeddings.js';
import { buildIndex, isIndexReady, getIndexSize, isUsingFaiss } from './vectorStore.js';
import { retrieve } from './retriever.js';

let _initialized = false;
let _initializing = false;

/**
 * Initialize the vector RAG pipeline
 * Parses documents, chunks them, generates embeddings, builds the index
 * @param {string} docsDir - Directory containing DOCX files
 * @returns {Promise<boolean>} Whether initialization succeeded
 */
export async function initVectorRag(docsDir) {
  if (_initialized || _initializing) return _initialized;
  _initializing = true;

  const startTime = Date.now();

  try {
    console.log('[VectorRAG] Initializing pipeline...');

    // 1. Parse DOCX → Markdown (LangChain)
    const docs = await parseAllToMarkdown(docsDir);
    if (docs.length === 0) {
      console.log('[VectorRAG] No documents found to index');
      _initializing = false;
      return false;
    }

    // 2. Recursive chunking with metadata
    const chunks = await chunkAllDocuments(docs);
    console.log(`[VectorRAG] Created ${chunks.length} chunks from ${docs.length} documents`);

    // 3. Generate embeddings (Titan) — this requires working Bedrock credentials
    console.log('[VectorRAG] Generating embeddings (this may take a moment)...');
    const texts = chunks.map(c => `${c.heading}\n${c.content}`);
    const embeddings = await embedBatch(texts);

    // Attach embeddings to chunks
    chunks.forEach((chunk, i) => { chunk.embedding = embeddings[i]; });

    // 4. Build vector index (FAISS or cosine fallback)
    await buildIndex(chunks);

    _initialized = true;
    _initializing = false;

    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
    console.log(`[VectorRAG] ✓ Pipeline ready: ${getIndexSize()} vectors indexed | Backend: ${isUsingFaiss() ? 'FAISS' : 'cosine-fallback'} | ${elapsed}s`);
    return true;
  } catch (err) {
    _initializing = false;
    console.error('[VectorRAG] Initialization failed (will use keyword search fallback):', err.message);
    return false;
  }
}

/**
 * Retrieve relevant chunks via vector similarity
 * @param {string} query - User query (or enriched query)
 * @param {number} topK - Number of results
 * @param {Object} queryContext - Query Understanding context
 * @returns {Promise<Array|null>} Chunks with metadata, or null if unavailable
 */
export async function vectorRetrieve(query, topK = 5, queryContext = null) {
  if (!_initialized) return null;
  return await retrieve(query, topK, queryContext);
}

/**
 * Whether the vector RAG pipeline is ready
 */
export function isVectorRagReady() {
  return _initialized && isIndexReady();
}

/**
 * Get pipeline status for monitoring
 */
export function getVectorRagStatus() {
  return {
    initialized: _initialized,
    indexSize: getIndexSize(),
    backend: isUsingFaiss() ? 'FAISS' : 'cosine-fallback'
  };
}
