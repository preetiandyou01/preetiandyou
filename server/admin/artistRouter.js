// Artist API: POST /api/artist?action=<name>
// An artist signs in with their normal Preeti & You customer account. The browser sends the
// Shopify customer access token once ("connect"); the server checks it with Shopify and then
// keeps its own signed, HttpOnly cookie with the customer id. Every artist action looks up the
// artist from that cookie, so one artist can never read or change another artist's data.
import crypto from 'node:crypto';
import { readCookie, sessionSecret } from './auth.js';
import { createActions } from './actions.js';
import { createMarketplaceActions } from './marketplaceActions.js';
import { createCreatorStore } from './creators.js';
import { isShopifyAdminConfigured, ShopifyError, storeDomain } from './shopify.js';

export const ARTIST_COOKIE = 'pay_artist';
const SESSION_DAYS = 7;
const MAX_BODY = 4_200_000; // one photo per request (Vercel allows 4.5 MB)

const ACTIONS = {
  me: 'me',
  apply: 'apply',
  'profile.save': 'profileSave',
  upload: 'upload',
  'products.list': 'productsList',
  'products.save': 'productSave',
  orders: 'orders',
};

const b64 = (s) => Buffer.from(s).toString('base64url');
const hmac = (data, secret) => crypto.createHmac('sha256', `artist:${secret}`).update(data).digest('base64url');

function safeEqual(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

export function createArtistToken({ customerId, email }, secret, now = Date.now()) {
  const payload = b64(JSON.stringify({ v: 1, k: 'artist', cid: customerId, em: email, exp: now + SESSION_DAYS * 86400_000 }));
  return `${payload}.${hmac(payload, secret)}`;
}

export function verifyArtistToken(token, secret, now = Date.now()) {
  if (!token || !secret) return null;
  const [payload, sig] = String(token).split('.');
  if (!payload || !sig || !safeEqual(sig, hmac(payload, secret))) return null;
  try {
    const d = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (d.k !== 'artist' || typeof d.exp !== 'number' || d.exp <= now || !d.cid) return null;
    return { customerId: d.cid, email: d.em || '' };
  } catch {
    return null;
  }
}

function cookie(value, { secure, maxAge }) {
  return [
    `${ARTIST_COOKIE}=${encodeURIComponent(value)}`, 'Path=/api/artist', 'HttpOnly', 'SameSite=Strict', `Max-Age=${maxAge}`,
    ...(secure ? ['Secure'] : []),
  ].join('; ');
}

/** Ask Shopify (Storefront API) who owns this customer access token. */
export async function customerFromToken(token, { env = process.env, fetchImpl = fetch } = {}) {
  const domain = storeDomain(env);
  const storefrontToken = env.SHOPIFY_STOREFRONT_TOKEN || env.VITE_SHOPIFY_STOREFRONT_TOKEN;
  const version = env.SHOPIFY_STOREFRONT_API_VERSION || env.VITE_SHOPIFY_API_VERSION || '2025-10';
  if (!domain || !storefrontToken) throw new ShopifyError('Store login is not set up on the server.', { status: 503, code: 'setup_required' });
  const res = await fetchImpl(`https://${domain}/api/${version}/graphql.json`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Shopify-Storefront-Access-Token': storefrontToken },
    body: JSON.stringify({
      query: 'query ArtistCustomer($token: String!) { customer(customerAccessToken: $token) { id email } }',
      variables: { token: String(token) },
    }),
  });
  const data = await res.json().catch(() => null);
  return data?.data?.customer || null;
}

function send(res, status, body, headers = {}) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
  res.end(JSON.stringify(body));
}

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return req.body ? JSON.parse(req.body) : {};
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw new ShopifyError('Photo bahut badi hai.', { status: 413, code: 'too_large' });
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString('utf8');
  return text ? JSON.parse(text) : {};
}

const isSecure = (req, env) => env.NODE_ENV === 'production' || env.VERCEL === '1' || req.headers['x-forwarded-proto'] === 'https';
const clientIp = (req) => String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'local').split(',')[0].trim();

export function createArtistHandler({ env = process.env, fetchImpl = fetch, now } = {}) {
  const { artist: actions, directory } = createMarketplaceActions({ env, fetchImpl, now });
  const store = createActions({ env, fetchImpl, ...(now ? { now } : {}) });
  const creators = createCreatorStore({ env, fetchImpl, ...(now ? { now } : {}) });
  const failed = new Map();

  return async function handler(req, res) {
    try {
      if (req.method !== 'POST') return send(res, 405, { error: 'Use POST.' }, { Allow: 'POST' });
      if (req.headers['x-artist-request'] !== '1') return send(res, 403, { error: 'Forbidden.' });
      const url = new URL(req.url, 'http://local');
      const action = url.searchParams.get('action') || '';
      const body = await readBody(req);
      const secret = sessionSecret(env);
      const secure = isSecure(req, env);
      if (!secret || !isShopifyAdminConfigured(env)) {
        return send(res, 503, { error: 'Artist section abhi setup nahi hua hai. Thodi der baad try karo.', code: 'setup_required' });
      }

      if (action === 'connect') {
        const ip = clientIp(req);
        const block = failed.get(ip);
        if (block && block.until > Date.now()) return send(res, 429, { error: 'Bahut tries ho gaye. 1 minute baad try karo.' });
        const customer = body.token ? await customerFromToken(body.token, { env, fetchImpl }) : null;
        if (!customer?.id) {
          const count = (block?.count || 0) + 1;
          failed.set(ip, { count, until: count >= 10 ? Date.now() + 60_000 : 0 });
          return send(res, 401, { error: 'Please login again.', code: 'signed_out' });
        }
        failed.delete(ip);
        const token = createArtistToken({ customerId: customer.id, email: customer.email || '' }, secret);
        return send(res, 200, { ok: true }, { 'Set-Cookie': cookie(token, { secure, maxAge: SESSION_DAYS * 86400 }) });
      }

      // Anyone may read the public artist list (approved artists, public fields only).
      if (action === 'public.artists') return send(res, 200, await directory(), { 'Cache-Control': 'public, max-age=60, s-maxage=300' });

      if (action === 'logout') return send(res, 200, { ok: true }, { 'Set-Cookie': cookie('', { secure, maxAge: 0 }) });

      const session = verifyArtistToken(readCookie(req.headers.cookie, ARTIST_COOKIE), secret);
      if (!session) return send(res, 401, { error: 'Please login again.', code: 'signed_out' });

      // Any signed-in shopper (artist or not): their own Preeti & You coins.
      if (action === 'coins') return send(res, 200, await store.customerCoins({ customerId: session.customerId }));

      // Creator (influencer) program: the shopper's own application, code and commission.
      if (action === 'creator.me') return send(res, 200, await creators.me(session));
      if (action === 'creator.apply') return send(res, 200, await creators.apply(body, session));
      if (action === 'creator.upi') return send(res, 200, await creators.saveUpi(body, session));

      const method = ACTIONS[action];
      if (!method) return send(res, 404, { error: 'Unknown action.' });
      return send(res, 200, await actions[method](body, session));
    } catch (error) {
      if (error instanceof SyntaxError) return send(res, 400, { error: 'Bad request.' });
      if (error instanceof ShopifyError) return send(res, error.status, { error: error.message, code: error.code });
      console.error('[artist api]', error);
      return send(res, 500, { error: 'Kuch gadbad hui. Dobara try karo.' });
    }
  };
}
