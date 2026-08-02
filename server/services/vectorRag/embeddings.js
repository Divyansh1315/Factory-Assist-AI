/**
 * Amazon Titan Embeddings Service
 * 
 * Generates vector embeddings for documents and queries using the SAME model.
 * Includes caching, batch support, and retry logic.
 */

import { BedrockRuntimeClient, InvokeModelCommand } from '@aws-sdk/client-bedrock-runtime';

const EMBED_CONFIG = {
  region: process.env.AWS_REGION || 'us-east-1',
  // Titan Text Embeddings V2 — 1024 dimensions. Same model used for docs AND queries.
  modelId: process.env.BEDROCK_EMBED_MODEL_ID || 'amazon.titan-embed-text-v2:0',
  dimensions: parseInt(process.env.BEDROCK_EMBED_DIMENSIONS || '1024', 10),
  maxRetries: 3
};

let client = null;

// In-memory embedding cache (text hash → vector)
const embeddingCache = new Map();

function getClient() {
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
  const sessionToken = process.env.AWS_SESSION_TOKEN;

  if (!accessKeyId || !secretAccessKey) {
    throw new Error('AWS credentials not found for embeddings');
  }

  client = new BedrockRuntimeClient({
    region: EMBED_CONFIG.region,
    credentials: {
      accessKeyId,
      secretAccessKey,
      ...(sessionToken && { sessionToken })
    }
  });
  return client;
}

/**
 * Simple hash for cache keys
 */
function hashText(text) {
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = ((hash << 5) - hash + text.charCodeAt(i)) | 0;
  }
  return `${hash}_${text.length}`;
}

/**
 * Generate an embedding for a single text using Titan
 * @param {string} text - Text to embed
 * @returns {Promise<number[]>} Embedding vector
 */
export async function embedText(text) {
  if (!text || !text.trim()) {
    return new Array(EMBED_CONFIG.dimensions).fill(0);
  }

  // Check cache
  const cacheKey = hashText(text);
  if (embeddingCache.has(cacheKey)) {
    return embeddingCache.get(cacheKey);
  }

  const bedrock = getClient();
  const payload = { inputText: text.substring(0, 8000) }; // Titan input limit

  let lastError = null;
  for (let attempt = 0; attempt < EMBED_CONFIG.maxRetries; attempt++) {
    try {
      const command = new InvokeModelCommand({
        modelId: EMBED_CONFIG.modelId,
        contentType: 'application/json',
        accept: 'application/json',
        body: JSON.stringify(payload)
      });

      const response = await bedrock.send(command);
      const body = JSON.parse(new TextDecoder().decode(response.body));
      const vector = body.embedding;

      embeddingCache.set(cacheKey, vector);
      return vector;
    } catch (err) {
      lastError = err;
      if (attempt < EMBED_CONFIG.maxRetries - 1) {
        await new Promise(r => setTimeout(r, 500 * (attempt + 1)));
      }
    }
  }

  throw lastError;
}

/**
 * Batch embed multiple texts (sequential with small delay to respect rate limits)
 * @param {string[]} texts - Array of texts
 * @returns {Promise<number[][]>} Array of embedding vectors
 */
export async function embedBatch(texts) {
  const vectors = [];
  for (let i = 0; i < texts.length; i++) {
    try {
      const vector = await embedText(texts[i]);
      vectors.push(vector);
      console.log(`    [Embeddings] ${i + 1}/${texts.length} done`);
    } catch (err) {
      console.error(`    [Embeddings] ${i + 1}/${texts.length} FAILED: ${err.name}: ${err.message}`);
      throw err;
    }
  }
  return vectors;
}

/**
 * Check if embeddings are available (credentials + reachable)
 */
export async function isEmbeddingAvailable() {
  try {
    await embedText('test');
    return true;
  } catch {
    return false;
  }
}

export { EMBED_CONFIG };
