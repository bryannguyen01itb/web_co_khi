import { writeStoreValue } from './firebase.js?v=product-save-baseline-fix-20261225-1';
import { cacheGet, cacheSet } from './cache.js?v=order-lookup-v20-20261225-1';
export const DB = 'shopora_store_v2';
export const get = (key, fallback = []) => {
  if (key === 'cart' || key === 'favorites') {
    try {
      const raw = localStorage.getItem(`${DB}:${key}`);
      const value = raw === null ? fallback : JSON.parse(raw);
      const stableValue = Array.isArray(value) ? value : fallback;
      cacheSet(key, stableValue);
      return stableValue;
    } catch { return fallback; }
  }
  const cached = cacheGet(key);
  if (cached !== undefined) return cached;
  return fallback;
};
export const set = (key, value) => {
  cacheSet(key, value);
  if (key === 'cart' || key === 'favorites') localStorage.setItem(`${DB}:${key}`, JSON.stringify(value));
  return writeStoreValue(key, value);
};
export const uid = () => Math.random().toString(36).slice(2, 10);
