import { CACHE_TTL_MS, MAX_CACHE_SIZE } from './config.js';

/**
 * LRU Cache for Query Context Objects
 * Prevents redundant Bedrock calls for repeated/similar queries
 */
class QueryCache {
  constructor() {
    this.cache = new Map();
    this.hits = 0;
    this.misses = 0;
  }

  /**
   * Generate cache key from query (normalized)
   */
  _key(query) {
    return query.toLowerCase().trim().replace(/\s+/g, ' ');
  }

  /**
   * Get cached result
   * @param {string} query
   * @returns {Object|null} Cached QueryContext or null
   */
  get(query) {
    const key = this._key(query);
    const entry = this.cache.get(key);

    if (!entry) {
      this.misses++;
      return null;
    }

    // Check TTL
    if (Date.now() - entry.timestamp > CACHE_TTL_MS) {
      this.cache.delete(key);
      this.misses++;
      return null;
    }

    this.hits++;
    // Move to end (LRU)
    this.cache.delete(key);
    this.cache.set(key, entry);

    return { ...entry.data, source: 'cache', processingTimeMs: 0 };
  }

  /**
   * Store result in cache
   * @param {string} query
   * @param {Object} queryContext
   */
  set(query, queryContext) {
    const key = this._key(query);

    // Evict oldest if at capacity
    if (this.cache.size >= MAX_CACHE_SIZE) {
      const firstKey = this.cache.keys().next().value;
      this.cache.delete(firstKey);
    }

    this.cache.set(key, {
      data: queryContext,
      timestamp: Date.now()
    });
  }

  /**
   * Get cache statistics
   */
  getStats() {
    return {
      size: this.cache.size,
      hits: this.hits,
      misses: this.misses,
      hitRate: this.hits + this.misses > 0
        ? ((this.hits / (this.hits + this.misses)) * 100).toFixed(1) + '%'
        : '0%'
    };
  }

  /**
   * Clear all cached entries
   */
  clear() {
    this.cache.clear();
    this.hits = 0;
    this.misses = 0;
  }
}

export const queryCache = new QueryCache();
