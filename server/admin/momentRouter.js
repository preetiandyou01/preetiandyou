// Public endpoint for digital gifts: POST /api/moment?action=<name> (JSON).
// upload: one photo (data URL) -> its Shopify CDN address
// create: the builder form -> { code, key }      update: code + key + form
// view:   code (+ key for the sender, or + password)   answer: code + the answer to the question
// voice:  a recorded voice note (data URL) -> its CDN address; song: an uploaded song up to 3 MB
// songTarget + songDone: a bigger song, uploaded by the browser    rsvp: a guest's reply to a wedding invitation
// guestList: the couple's guest list (add | edit | remove | sent), with their private key
// videoTarget: size + type -> where the browser uploads the video; videoDone: resourceUrl -> { id, url }
// customPhoto: one cropped photo for a customised product (photo frames) -> its CDN address
// payOrder + paid: pay for the gift online, then it is switched on (see momentPay.js)
// Per-IP limits keep bots from filling the store or guessing codes.
import { createMomentStore } from './moments.js';
import { createMomentPay, giftPayState } from './momentPay.js';
import { createContentStore } from './content.js';
import { sharePage } from './invitePage.js';
import { isShopifyAdminConfigured, ShopifyError } from './shopify.js';

const MAX_BODY = 60_000;
const MAX_LIST_BODY = 200_000; // a pasted guest list
const MAX_UPLOAD_BODY = 4_200_000; // one photo per request (Vercel allows 4.5 MB)
const WINDOW_MS = 10 * 60_000;
const LIMITS = { upload: 40, customPhoto: 90, voice: 12, song: 8, songTarget: 8, songDone: 8, rsvp: 30, guestList: 400, videoTarget: 8, videoDone: 8, create: 8, update: 30, view: 120, answer: 10, payOrder: 20, paid: 30 };
const UNLOCK_LIMIT = 15; // password guesses per IP per 10 minutes

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

async function readJson(req, limit) {
  if (req.body && typeof req.body === 'object') return req.body;
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new ShopifyError('That photo is too big. Please pick a smaller one.', { status: 413, code: 'too_large' });
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
  } catch {
    throw new ShopifyError('Bad request.', { status: 400, code: 'bad_request' });
  }
}

export function createMomentHandler({ env = process.env, fetchImpl = fetch, now } = {}) {
  const store = createMomentStore({ env, fetchImpl, ...(now ? { now } : {}) });
  const pay = createMomentPay({ store, env, fetchImpl });
  const files = createContentStore({ env, fetchImpl });
  const hits = new Map(); // `${action}:${ip}` -> timestamps

  const limited = (key, max) => {
    const t = Date.now();
    const recent = (hits.get(key) || []).filter((x) => t - x < WINDOW_MS);
    if (hits.size > 5000) hits.clear();
    hits.set(key, [...recent, t]);
    return recent.length >= max;
  };

  return async function handler(req, res) {
    if (req.method === 'GET' || req.method === 'HEAD') {
      // A chat app drawing the card under a shared link. After the rewrite the address may be either form.
      const at = new URL(req.url, 'http://local');
      const code = /^\/m\/([A-Za-z0-9]{4,16})/.exec(at.pathname)?.[1] || (at.searchParams.get('action') === 'page' && at.searchParams.get('code'));
      if (code) {
        const view = await store.view({ code }).catch(() => null);
        res.statusCode = 200;
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        return res.end(sharePage(String(code).slice(0, 16), view));
      }
    }
    if (req.method !== 'POST') return send(res, 405, { error: 'Use POST.' });
    if (!String(req.headers['content-type'] || '').includes('application/json')) return send(res, 415, { error: 'Send JSON.' });
    const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
    const action = new URL(req.url, 'http://local').searchParams.get('action') || '';
    if (!LIMITS[action]) return send(res, 404, { error: 'Unknown action.' });
    if (limited(`${action}:${ip}`, LIMITS[action])) return send(res, 429, { error: 'Too many tries. Please wait a few minutes or message us on WhatsApp.' });
    if (!isShopifyAdminConfigured(env)) return send(res, 503, { error: 'Digital gifts are not available right now. Please message us on WhatsApp.' });
    try {
      const body = await readJson(req, action === 'upload' || action === 'customPhoto' || action === 'voice' || action === 'song' ? MAX_UPLOAD_BODY : action === 'guestList' ? MAX_LIST_BODY : MAX_BODY);
      if (action === 'voice') return send(res, 200, await store.uploadVoice(body));
      if (action === 'song') return send(res, 200, await store.uploadSong(body));
      if (action === 'songTarget') return send(res, 200, await store.songTarget(body));
      if (action === 'songDone') return send(res, 200, await store.songDone(body));
      if (action === 'rsvp') {
        if (body.website) return send(res, 200, { ok: true });
        return send(res, 200, await store.rsvp(body));
      }
      if (action === 'guestList') return send(res, 200, await store.guestList(body));
      if (action === 'videoTarget') return send(res, 200, await store.videoTarget(body));
      if (action === 'videoDone') return send(res, 200, await store.videoDone(body));
      if (action === 'view' && body.password !== undefined && limited(`unlock:${ip}`, UNLOCK_LIMIT)) {
        return send(res, 429, { error: 'Too many tries. Please wait a few minutes.' });
      }
      if (action === 'customPhoto') return send(res, 200, await files.upload({ dataUrl: body.dataUrl, filename: 'custom-order-photo' }));
      if (action === 'upload') return send(res, 200, await files.upload({ dataUrl: body.dataUrl, filename: 'digital-gift-photo' }));
      if (action === 'create') {
        // Bots fill hidden fields; pretend it worked and save nothing.
        if (body.website) return send(res, 200, { ok: true, code: '', key: '' });
        return send(res, 200, { ok: true, ...(await store.create(body)) });
      }
      if (action === 'update') return send(res, 200, await store.update(body));
      if (action === 'payOrder') return send(res, 200, await pay.order(body));
      if (action === 'paid') return send(res, 200, await pay.paid(body));
      if (action === 'view') {
        const view = await store.view(body);
        return send(res, 200, view.owner ? { ...view, pay: giftPayState(env) } : view);
      }
      return send(res, 200, await store.answer(body));
    } catch (error) {
      const status = error instanceof ShopifyError && error.status < 500 ? error.status : 503;
      if (status >= 500) console.error('[moment]', error);
      return send(res, status, { error: status >= 500 ? 'Could not do that right now. Please try again or message us on WhatsApp.' : error.message, code: error.code });
    }
  };
}
