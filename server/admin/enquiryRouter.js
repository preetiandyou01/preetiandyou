// Public endpoint for the corporate enquiry form and company logins: POST /api/enquiry (JSON).
// ?action= login | logout | reset | me | password | shortlist; no action = new enquiry.
// Saves the enquiry in Shopify (see enquiries.js) for Admin > Leads.
// Light spam protection: a hidden honeypot field, a time-to-fill check,
// a per-IP limit and a small body limit.
import { createEnquiryStore, enquiryToken } from './enquiries.js';
import { COMPANY_COOKIE, checkNewPassword, clearSessionCookie, publicAccount, sessionCookie } from './companyAccounts.js';
import { isShopifyAdminConfigured, ShopifyError } from './shopify.js';

const MAX_BODY = 20_000;
const WINDOW_MS = 10 * 60_000;
const MAX_PER_WINDOW = 5;

function send(res, status, body, headers = {}) {
  res.statusCode = status;
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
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

const readCookie = (header, name) => {
  for (const part of String(header || '').split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) return decodeURIComponent(rest.join('='));
  }
  return '';
};
const isSecure = (req, env) => env.NODE_ENV === 'production' || String(req.headers['x-forwarded-proto'] || '').includes('https');

export function createEnquiryHandler({ env = process.env, fetchImpl = fetch, now } = {}) {
  const store = createEnquiryStore({ env, fetchImpl, ...(now ? { now } : {}) });
  const { accounts } = store;
  const hits = new Map(); // ip -> [timestamps] of new enquiries
  const logins = new Map(); // ip -> [timestamps] of failed logins / resets

  const limited = (map, ip, max) => {
    const t = Date.now();
    const recent = (map.get(ip) || []).filter((x) => t - x < WINDOW_MS);
    map.set(ip, recent);
    if (map.size > 5000) map.clear();
    return recent.length >= max;
  };
  const note = (map, ip) => map.set(ip, [...(map.get(ip) || []), Date.now()]);

  return async function handler(req, res) {
    if (req.method !== 'POST') return send(res, 405, { error: 'Use POST.' });
    if (!String(req.headers['content-type'] || '').includes('application/json')) return send(res, 415, { error: 'Send JSON.' });
    const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
    const action = new URL(req.url, 'http://local').searchParams.get('action') || '';
    const secure = isSecure(req, env);
    const ready = isShopifyAdminConfigured(env) && Boolean(accounts.secret);
    try {
      const body = await readJson(req);
      const signedIn = async () => (ready ? accounts.fromSession(readCookie(req.headers.cookie, COMPANY_COOKIE)) : null);
      const loggedIn = (account, extra = {}) => send(res, 200, { ok: true, account: publicAccount(account), ...extra }, { 'Set-Cookie': sessionCookie(accounts.session(account), { secure }) });

      if (action === 'login') {
        if (!ready) return send(res, 503, { error: 'Login is not available right now. Please message us on WhatsApp.' });
        if (limited(logins, ip, 10)) return send(res, 429, { error: 'Too many tries. Please wait 10 minutes.' });
        try {
          return loggedIn(await accounts.login(body));
        } catch (error) {
          if (error.status === 401) note(logins, ip);
          throw error;
        }
      }
      if (action === 'logout') return send(res, 200, { ok: true }, { 'Set-Cookie': clearSessionCookie({ secure }) });
      if (action === 'reset') {
        if (!ready) return send(res, 503, { error: 'Not available right now. Please message us on WhatsApp.' });
        if (limited(logins, ip, 10)) return send(res, 429, { error: 'Too many tries. Please wait 10 minutes.' });
        note(logins, ip);
        return loggedIn(await accounts.resetWithToken(body));
      }
      if (action === 'me' || action === 'password') {
        const account = await signedIn();
        if (!account) return send(res, 401, { error: 'Please log in.', code: 'signed_out' });
        if (action === 'password') return loggedIn(await accounts.changePassword(account, body));
        return send(res, 200, { account: publicAccount(account), enquiries: await store.forAccount(account) });
      }
      if (action === 'shortlist') {
        if (!isShopifyAdminConfigured(env)) return send(res, 503, { error: 'Not available right now. Please message us on WhatsApp.' });
        return send(res, 200, await store.shortlist(body, body.token ? null : await signedIn()));
      }
      if (action) return send(res, 404, { error: 'Unknown action.' });

      if (limited(hits, ip, MAX_PER_WINDOW)) return send(res, 429, { error: 'Too many enquiries. Please message us on WhatsApp instead.' });
      // Bots fill hidden fields and submit instantly; pretend it worked and save nothing.
      if (body.website || (Number(body.elapsedMs) > 0 && Number(body.elapsedMs) < 2500)) return send(res, 200, { ok: true });
      if (!isShopifyAdminConfigured(env)) return send(res, 503, { error: 'Online enquiries are not available right now. Please message us on WhatsApp.' });
      // Check the new password before saving anything, so a short one is a clean error.
      if (body.password) checkNewPassword(body.password);
      note(hits, ip);
      const lead = await store.create(body);
      const out = { ok: true, reference: lead.id.split('/').pop(), token: enquiryToken(lead.id, env) };
      if (!body.password || !ready) return send(res, 200, out);
      // The enquiry is saved either way; the login is extra.
      try {
        const account = await accounts.create({ email: lead.email, company: lead.company, name: lead.name, phone: lead.phone, password: body.password });
        return loggedIn(account, out);
      } catch (error) {
        if (error.code !== 'exists') console.error('[enquiry login]', error);
        return send(res, 200, { ...out, loginError: error.code === 'exists' ? error.message : 'Your enquiry is saved, but we could not create your login. Please try logging in later.' });
      }
    } catch (error) {
      const status = error instanceof ShopifyError && error.status < 500 ? error.status : 503;
      if (status >= 500) console.error('[enquiry]', error);
      return send(res, status, { error: status >= 500 ? 'Could not send right now. Please message us on WhatsApp.' : error.message });
    }
  };
}
