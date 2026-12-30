import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import { getAuth, setPersistence, browserLocalPersistence, signInWithEmailAndPassword, sendPasswordResetEmail, signOut, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
import { getFirestore, collection, doc, getDoc, getDocs, getDocsFromServer, query, where, setDoc, writeBatch, onSnapshot } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';
import { cacheGet, cacheSet, clearLegacyBrowserData, readPersistentStoreCache, readSessionStoreCache, warmAdminStoreCache, writePersistentStoreCache, STORE_CACHE_KEYS } from './cache.js?v=reports-cache-v1';

const firebaseConfig = {
  apiKey: 'AIzaSyCXjmbAsHgKWU9yo-3K5Cm9tAH9Vxhm400',
  authDomain: 'web-kim-khi.firebaseapp.com',
  projectId: 'web-kim-khi',
  storageBucket: 'web-kim-khi.firebasestorage.app',
  messagingSenderId: '205670899718',
  appId: '1:205670899718:web:a923890f77d835ebd6e387',
  measurementId: 'G-7E0L9TEPRP'
};

export const ADMIN_EMAIL = 'navu9971@gmail.com';
export const CLOUDINARY_CLOUD_NAME = 'r1iemopd';
export const CLOUDINARY_UPLOAD_PRESET = 'kimkhi_products';
// Set this to the deployed Cloudflare Worker URL after deployment. The cleanup
// queue stays local and retries from the admin page while this is empty.
export const CLOUDINARY_CLEANUP_ENDPOINT = 'https://na-metal-cloudinary-cleanup.na-metal-bryan.workers.dev/api/cloudinary-cleanup';
export const firebaseApp = initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp);
let writeQueue = Promise.resolve();
let loadingRemote = false;
let writeFailure = null;
let knownProducts = new Map();
let liveScope = '';
let liveUnsubscribers = [];
const queueCloudinaryCleanup = ids => { const key = 'shopora_store_v2:cloudinaryCleanupQueue'; const pending = JSON.parse(localStorage.getItem(key) || '[]'); localStorage.setItem(key, JSON.stringify([...new Set([...pending, ...ids])])); };
const cloneProduct = product => JSON.parse(JSON.stringify(product));
const stableJson = value => {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${stableJson(value[key])}`).join(',')}}`;
  return JSON.stringify(value);
};

export function warmAdminCache() {
  const warmed = warmAdminStoreCache();
  if (warmed) knownProducts = new Map((cacheGet('products') || []).map(product => [String(product.id), cloneProduct(product)]));
  return warmed;
}

