// Public endpoint for gift links: POST /api/gift?action=create | view | claim (JSON).
// create: the sender's bag and details -> a gift code.
// view:   a code -> what the receiver may see.
// claim:  a code + the receiver's address -> a Shopify order.
// Per-IP limits keep bots from making links or guessing codes.
import { createGiftStore } from './giftLinks.js';
import { isShopifyAdminConfigured, ShopifyError } from './shopify.js';

const MAX_BODY = 30_000;
const WINDOW_MS = 10 * 60_000;
const LIMITS = { create: 6, view: 60, claim: 10 };

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

async function readJson(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw new ShopifyError('Too much data.', { status: 413, code: 'too_large' });
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
  } catch {
    throw new ShopifyError('Bad request.', { status: 400, code: 'bad_request' });
  }
}

export function createGiftHandler({ env = process.env, fetchImpl = fetch, now } = {}) {
  const store = createGiftStore({ env, fetchImpl, ...(now ? { now } : {}) });
  const hits = new Map(); // `${action}:${ip}` -> timestamps

  const limited = (key, max) => {
    const t = Date.now();
    const recent = (hits.get(key) || []).filter((x) => t - x < WINDOW_MS);
    if (hits.size > 5000) hits.clear();
    hits.set(key, [...recent, t]);
    return recent.length >= max;
  };

  return async function handler(req, res) {
    if (req.method !== 'POST') return send(res, 405, { error: 'Use POST.' });
    if (!String(req.headers['content-type'] || '').includes('application/json')) return send(res, 415, { error: 'Send JSON.' });
    const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
    const action = new URL(req.url, 'http://local').searchParams.get('action') || '';
    if (!LIMITS[action]) return send(res, 404, { error: 'Unknown action.' });
    if (limited(`${action}:${ip}`, LIMITS[action])) return send(res, 429, { error: 'Too many tries. Please wait a few minutes or message us on WhatsApp.' });
    if (!isShopifyAdminConfigured(env)) return send(res, 503, { error: 'Gift links are not available right now. Please message us on WhatsApp.' });
    try {
      const body = await readJson(req);
      if (action === 'create') {
        // Bots fill hidden fields; pretend it worked and save nothing.
        if (body.website) return send(res, 200, { ok: true, code: '' });
        return send(res, 200, { ok: true, ...(await store.create(body)) });
      }
      if (action === 'view') return send(res, 200, { gift: await store.view(body.code) });
      return send(res, 200, await store.claim(body));
    } catch (error) {
      const status = error instanceof ShopifyError && error.status < 500 ? error.status : 503;
      if (status >= 500) console.error('[gift]', error);
      return send(res, status, { error: status >= 500 ? 'Could not do that right now. Please try again or message us on WhatsApp.' : error.message, code: error.code });
    }
  };
}
