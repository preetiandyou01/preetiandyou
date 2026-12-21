// One HTTP entry point for the admin API: POST /api/admin?action=<name>
// Works as a Vercel Node function and as Vite dev middleware.
import {
  checkCredentials, clearCookie, createSessionToken, readCookie, sessionCookie, sessionSecret, verifySessionToken,
} from './auth.js';
import { createActions } from './actions.js';
import { createMarketplaceActions } from './marketplaceActions.js';
import { isShopifyAdminConfigured, ShopifyError } from './shopify.js';
import { createContentStore } from './content.js';
import { createEnquiryStore } from './enquiries.js';
import { createReviewStore } from './reviews.js';
import { createCreatorStore } from './creators.js';
import { createMomentStore } from './moments.js';

const ACTIONS = {
  dashboard: 'dashboard',
  setup: 'setup',
  'orders.list': 'ordersList',
  'orders.create': 'ordersCreate',
  'orders.status': 'ordersSetStatus',
  'orders.paid': 'ordersMarkPaid',
  'customers.list': 'customersList',
  'coins.lookup': 'coinsLookup',
  'products.list': 'productsList',
  'products.save': 'productsSave',
  'stock.set': 'stockSet',
  'expenses.list': 'expensesList',
  'expenses.add': 'expensesAdd',
  'expenses.delete': 'expensesDelete',
};

// Artist marketplace (admin side)
const MARKET_ACTIONS = {
  'market.overview': 'overview',
  'market.artistStatus': 'artistStatus',
  'market.productReview': 'productReview',
  'market.commission': 'commission',
  'market.payoutAdd': 'payoutAdd',
  'market.payoutDelete': 'payoutDelete',
};

// Blog and site content (content.js)
const CONTENT_ACTIONS = {
  'content.posts': 'postsList',
  'content.post': 'postGet',
  'content.postSave': 'postSave',
  'content.postDelete': 'postDelete',
  'content.site': 'siteGet',
  'content.siteSave': 'siteSave',
  'content.upload': 'upload',
};

// Corporate enquiries from the website form (enquiries.js)
// Creator (influencer) program (creators.js)
const CREATOR_ACTIONS = {
  'creators.list': 'adminList',
  'creators.approve': 'adminApprove',
  'creators.status': 'adminSetStatus',
  'creators.rate': 'adminSetRate',
  'creators.payout': 'adminPayout',
  'creators.delete': 'adminDelete',
};

// Customer reviews from the website (reviews.js)
const REVIEW_ACTIONS = {
  'reviews.list': 'adminList',
  'reviews.update': 'adminUpdate',
  'reviews.delete': 'adminDelete',
};

const LEAD_ACTIONS = {
  'leads.list': 'adminList',
  'leads.update': 'adminUpdate',
  'leads.delete': 'adminDelete',
  'leads.loginLink': 'adminLoginLink',
  'leads.loginDisabled': 'adminLoginDisabled',
};

// Digital gifts built on the website (moments.js)
const MOMENT_ACTIONS = {
  'moments.list': 'adminList',
  'moments.activate': 'adminActivate',
  'moments.status': 'adminSetStatus',
};

const MAX_BODY = 200_000;
const MAX_UPLOAD_BODY = 4_200_000; // one photo per request (Vercel allows 4.5 MB)

const failedLogins = new Map(); // ip -> { count, until }

function send(res, status, body, headers = {}) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
  res.end(JSON.stringify(body));
}

async function readBody(req, limit = MAX_BODY) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return req.body ? JSON.parse(req.body) : {};
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new ShopifyError('Request too large.', { status: 413, code: 'too_large' });
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString('utf8');
  return text ? JSON.parse(text) : {};
}

function isSecure(req, env) {
  return env.NODE_ENV === 'production' || env.VERCEL === '1' || req.headers['x-forwarded-proto'] === 'https';
}

function clientIp(req) {
  return String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'local').split(',')[0].trim();
}

