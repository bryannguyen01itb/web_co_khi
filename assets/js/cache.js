const values = new Map();
const CACHE_DB = 'na-metal-firestore-cache';
const CACHE_STORE = 'records';
const SESSION_CACHE_KEY = 'na-metal-ui-cache-v1';
export const STORE_CACHE_TTL = 5 * 60 * 1000;
export const ADMIN_CACHE_TTL = 30 * 60 * 1000;
export const STORE_CACHE_KEYS = ['products', 'categories', 'brands', 'brandMetadata', 'banners', 'homepage', 'collections', 'settings', 'productReviews', 'orders', 'monthlyReports'];

const siteScript = document.querySelector('script[src*="app.js"],script[src*="admin.js"]');
if ('serviceWorker' in navigator && siteScript) {
  const siteRoot = new URL('../../', siteScript.src);
  navigator.serviceWorker.register(new URL('sw.js', siteRoot), { scope: siteRoot.pathname })
    .catch(error => console.warn('Không bật được cache ảnh.', error));
}

function openCacheDb() {
  if (!('indexedDB' in globalThis)) return Promise.resolve(null);
  return new Promise(resolve => {
    const request = indexedDB.open(CACHE_DB, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(CACHE_STORE)) request.result.createObjectStore(CACHE_STORE, { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
  });
}

export function cacheGet(key) {
  return values.has(key) ? values.get(key) : undefined;
}

export function cacheSet(key, value) {
  values.set(key, value);
}

export function readSessionStoreCache() {
  try { return JSON.parse(sessionStorage.getItem(SESSION_CACHE_KEY) || 'null'); }
  catch { return null; }
}

export function warmAdminStoreCache() {
  const record = readSessionStoreCache();
  if (!record?.admin || Date.now() - record.updatedAt >= ADMIN_CACHE_TTL || !record.data?.products) return false;
  for (const key of STORE_CACHE_KEYS) if (record.data[key] !== undefined) cacheSet(key, record.data[key]);
  return true;
}

export async function readPersistentStoreCache() {
  const db = await openCacheDb();
  if (!db) return null;
  return new Promise(resolve => {
    const request = db.transaction(CACHE_STORE, 'readonly').objectStore(CACHE_STORE).get('store');
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => resolve(null);
    db.close();
  });
}

export async function writePersistentStoreCache(data, admin = false) {
  if (!admin) delete data.orders;
  const record = { id: 'store', data, admin, updatedAt: Date.now() };
  try { sessionStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(record)); } catch {}
  const db = await openCacheDb();
  if (!db) return;
  await new Promise(resolve => {
    const transaction = db.transaction(CACHE_STORE, 'readwrite');
    transaction.objectStore(CACHE_STORE).put(record);
    transaction.oncomplete = resolve;
    transaction.onerror = resolve;
    transaction.onabort = resolve;
  });
  db.close();
}

export async function clearPersistentStoreCache() {
  sessionStorage.removeItem(SESSION_CACHE_KEY);
  const db = await openCacheDb();
  if (!db) return;
  await new Promise(resolve => {
    const transaction = db.transaction(CACHE_STORE, 'readwrite');
    transaction.objectStore(CACHE_STORE).clear();
    transaction.oncomplete = resolve;
    transaction.onerror = resolve;
    transaction.onabort = resolve;
  });
  db.close();
  values.clear();
}

export function clearLegacyBrowserData() {
  const resetKey = 'shopora_local_data_reset_v1';
  if (localStorage.getItem(resetKey) === 'done') return;
  const keep = new Set(['shopora_store_v2:cloudinaryCleanupQueue']);
  for (let index = localStorage.length - 1; index >= 0; index--) {
    const key = localStorage.key(index);
    if (key?.startsWith('shopora_store_v2:') && !keep.has(key)) localStorage.removeItem(key);
  }
  localStorage.setItem(resetKey, 'done');
}

export async function clearLocalShopData() {
  const keep = new Set(['shopora_store_v2:cloudinaryCleanupQueue']);
  for (let index = localStorage.length - 1; index >= 0; index--) {
    const key = localStorage.key(index);
    if (key?.startsWith('shopora_store_v2:') && !keep.has(key)) localStorage.removeItem(key);
  }
  localStorage.setItem('shopora_local_data_reset_v1', 'done');
  for (let index = sessionStorage.length - 1; index >= 0; index--) {
    const key = sessionStorage.key(index);
    if (key?.startsWith('na-metal-admin-ui:') || key === 'na-metal-admin-last-ui') sessionStorage.removeItem(key);
  }
  await clearPersistentStoreCache();
}
