const { recordCacheOperation } = require('../middleware/metricsMiddleware');

/**
 * Lightweight bounded in-memory TTL cache for expensive analytics and dashboard queries.
 * Supports key namespacing per userId so mutations immediately invalidate stale user caches.
 */
class TtlCache {
  constructor(ttlMs = 60 * 1000, maxEntries = 500) {
    this.ttlMs = ttlMs;
    this.maxEntries = maxEntries;
    this.store = new Map();
  }

  get(key) {
    const entry = this.store.get(key);
    if (!entry) {
      recordCacheOperation('analytics', 'miss');
      return null;
    }
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      recordCacheOperation('analytics', 'miss');
      return null;
    }
    recordCacheOperation('analytics', 'hit');
    return entry.value;
  }

  set(key, value, ttlMs = this.ttlMs) {
    if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey) this.store.delete(oldestKey);
    }
    this.store.set(key, {
      value,
      expiresAt: Date.now() + ttlMs,
    });
    recordCacheOperation('analytics', 'set');
    return value;
  }

  invalidatePrefix(prefix) {
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) {
        this.store.delete(key);
      }
    }
    recordCacheOperation('analytics', 'invalidate');
  }

  clear() {
    this.store.clear();
  }
}

const analyticsCache = new TtlCache(60 * 1000, 500);

function buildCacheKey(userId, namespace, params = '') {
  return `user:${String(userId)}:${namespace}:${params}`;
}

function invalidateUserCache(userId) {
  analyticsCache.invalidatePrefix(`user:${String(userId)}:`);
}

module.exports = {
  TtlCache,
  analyticsCache,
  buildCacheKey,
  invalidateUserCache,
};