export function createAdminHandler({ env = process.env, fetchImpl = fetch, now } = {}) {
  const actions = createActions({ env, fetchImpl, now });
  const market = createMarketplaceActions({ env, fetchImpl, now }).admin;
  const content = createContentStore({ env, fetchImpl, ...(now ? { now } : {}) });
  const leads = createEnquiryStore({ env, fetchImpl, ...(now ? { now } : {}) });
  const reviews = createReviewStore({ env, fetchImpl, ...(now ? { now } : {}) });
  const creators = createCreatorStore({ env, fetchImpl, ...(now ? { now } : {}) });
  const moments = createMomentStore({ env, fetchImpl, ...(now ? { now } : {}) });

  return async function handler(req, res) {
    try {
      if (req.method !== 'POST') return send(res, 405, { error: 'Use POST.' }, { Allow: 'POST' });
      // Simple CSRF guard: browsers can't send this header cross-site without CORS approval.
      if (req.headers['x-admin-request'] !== '1') return send(res, 403, { error: 'Forbidden.' });

      const url = new URL(req.url, 'http://local');
      const action = url.searchParams.get('action') || '';
      const body = await readBody(req, action === 'content.upload' ? MAX_UPLOAD_BODY : MAX_BODY);
      const secret = sessionSecret(env);
      const secure = isSecure(req, env);
      const signedIn = verifySessionToken(readCookie(req.headers.cookie), secret);

      if (action === 'login') {
        const ip = clientIp(req);
        const block = failedLogins.get(ip);
        if (block && block.until > Date.now()) {
          return send(res, 429, { error: 'Too many wrong tries. Wait a minute and try again.' });
        }
        if (!checkCredentials(body.email, body.password, env)) {
          const count = (block?.count || 0) + 1;
          failedLogins.set(ip, { count, until: count >= 5 ? Date.now() + 60_000 : 0 });
          await new Promise((r) => setTimeout(r, 400));
          return send(res, 401, { error: 'Incorrect email or password.' });
        }
        failedLogins.delete(ip);
        if (!secret) {
          // Password is right but the server has no private key to sign a session with yet.
          return send(res, 200, { ok: true, serverSession: false, shopify: false, setupRequired: true });
        }
        return send(
          res,
          200,
          { ok: true, serverSession: true, shopify: isShopifyAdminConfigured(env) },
          { 'Set-Cookie': sessionCookie(createSessionToken(secret), { secure }) }
        );
      }

      if (action === 'logout') return send(res, 200, { ok: true }, { 'Set-Cookie': clearCookie({ secure }) });

      if (action === 'session') {
        return send(res, 200, { signedIn, shopify: signedIn && isShopifyAdminConfigured(env), setupRequired: !secret });
      }

      if (!signedIn) return send(res, 401, { error: 'Please sign in again.', code: 'signed_out' });

      if (MARKET_ACTIONS[action]) return send(res, 200, await market[MARKET_ACTIONS[action]](body));
      if (CONTENT_ACTIONS[action]) return send(res, 200, await content[CONTENT_ACTIONS[action]](body));
      if (MOMENT_ACTIONS[action]) return send(res, 200, await moments[MOMENT_ACTIONS[action]](body));
      if (REVIEW_ACTIONS[action]) return send(res, 200, await reviews[REVIEW_ACTIONS[action]](body));
      if (CREATOR_ACTIONS[action]) return send(res, 200, await creators[CREATOR_ACTIONS[action]](body));
      if (LEAD_ACTIONS[action]) return send(res, 200, await leads[LEAD_ACTIONS[action]](body));
      const method = ACTIONS[action];
      if (!method) return send(res, 404, { error: 'Unknown action.' });
      const result = await actions[method](body);
      return send(res, 200, result);
    } catch (error) {
      if (error instanceof SyntaxError) return send(res, 400, { error: 'Bad request.' });
      if (error instanceof ShopifyError) return send(res, error.status, { error: error.message, code: error.code });
      console.error('[admin api]', error);
      return send(res, 500, { error: 'Something went wrong. Please try again.' });
    }
  };
}
