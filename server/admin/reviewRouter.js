// Public reviews endpoint.
//   GET  /api/reviews?product=<handle>  approved reviews (cached 5 minutes)
//   POST /api/reviews                   new review, saved as pending for Admin > Reviews
// Light spam protection on POST: a hidden honeypot field, a time-to-fill check,
// a per-IP limit and a small body limit.
import { createReviewStore } from './reviews.js';
import { isShopifyAdminConfigured, ShopifyError } from './shopify.js';

const MAX_BODY = 8_000;
const WINDOW_MS = 60 * 60_000;
const MAX_PER_WINDOW = 5;

function send(res, status, body, cache = 'no-store') {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', cache);
  res.end(JSON.stringify(body));
}

async function readJson(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw new ShopifyError('Review too long.', { status: 413, code: 'too_large' });
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
  } catch {
    throw new ShopifyError('Bad request.', { status: 400, code: 'bad_request' });
  }
}

export function createReviewHandler({ env = process.env, fetchImpl = fetch, now } = {}) {
  const store = createReviewStore({ env, fetchImpl, ...(now ? { now } : {}) });
  const hits = new Map(); // ip -> [timestamps]

  return async function handler(req, res) {
    const url = new URL(req.url, 'http://local');
    const ready = isShopifyAdminConfigured(env);
    try {
      if (req.method === 'GET') {
        if (!ready) return send(res, 200, { count: 0, average: 0, store: { count: 0, average: 0 }, reviews: [] });
        const result = await store.publicList({ product: url.searchParams.get('product') || '', limit: url.searchParams.get('limit') });
        return send(res, 200, result, 'public, max-age=60, s-maxage=300, stale-while-revalidate=600');
      }
      if (req.method !== 'POST') return send(res, 405, { error: 'Use GET or POST.' });
      if (!String(req.headers['content-type'] || '').includes('application/json')) return send(res, 415, { error: 'Send JSON.' });
      if (!ready) return send(res, 503, { error: 'Reviews are not available right now. Please message us on WhatsApp.' });

      const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
      const t = Date.now();
      const recent = (hits.get(ip) || []).filter((x) => t - x < WINDOW_MS);
      if (hits.size > 5000) hits.clear();
      if (recent.length >= MAX_PER_WINDOW) return send(res, 429, { error: 'Thank you! You have sent a few reviews already. Please try again later.' });

      const body = await readJson(req);
      // Bots fill the hidden field or submit instantly: pretend it worked.
      if (body.website || (Number(body.elapsedMs) > 0 && Number(body.elapsedMs) < 3000)) return send(res, 200, { ok: true });
      hits.set(ip, [...recent, t]);
      return send(res, 200, await store.create(body));
    } catch (error) {
      if (error instanceof ShopifyError) return send(res, error.status, { error: error.message, code: error.code });
      console.error('[reviews api]', error);
      return send(res, 500, { error: 'Something went wrong. Please try again.' });
    }
  };
}
