/**
 * File-based API Response Cache
 *
 * Stores API responses as JSON files under `.cache/{namespace}/{sha1(params)}.json`.
 * Each entry carries its own TTL so callers can pick per-endpoint expiry policy.
 *
 * Usage:
 *   const cached = getCached('kakao-keyword', params);
 *   if (cached) return cached;
 *   const data = await fetchSomething();
 *   setCached('kakao-keyword', params, data, TTL.KEYWORD_SEARCH);
 */

import { createHash } from 'crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync, unlinkSync } from 'fs';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '../../');
const CACHE_DIR = join(REPO_ROOT, '.cache');

/**
 * TTL policy (milliseconds) per API category.
 */
export const TTL = {
  GEOCODE: 30 * 24 * 60 * 60 * 1000,        // 30 days
  GOOGLE_FIND: 7 * 24 * 60 * 60 * 1000,     // 7 days
  GOOGLE_DETAILS: 7 * 24 * 60 * 60 * 1000,  // 7 days
  ROUTE: 24 * 60 * 60 * 1000,               // 1 day
  KEYWORD_SEARCH: 6 * 60 * 60 * 1000,       // 6 hours
  CATEGORY_SEARCH: 6 * 60 * 60 * 1000,      // 6 hours
  DISTANCE_MATRIX: 24 * 60 * 60 * 1000      // 1 day
};

/**
 * Recursively sort object keys so semantically identical params
 * (regardless of key order) hash to the same cache entry.
 */
function normalizeParams(value) {
  if (Array.isArray(value)) {
    return value.map(normalizeParams);
  }
  if (value && typeof value === 'object') {
    const sorted = {};
    for (const key of Object.keys(value).sort()) {
      if (value[key] !== undefined) {
        sorted[key] = normalizeParams(value[key]);
      }
    }
    return sorted;
  }
  return value === undefined ? null : value;
}

function hashParams(params) {
  const normalized = normalizeParams(params);
  return createHash('sha1').update(JSON.stringify(normalized)).digest('hex');
}

function cacheFilePath(namespace, params) {
  return join(CACHE_DIR, namespace, `${hashParams(params)}.json`);
}

/**
 * Read a cache entry. Returns null on miss, parse error, or expiry
 * (expired entries are deleted from disk).
 *
 * @param {string} namespace
 * @param {Object} params - Request parameters used as the cache key
 * @returns {*} Cached data, or null on miss
 */
export function getCached(namespace, params) {
  const filePath = cacheFilePath(namespace, params);

  if (!existsSync(filePath)) {
    return null;
  }

  try {
    const entry = JSON.parse(readFileSync(filePath, 'utf-8'));
    const age = Date.now() - entry.cachedAt;

    if (age > entry.ttlMs) {
      try {
        unlinkSync(filePath);
      } catch {
        // already gone / unreadable — ignore
      }
      return null;
    }

    return entry.data;
  } catch {
    return null;
  }
}

/**
 * Write a cache entry.
 *
 * @param {string} namespace
 * @param {Object} params - Request parameters used as the cache key
 * @param {*} data - Value to cache
 * @param {number} ttlMs - Time-to-live in milliseconds
 */
export function setCached(namespace, params, data, ttlMs) {
  const filePath = cacheFilePath(namespace, params);
  const dir = dirname(filePath);

  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }

  const entry = { cachedAt: Date.now(), ttlMs, data };
  writeFileSync(filePath, JSON.stringify(entry), 'utf-8');
}

export default { getCached, setCached, TTL };