export const readyFirebase = () => setPersistence(auth, browserLocalPersistence);
const phoneDigits = value => {
  const digits = String(value || '').replace(/\D/g, '');
  // Treat the common Vietnamese international form (+84...) as the same
  // number as its domestic form (0...).
  return digits.startsWith('84') && digits.length === 11 ? `0${digits.slice(2)}` : digits;
};
export async function createOrderLookupKey(orderId, phone) {
  const input = `${String(orderId || '').trim().toUpperCase()}|${phoneDigits(phone)}`;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function lookupOrder(orderId, phone) {
  const normalizedId = String(orderId || '').trim().toUpperCase();
  const normalizedPhone = phoneDigits(phone);
  if (!normalizedId || !normalizedPhone) return null;
  const lookupKey = await createOrderLookupKey(normalizedId, normalizedPhone);
  const snapshot = await getDoc(doc(db, 'orderLookups', lookupKey));
  if (!snapshot.exists()) return null;
  const order = snapshot.data();
  return String(order.id || '').toUpperCase() === normalizedId && phoneDigits(order.buyer?.phone) === normalizedPhone ? order : null;
}

async function ensureOrderLookupDocuments(orders) {
  const normalizedOrders = await Promise.all(orders.map(async order => {
    if (!order?.id || !order?.buyer?.phone) return order;
    return { ...order, lookupKey: await createOrderLookupKey(order.id, order.buyer.phone) };
  }));
  for (let start = 0; start < normalizedOrders.length; start += 200) {
    const batch = writeBatch(db);
    let writes = 0;
    for (const order of normalizedOrders.slice(start, start + 200)) {
      if (!order?.lookupKey) continue;
      batch.set(doc(db, 'orders', String(order.id)), order);
      batch.set(doc(db, 'orderLookups', order.lookupKey), order);
      writes += 2;
    }
    if (writes) await batch.commit();
  }
  return normalizedOrders;
}

async function reconcileLegacyOrderSales(orders) {
  const legacyOrders = orders.filter(order => order && typeof order.salesCounted !== 'boolean');
  if (!legacyOrders.length) return orders;

  const productSnapshot = await getDocs(collection(db, 'products'));
  const products = productSnapshot.docs.map(item => item.data());
  const productsById = new Map(products.map(product => [String(product.id), { ...product }]));
  const changedProductIds = new Set();
  const updatedOrders = orders.map(order => {
    if (!order || typeof order.salesCounted === 'boolean') return order;
    const counted = order.status === 'completed';
    if (!counted) {
      for (const item of order.items || []) {
        const product = productsById.get(String(item.productId));
        if (product) {
          product.sold = Math.max(0, Number(product.sold || 0) - Number(item.quantity || 0));
          product.updatedAt = new Date().toISOString();
          changedProductIds.add(String(product.id));
        }
      }
    }
    return { ...order, salesCounted: counted };
  });

  for (let start = 0; start < updatedOrders.length; start += 200) {
    const batch = writeBatch(db);
    for (const order of updatedOrders.slice(start, start + 200)) {
      if (order?.id && typeof order.salesCounted === 'boolean') {
        batch.set(doc(db, 'orders', String(order.id)), order);
        if (order.lookupKey) batch.set(doc(db, 'orderLookups', order.lookupKey), order);
      }
    }
    await batch.commit();
  }
  const allProducts = [...productsById.values()];
  const changedProducts = allProducts.filter(product => changedProductIds.has(String(product.id)));
  for (let start = 0; start < changedProducts.length; start += 400) {
    const batch = writeBatch(db);
    changedProducts.slice(start, start + 400).forEach(product => batch.set(doc(db, 'products', String(product.id)), product));
    await batch.commit();
  }
  cacheSet('products', allProducts);
  knownProducts = new Map(allProducts.map(product => [String(product.id), cloneProduct(product)]));
  return updatedOrders;
}

export const currentUser = () => new Promise(resolve => {
  const unsubscribe = onAuthStateChanged(auth, user => { unsubscribe(); resolve(user); });
});
export const sendAdminPasswordReset = async email => {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (normalizedEmail !== ADMIN_EMAIL) throw new Error('Vui lòng dùng email quản trị đã đăng ký.');
  await sendPasswordResetEmail(auth, normalizedEmail);
};
export const loginAdmin = async (email, password) => {
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  if (credential.user.email?.toLowerCase() !== ADMIN_EMAIL) {
    await signOut(auth);
    throw new Error('Tài khoản này không được cấp quyền quản trị.');
  }
  return credential.user;
};
export const logoutAdmin = async () => {
  await signOut(auth);
  const products = cacheGet('products') || [];
  cacheSet('products', products.filter(product => product.status === 'published'));
  cacheSet('orders', []);
  cacheSet('monthlyReports', []);
  await writePersistentStoreCache(persistentSnapshot(false), false);
};

function persistentSnapshot(admin = false) {
  const data = Object.fromEntries(STORE_CACHE_KEYS.map(key => [key, cacheGet(key)]).filter(([, value]) => value !== undefined));
  if (!admin) delete data.orders;
  if (!admin) delete data.monthlyReports;
  return data;
}

function startLiveStoreUpdates(admin, includeOrders) {
  const scope = `${admin ? 'admin' : 'public'}:${admin && includeOrders ? 'orders' : 'no-orders'}`;
  if (scope === liveScope) return;
  liveUnsubscribers.forEach(unsubscribe => unsubscribe());
  liveUnsubscribers = [];
  liveScope = scope;

  const persistChangedData = async keys => {
    if (!keys.length) return;
    await writePersistentStoreCache(persistentSnapshot(admin), admin);
    window.dispatchEvent(new CustomEvent('store-data-updated', { detail: { keys } }));
  };

  const productQuery = admin
    ? collection(db, 'products')
    : query(collection(db, 'products'), where('status', '==', 'published'));
  liveUnsubscribers.push(onSnapshot(productQuery, snapshot => {
    const products = snapshot.docs.map(item => item.data());
    if (stableJson(cacheGet('products') || []) === stableJson(products)) return;
    cacheSet('products', products);
    knownProducts = new Map(products.map(product => [String(product.id), cloneProduct(product)]));
    void persistChangedData(['products']);
  }, error => console.warn('Không nhận được cập nhật sản phẩm từ Firestore.', error)));

  liveUnsubscribers.push(onSnapshot(collection(db, 'siteData'), snapshot => {
    const values = Object.fromEntries(snapshot.docs.map(item => [item.id, item.data().value]));
    const defaults = { categories: [], brands: [], brandMetadata: {}, banners: [], homepage: [], collections: [], settings: {} };
    const changed = [];
    for (const [key, fallback] of Object.entries(defaults)) {
      const value = Object.hasOwn(values, key) ? values[key] : fallback;
      if (stableJson(cacheGet(key)) === stableJson(value)) continue;
      cacheSet(key, value);
      changed.push(key);
    }
    void persistChangedData(changed);
  }, error => console.warn('Không nhận được cập nhật cấu hình từ Firestore.', error)));

  liveUnsubscribers.push(onSnapshot(collection(db, 'productReviews'), snapshot => {
    const reviews = snapshot.docs.map(item => item.data());
    if (stableJson(cacheGet('productReviews') || []) === stableJson(reviews)) return;
    cacheSet('productReviews', reviews);
    void persistChangedData(['productReviews']);
  }, error => console.warn('Không nhận được cập nhật đánh giá từ Firestore.', error)));

  if (admin && includeOrders) {
    liveUnsubscribers.push(onSnapshot(collection(db, 'orders'), snapshot => {
      const orders = snapshot.docs.map(item => item.data());
      if (stableJson(cacheGet('orders') || []) === stableJson(orders)) return;
      cacheSet('orders', orders);
      void persistChangedData(['orders']);
    }, error => console.warn('Không nhận được cập nhật đơn hàng từ Firestore.', error)));
    liveUnsubscribers.push(onSnapshot(collection(db, 'monthlyReports'), snapshot => {
      const reports = snapshot.docs.map(item => item.data());
      if (stableJson(cacheGet('monthlyReports') || []) === stableJson(reports)) return;
      cacheSet('monthlyReports', reports);
      void persistChangedData(['monthlyReports']);
    }, error => console.warn('Không nhận được báo cáo tháng từ Firestore.', error)));
  }
}

export async function hydrateStore({ admin = false, includeOrders = false, forceRemote = false } = {}) {
  clearLegacyBrowserData();
  loadingRemote = true;
  try {
    const sessionCache = readSessionStoreCache();
    const canServeRequest = record => Boolean(record?.data?.products
      && (!admin || record.admin)
      && (!admin || !includeOrders || record.data.orders !== undefined));
    const persistentCache = canServeRequest(sessionCache) ? null : await readPersistentStoreCache();
    const localCache = [sessionCache, persistentCache]
      .filter(canServeRequest)
      .sort((left, right) => right.updatedAt - left.updatedAt)[0] || null;
    // Show the most recent cached snapshot immediately, even after its refresh TTL.
    // Firestore listeners below replace stale values in the background.
    const cacheUsable = Boolean(localCache?.data?.products);
    if (cacheUsable && !forceRemote) {
      const cached = localCache.admin && !admin
        ? { ...localCache.data, products: (localCache.data.products || []).filter(product => product.status === 'published') }
        : localCache.data;
      if (!admin) delete cached.orders;
      if (!admin) delete cached.monthlyReports;
      for (const key of STORE_CACHE_KEYS) if (cached[key] !== undefined) cacheSet(key, cached[key]);
      if (admin) cacheSet('monthlyReports', cached.monthlyReports || []);
      knownProducts = new Map((cached.products || []).map(product => [String(product.id), cloneProduct(product)]));
      startLiveStoreUpdates(admin, includeOrders);
      if (admin && includeOrders) {
        void (async () => {
          try {
            const orders = await getDocs(collection(db, 'orders'));
            const indexedOrders = await ensureOrderLookupDocuments(orders.docs.map(item => item.data()));
            const reconciledOrders = await reconcileLegacyOrderSales(indexedOrders);
            if (stableJson(cacheGet('orders') || []) !== stableJson(reconciledOrders)) {
              cacheSet('orders', reconciledOrders);
              await writePersistentStoreCache(persistentSnapshot(true), true);
              window.dispatchEvent(new CustomEvent('store-data-updated', { detail: { keys: ['orders', 'products'] } }));
            }
          } catch (error) { console.warn('Chưa đồng bộ nền được đơn hàng.', error); }
        })();
      }
      return true;
    }
    const productQuery = admin
      ? collection(db, 'products')
      : query(collection(db, 'products'), where('status', '==', 'published'));
    const readCollection = reference => forceRemote ? getDocsFromServer(reference) : getDocs(reference);
    const [siteSnapshot, productSnapshot, reviewSnapshot, orderSnapshot, monthlyReportSnapshot] = await Promise.all([
      readCollection(collection(db, 'siteData')), readCollection(productQuery), readCollection(collection(db, 'productReviews')),
      admin && includeOrders ? readCollection(collection(db, 'orders')) : Promise.resolve(null),
      admin && includeOrders
        ? readCollection(collection(db, 'monthlyReports')).catch(error => {
          console.warn('Chưa đọc được báo cáo tháng; vẫn tiếp tục tải dữ liệu cửa hàng.', error);
          return null;
        })
        : Promise.resolve(null)
    ]);
    const cloudProducts = productSnapshot.docs.map(item => item.data());
    for (const item of siteSnapshot.docs) cacheSet(item.id, item.data().value);
    for (const key of ['categories', 'brands', 'banners', 'homepage', 'collections']) if (!siteSnapshot.docs.some(item => item.id === key)) cacheSet(key, []);
    if (!siteSnapshot.docs.some(item => item.id === 'brandMetadata')) cacheSet('brandMetadata', {});
    if (!siteSnapshot.docs.some(item => item.id === 'settings')) cacheSet('settings', {});
    cacheSet('products', cloudProducts);
    knownProducts = new Map(cloudProducts.map(product => [String(product.id), cloneProduct(product)]));
    cacheSet('productReviews', reviewSnapshot.docs.map(item => item.data()));
    if (admin && includeOrders) {
      const indexedOrders = await ensureOrderLookupDocuments(orderSnapshot.docs.map(item => item.data()));
      cacheSet('orders', await reconcileLegacyOrderSales(indexedOrders));
      cacheSet('monthlyReports', (monthlyReportSnapshot?.docs || []).map(item => item.data()));
    }
    void writePersistentStoreCache(persistentSnapshot(admin), admin);
    startLiveStoreUpdates(admin, includeOrders);
    if (forceRemote) {
      const refreshedKeys = ['products', 'categories', 'brands', 'brandMetadata', 'banners', 'homepage', 'collections', 'settings', 'productReviews'];
      if (admin && includeOrders) refreshedKeys.push('orders', 'monthlyReports');
      window.dispatchEvent(new CustomEvent('store-data-updated', { detail: { keys: refreshedKeys, source: 'manual-refresh' } }));
    }
    return true;
  } catch (error) {
    console.error('Firestore chưa đọc được; tiếp tục với dữ liệu lưu trong trình duyệt.', error);
    window.dispatchEvent(new CustomEvent('cloud-load-error', { detail: { error } }));
    return false;
  } finally { loadingRemote = false; }
}

export async function uploadDescriptionImages(html, prefix = 'product') {
  const matches = [...String(html).matchAll(/src=(['"])(data:image\/[^'"]+)\1/gi)];
  let result = String(html);
  for (let index = 0; index < matches.length; index++) {
    const match = matches[index];
    const url = await uploadProductImage(match[2], `${prefix}-description-${index + 1}.jpg`, prefix, 'description');
    result = result.replace(match[2], url);
  }
  return result;
}

export function writeStoreValue(key, value) {
  if (loadingRemote) return Promise.resolve();
  writeQueue = writeQueue.then(async () => {
    if (key === 'products') {
      if (auth.currentUser?.email?.toLowerCase() !== ADMIN_EMAIL) throw new Error('Phiên đăng nhập admin không hợp lệ, không thể lưu sản phẩm. Hãy đăng nhập lại.');
      const nextProducts = new Map(value.map(item => [String(item.id), item]));
      const operations = [];
      for (const [id, product] of nextProducts) {
        if (JSON.stringify(knownProducts.get(id)) !== JSON.stringify(product)) operations.push({ type: 'set', id, product });
      }
      for (const id of knownProducts.keys()) if (!nextProducts.has(id)) operations.push({ type: 'delete', id });
      for (let start = 0; start < operations.length; start += 400) {
        const batch = writeBatch(db);
        for (const operation of operations.slice(start, start + 400)) {
          const reference = doc(db, 'products', operation.id);
          if (operation.type === 'set') batch.set(reference, operation.product);
          else batch.delete(reference);
        }
        await batch.commit();
      }
      knownProducts = new Map([...nextProducts].map(([id, product]) => [id, cloneProduct(product)]));
    } else if (['categories', 'brands', 'brandMetadata', 'banners', 'homepage', 'collections', 'settings'].includes(key)) {
      await setDoc(doc(db, 'siteData', key), { value });
    } else if (key === 'monthlyReports') {
      if (auth.currentUser?.email?.toLowerCase() !== ADMIN_EMAIL) return;
      for (const report of value) {
        if (report?.month) await setDoc(doc(db, 'monthlyReports', String(report.month)), report);
      }
    } else if (key === 'orders') {
      for (const order of value) {
        const reference = doc(db, 'orders', String(order.id));
        await setDoc(reference, order);
        if (order.lookupKey) await setDoc(doc(db, 'orderLookups', order.lookupKey), order);
      }
    } else if (key === 'productReviews') {
      for (let start = 0; start < value.length; start += 400) {
        const batch = writeBatch(db);
        for (const review of value.slice(start, start + 400)) {
          const reference = doc(db, 'productReviews', String(review.id));
          if (auth.currentUser?.email?.toLowerCase() === ADMIN_EMAIL || !(await getDoc(reference)).exists()) batch.set(reference, review);
        }
        await batch.commit();
      }
    }
    const admin = auth.currentUser?.email?.toLowerCase() === ADMIN_EMAIL;
    if (STORE_CACHE_KEYS.includes(key) && (admin || (key !== 'orders' && key !== 'monthlyReports'))) await writePersistentStoreCache(persistentSnapshot(admin), admin);
  }).catch(error => {
    writeFailure = error;
    console.error(`Firestore: không lưu được ${key}`, error);
    window.dispatchEvent(new CustomEvent('cloud-save-error', { detail: { key, error } }));
  });
  return writeQueue;
}

export async function saveAdminProduct(product) {
  if (auth.currentUser?.email?.toLowerCase() !== ADMIN_EMAIL) throw new Error('Phiên đăng nhập admin không hợp lệ. Hãy đăng nhập lại rồi thử lưu sản phẩm.');
  const id = String(product?.id || '');
  if (!id) throw new Error('Sản phẩm chưa có mã định danh.');
  await setDoc(doc(db, 'products', id), product);
  knownProducts.set(id, cloneProduct(product));
}

export async function deleteProductsFromFirestore(productIds) {
  if (auth.currentUser?.email?.toLowerCase() !== ADMIN_EMAIL) {
    throw new Error('Phiên đăng nhập admin không hợp lệ. Hãy đăng nhập lại rồi thử xóa sản phẩm.');
  }
  const ids = [...new Set((Array.isArray(productIds) ? productIds : [])
    .map(id => String(id || '').trim())
    .filter(Boolean))];
  if (!ids.length) return;
  writeQueue = writeQueue.then(async () => {
    for (let start = 0; start < ids.length; start += 400) {
      const batch = writeBatch(db);
      for (const id of ids.slice(start, start + 400)) {
        batch.delete(doc(db, 'products', id));
      }
      await batch.commit();
    }
    ids.forEach(id => knownProducts.delete(id));
  }).catch(error => {
    writeFailure = error;
    console.error('Firestore: không xóa được sản phẩm', error);
    window.dispatchEvent(new CustomEvent('cloud-save-error', { detail: { key: 'products', error } }));
  });
  await writeQueue;
  if (writeFailure) {
    const error = writeFailure;
    writeFailure = null;
    throw error;
  }
}

export async function flushCloudWrites() {
  await writeQueue;
  if (writeFailure) {
    const error = writeFailure;
    writeFailure = null;
    throw error;
  }
}

export async function optimizeCloudinaryImage(dataUrl, { maxEdge = 1600, maxDataUrlLength = 950000 } = {}) {
  if (!String(dataUrl).startsWith('data:image/')) return dataUrl;
  const image = await new Promise((resolve, reject) => {
    const element = new Image();
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error('Không đọc được dữ liệu ảnh để tối ưu.'));
    element.src = dataUrl;
  });
  const edge = Math.max(image.naturalWidth, image.naturalHeight);
  const sourceType = String(dataUrl.slice(5, dataUrl.indexOf(';'))).toLowerCase();
  if (edge <= maxEdge && dataUrl.length <= maxDataUrlLength && sourceType === 'image/webp') return dataUrl;

  let width = Math.max(1, Math.round(image.naturalWidth * Math.min(1, maxEdge / edge)));
  let height = Math.max(1, Math.round(image.naturalHeight * Math.min(1, maxEdge / edge)));
  let lastResult = dataUrl;
  while (true) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Trình duyệt không thể tối ưu ảnh này.');
    context.drawImage(image, 0, 0, width, height);
    let quality = 0.84;
    let optimized = canvas.toDataURL('image/webp', quality);
    const webpSupported = optimized.startsWith('data:image/webp;');
    if (!webpSupported) {
      context.fillStyle = '#fff';
      context.fillRect(0, 0, width, height);
      context.drawImage(image, 0, 0, width, height);
      optimized = canvas.toDataURL('image/jpeg', quality);
    }
    lastResult = optimized;
    while (lastResult.length > maxDataUrlLength && quality > 0.48) {
      quality = Math.max(0.48, quality - 0.08);
      lastResult = canvas.toDataURL(webpSupported ? 'image/webp' : 'image/jpeg', quality);
    }
    if (lastResult.length <= maxDataUrlLength || Math.max(width, height) <= 640) return lastResult;
    width = Math.max(1, Math.round(width * 0.85));
    height = Math.max(1, Math.round(height * 0.85));
  }
}

export async function uploadProductImage(dataUrl, filename = 'product-image.jpg', productId = 'product', slot = 'image') {
  if (!String(dataUrl).startsWith('data:image/')) return dataUrl;
  const optimizedDataUrl = await optimizeCloudinaryImage(dataUrl);
  const response = await fetch(optimizedDataUrl);
  const blob = await response.blob();
  const body = new FormData();
  const safeAssetPart = value => String(value || 'product').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 72) || 'product';
  const randomAssetSuffix = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
  const publicId = `${safeAssetPart(productId)}-${safeAssetPart(slot)}-${randomAssetSuffix}`;
  const extension = blob.type === 'image/webp' ? 'webp' : blob.type === 'image/png' ? 'png' : 'jpg';
  const uploadFilename = /\.[^.]+$/.test(filename) ? filename.replace(/\.[^.]+$/, `.${extension}`) : `${filename}.${extension}`;
  body.append('file', blob, uploadFilename);
  body.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
  body.append('public_id', publicId);
  const result = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`, { method: 'POST', body });
  const payload = await result.json();
  if (!result.ok || !payload.secure_url) throw new Error(payload.error?.message || `Cloudinary không nhận được ảnh (HTTP ${result.status}). Kiểm tra preset unsigned “${CLOUDINARY_UPLOAD_PRESET}”.`);
  return payload.secure_url;
}

export function cloudinaryPublicId(url) {
  try {
    const parsed = new URL(url);
    if (parsed.hostname !== 'res.cloudinary.com') return null;
    const parts = parsed.pathname.split('/').filter(Boolean);
    const uploadIndex = parts.findIndex((part, index) => part === 'upload' && parts[index - 1] === 'image');
    if (uploadIndex < 0) return null;
    const tail = parts.slice(uploadIndex + 1);
    const versionIndex = tail.findIndex(part => /^v\d+$/.test(part));
    const idParts = versionIndex >= 0 ? tail.slice(versionIndex + 1) : tail.filter((part, index) => index > 0 || !/^(?:c_|w_|h_|q_|f_|ar_|g_|e_)/.test(part));
    if (!idParts.length) return null;
    idParts[idParts.length - 1] = idParts.at(-1).replace(/\.[a-zA-Z0-9]+$/, '');
    return decodeURIComponent(idParts.join('/')) || null;
  } catch { return null; }
}

export function productCloudinaryIds(product) {
  if (!product) return [];
  const urls = [product.image, ...(product.gallery || [])];
  const html = String(product.description || '');
  for (const match of html.matchAll(/https?:\/\/res\.cloudinary\.com\/[^\s"'<>]+/g)) urls.push(match[0]);
  return [...new Set(urls.map(cloudinaryPublicId).filter(Boolean))];
}

export async function deleteCloudinaryProductImages(publicIds) {
  const ids = [...new Set(publicIds.filter(Boolean))];
  if (!ids.length) return 0;
  if (ids.includes('__ALL_PRODUCTS_FOLDER__')) return clearAllCloudinaryProductImages();
  try {
    let deleted = 0;
    for (let index = 0; index < ids.length; index += 100) {
      const data = await callCloudinaryCleanup({ publicIds: ids.slice(index, index + 100) });
      deleted += data.deleted || 0;
    }
    return deleted;
  } catch (error) {
    queueCloudinaryCleanup(ids);
    console.warn('Ảnh cũ được xếp hàng chờ dọn Cloudinary.', error);
    return null;
  }
}

export async function clearAllCloudinaryProductImages() {
  try {
    const data = await callCloudinaryCleanup({ allProductImages: true });
    await clearCloudinaryImageCache();
    return data.deleted || 0;
  } catch (error) {
    await clearCloudinaryImageCache();
    const key = 'shopora_store_v2:cloudinaryCleanupQueue';
    const pending = JSON.parse(localStorage.getItem(key) || '[]').filter(id => id !== '__ALL_PRODUCTS_FOLDER__');
    localStorage.setItem(key, JSON.stringify([...pending, '__ALL_PRODUCTS_FOLDER__']));
    console.warn('Toàn bộ ảnh sản phẩm đã được đưa vào hàng chờ dọn Cloudinary.', error);
    return null;
  }
}

async function callCloudinaryCleanup(payload) {
  if (!CLOUDINARY_CLEANUP_ENDPOINT) throw new Error('Chưa cấu hình URL Cloudflare Worker trong assets/js/firebase.js.');
  const user = auth.currentUser;
  if (!user || user.email?.toLowerCase() !== ADMIN_EMAIL) throw new Error('Cần đăng nhập admin để dọn ảnh Cloudinary.');
  const token = await user.getIdToken();
  const send = async body => {
    const response = await fetch(CLOUDINARY_CLEANUP_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(body)
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || `Cloudflare Worker trả về HTTP ${response.status}.`);
    return result;
  };
  if (payload?.allProductImages !== true) return send(payload);
  let deleted = 0;
  let nextCursor;
  do {
    const result = await send({ allProductImages: true, ...(nextCursor ? { nextCursor } : {}) });
    deleted += result.deleted || 0;
    nextCursor = result.nextCursor || null;
  } while (nextCursor);
  return { deleted };
}

export async function clearCloudinaryImageCache() {
  if (!('serviceWorker' in navigator)) return;
  const registrations = await navigator.serviceWorker.getRegistrations();
  for (const registration of registrations) registration.active?.postMessage({ type: 'CLEAR_CLOUDINARY_IMAGE_CACHE' });
}

export async function retryCloudinaryCleanup() {
  const key = 'shopora_store_v2:cloudinaryCleanupQueue';
  const pending = JSON.parse(localStorage.getItem(key) || '[]');
  if (!pending.length) return 0;
  try {
    let deleted = 0;
    if (pending.includes('__ALL_PRODUCTS_FOLDER__')) {
      const data = await callCloudinaryCleanup({ allProductImages: true });
      deleted += data.deleted || 0;
    } else {
      for (let index = 0; index < pending.length; index += 100) {
        const data = await callCloudinaryCleanup({ publicIds: pending.slice(index, index + 100) });
        deleted += data.deleted || 0;
      }
    }
    localStorage.setItem(key, '[]');
    return deleted;
  } catch (error) {
    console.warn('Cloudinary cleanup vẫn đang chờ Worker hoặc kết nối.', error);
    return null;
  }
}
