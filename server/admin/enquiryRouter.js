// Public endpoint for the corporate enquiry form: POST /api/enquiry (JSON).
// Saves the enquiry in Shopify (see enquiries.js) for Admin > Leads.
// Light spam protection: a hidden honeypot field, a time-to-fill check,
// a per-IP limit and a small body limit.
import { createEnquiryStore, enquiryToken } from './enquiries.js';
import { isShopifyAdminConfigured, ShopifyError } from './shopify.js';

const MAX_BODY = 20_000;
const WINDOW_MS = 10 * 60_000;
const MAX_PER_WINDOW = 5;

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
    if (size > MAX_BODY) throw new ShopifyError('Message too long.', { status: 413, code: 'too_large' });
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
  } catch {
    throw new ShopifyError('Bad request.', { status: 400, code: 'bad_request' });
  }
}

export function createEnquiryHandler({ env = process.env, fetchImpl = fetch, now } = {}) {
  const store = createEnquiryStore({ env, fetchImpl, ...(now ? { now } : {}) });
  const hits = new Map(); // ip -> [timestamps]

  return async function handler(req, res) {
    if (req.method !== 'POST') return send(res, 405, { error: 'Use POST.' });
    if (!String(req.headers['content-type'] || '').includes('application/json')) return send(res, 415, { error: 'Send JSON.' });
    const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
    const t = Date.now();
    const recent = (hits.get(ip) || []).filter((x) => t - x < WINDOW_MS);
    if (recent.length >= MAX_PER_WINDOW) return send(res, 429, { error: 'Too many enquiries. Please message us on WhatsApp instead.' });
    try {
      const body = await readJson(req);
      const action = new URL(req.url, 'http://local').searchParams.get('action');
      if (action === 'shortlist') {
        if (!isShopifyAdminConfigured(env)) return send(res, 503, { error: 'Not available right now. Please message us on WhatsApp.' });
        return send(res, 200, await store.shortlist(body));
      }
      // Bots fill hidden fields and submit instantly; pretend it worked and save nothing.
      if (body.website || (Number(body.elapsedMs) > 0 && Number(body.elapsedMs) < 2500)) return send(res, 200, { ok: true });
      if (!isShopifyAdminConfigured(env)) return send(res, 503, { error: 'Online enquiries are not available right now. Please message us on WhatsApp.' });
      recent.push(t);
      hits.set(ip, recent);
      if (hits.size > 5000) hits.clear();
      const lead = await store.create(body);
      return send(res, 200, { ok: true, reference: lead.id.split('/').pop(), token: enquiryToken(lead.id, env) });
    } catch (error) {
      const status = error instanceof ShopifyError && error.status < 500 ? error.status : 503;
      if (status >= 500) console.error('[enquiry]', error);
      return send(res, status, { error: status >= 500 ? 'Could not send right now. Please message us on WhatsApp.' : error.message });
    }
  };
}
