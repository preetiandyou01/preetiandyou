// Public endpoint for paying online: POST /api/pay?action=order | verify (JSON).
// order:  { cartId } -> a Razorpay order for what the bag costs (worked out here, not in the browser).
// verify: Razorpay's payment id, order id and signature + cartId and address -> a paid Shopify order.
import { createPayments } from './payments.js';
import { isRazorpayConfigured } from './razorpay.js';
import { isShopifyAdminConfigured, ShopifyError } from './shopify.js';

const MAX_BODY = 30_000;
const WINDOW_MS = 10 * 60_000;
const LIMITS = { order: 20, verify: 20 };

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

export function createPayHandler({ env = process.env, fetchImpl = fetch } = {}) {
  const pay = createPayments({ env, fetchImpl });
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
    if (!isRazorpayConfigured(env) || !isShopifyAdminConfigured(env)) return send(res, 503, { error: 'Online payment is not available right now. Please message us on WhatsApp.' });
    try {
      const body = await readJson(req);
      if (action === 'order') return send(res, 200, await pay.order(body));
      return send(res, 200, await pay.verify(body));
    } catch (error) {
      const known = error instanceof ShopifyError;
      // Razorpay sign-in problems are 401, its other failures 500 (see razorpay.js).
      const status = known ? error.status : 500;
      if (status >= 500 || status === 401) console.error('[pay]', error);
      const message = known ? error.message : 'Could not do that right now. Please try again or message us on WhatsApp.';
      return send(res, status, { error: message, code: error.code });
    }
  };
}
