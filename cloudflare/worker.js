const FIREBASE_PROJECT_ID = 'web-kim-khi';
const ADMIN_EMAIL = 'navu9971@gmail.com';
const PRODUCT_ASSET_FOLDER = 'products';
const FIREBASE_CERTS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

let firebaseKeys;
let firebaseKeysExpireAt = 0;

function corsHeaders(origin, env) {
  const allowedOrigins = String(env.ALLOWED_ORIGINS || '')
    .split(',').map(value => value.trim()).filter(Boolean);
  if (!origin || !allowedOrigins.includes(origin)) return null;
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin'
  };
}

function json(body, status, cors = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...cors }
  });
}

function decodeBase64Url(value) {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - normalized.length % 4) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}

function decodeJsonSegment(value) {
  return JSON.parse(new TextDecoder().decode(decodeBase64Url(value)));
}

async function getFirebaseKeys() {
  if (firebaseKeys && Date.now() < firebaseKeysExpireAt) return firebaseKeys;
  const response = await fetch(FIREBASE_CERTS_URL, { cf: { cacheTtl: 300, cacheEverything: true } });
  if (!response.ok) throw new Error('Could not load Firebase signing keys.');
  const payload = await response.json();
  firebaseKeys = payload.keys || [];
  const maxAge = Number(response.headers.get('Cache-Control')?.match(/max-age=(\d+)/i)?.[1] || 300);
  firebaseKeysExpireAt = Date.now() + Math.max(60, maxAge) * 1000;
  return firebaseKeys;
}

async function verifyAdminToken(request) {
  const authorization = request.headers.get('Authorization') || '';
  const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) throw new Error('Admin sign-in is required.');
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('Invalid Firebase ID token.');
  const header = decodeJsonSegment(parts[0]);
  const claims = decodeJsonSegment(parts[1]);
  if (header.alg !== 'RS256' || !header.kid) throw new Error('Invalid Firebase ID token.');
  const now = Math.floor(Date.now() / 1000);
  if (claims.aud !== FIREBASE_PROJECT_ID || claims.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) throw new Error('Token belongs to a different Firebase project.');
  if (!claims.sub || claims.sub.length > 128 || !claims.exp || claims.exp <= now || claims.iat > now + 60) throw new Error('Firebase ID token has expired or is invalid.');
  if (String(claims.email || '').toLowerCase() !== ADMIN_EMAIL) throw new Error('Only the shop admin can delete Cloudinary images.');
  const jwk = (await getFirebaseKeys()).find(key => key.kid === header.kid && key.alg === 'RS256');
  if (!jwk) throw new Error('Firebase signing key was not found.');
  const cryptoKey = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const valid = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5', cryptoKey, decodeBase64Url(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`)
  );
  if (!valid) throw new Error('Firebase ID token signature is invalid.');
  return claims;
}

function cloudinaryAuthorization(env) {
  if (!env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET || !env.CLOUDINARY_CLOUD_NAME) {
    throw new Error('Cloudinary Worker secrets are not configured.');
  }
  return `Basic ${btoa(`${env.CLOUDINARY_API_KEY}:${env.CLOUDINARY_API_SECRET}`)}`;
}

async function cloudinaryRequest(env, path, options = {}) {
  const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(env.CLOUDINARY_CLOUD_NAME)}/${path}`, {
    ...options,
    headers: {
      Authorization: cloudinaryAuthorization(env),
      ...(options.body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
      ...options.headers
    }
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error?.message || `Cloudinary API returned HTTP ${response.status}.`);
  return result;
}

async function deletePublicIds(env, rawIds) {
  const publicIds = [...new Set((Array.isArray(rawIds) ? rawIds : [])
    .map(value => String(value).slice(0, 250)).filter(Boolean))];
  if (publicIds.length > 100) throw new Error('A maximum of 100 images can be deleted per request.');
  if (!publicIds.length) return 0;
  const body = new URLSearchParams();
  for (const publicId of publicIds) body.append('public_ids[]', publicId);
  const result = await cloudinaryRequest(env, 'resources/image/upload', { method: 'DELETE', body });
  const deleted = result.deleted || {};
  const failed = Object.entries(deleted).filter(([, status]) => !['deleted', 'not found', 'not_found'].includes(String(status).toLowerCase()));
  if (failed.length) throw new Error(`Cloudinary could not delete ${failed.length} image(s).`);
  return Object.keys(deleted).length;
}

async function deleteProductFolderPage(env, cursor) {
  const query = new URLSearchParams({ asset_folder: PRODUCT_ASSET_FOLDER, max_results: '500' });
  if (cursor) query.set('next_cursor', String(cursor).slice(0, 4096));
  const page = await cloudinaryRequest(env, `resources/by_asset_folder?${query}`);
  const publicIds = (page.resources || [])
    .filter(resource => resource.resource_type === 'image' && resource.type === 'upload' && resource.public_id)
    .map(resource => resource.public_id);
  let deleted = 0;
  for (let start = 0; start < publicIds.length; start += 100) {
    deleted += await deletePublicIds(env, publicIds.slice(start, start + 100));
  }
  return { deleted, nextCursor: page.next_cursor || null, complete: !page.next_cursor };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/api/cloudinary-cleanup') return new Response('Not found', { status: 404 });
    const origin = request.headers.get('Origin');
    const cors = corsHeaders(origin, env);
    if (!cors) return json({ error: 'Origin is not allowed.' }, 403);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405, cors);

    try {
      await verifyAdminToken(request);
      const payload = await request.json();
      const result = payload?.allProductImages === true
        ? await deleteProductFolderPage(env, payload?.nextCursor)
        : { deleted: await deletePublicIds(env, payload?.publicIds) };
      return json(result, 200, cors);
    } catch (error) {
      const message = String(error?.message || 'Cloudinary cleanup failed.');
      const status = /admin sign-in|only the shop admin|token belongs|signature is invalid|expired or is invalid|Invalid Firebase ID token/i.test(message) ? 401 : 400;
      return json({ error: message }, status, cors);
    }
  }
};
