import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { createAdminHandler } from '../server/admin/router.js';
import { createEnquiryHandler } from '../server/admin/enquiryRouter.js';
import { createMockShopify } from '../server/admin/mockShopify.js';
import { resetTokenCache } from '../server/admin/shopify.js';
import { checkPassword, hashPassword } from '../server/admin/companyAccounts.js';

const ENV = {
  ADMIN_EMAIL: 'owner@example.com',
  ADMIN_PASSWORD: 'test-pass-123',
  SHOPIFY_CLIENT_ID: 'id',
  SHOPIFY_CLIENT_SECRET: 'secret',
  SHOPIFY_STORE_DOMAIN: 'mock.myshopify.com',
};
const NOW = new Date('2027-01-05T10:00:00Z');
const FORM = {
  company: 'Acme Tech Pvt Ltd', name: 'Riya Sharma', email: 'Riya@Acme.example', phone: '9876543210',
  kitType: 'new-joinee', quantity: '40', branding: true, elapsedMs: 30000,
};

function call(handler, { url, body, cookie = '', headers = {} }) {
  const req = Readable.from([Buffer.from(JSON.stringify(body ?? {}))]);
  req.method = 'POST';
  req.url = url;
  req.headers = { 'content-type': 'application/json', cookie, ...headers };
  req.socket = { remoteAddress: `ip-${Math.random()}` };
  return new Promise((resolve) => {
    const res = {
      headers: {},
      statusCode: 200,
      setHeader(k, v) { this.headers[k.toLowerCase()] = v; },
      end(text) { resolve({ status: this.statusCode, headers: this.headers, body: JSON.parse(text) }); },
    };
    handler(req, res);
  });
}
const cookieOf = (r) => String(r.headers['set-cookie'] || '').split(';')[0];

async function setup({ clock = () => NOW } = {}) {
  resetTokenCache();
  const mock = createMockShopify({ now: NOW });
  const site = createEnquiryHandler({ env: ENV, fetchImpl: mock.fetch, now: clock });
  const adminHandler = createAdminHandler({ env: ENV, fetchImpl: mock.fetch });
  const h = { 'x-admin-request': '1' };
  const login = await call(adminHandler, { url: '/api/admin?action=login', body: { email: ENV.ADMIN_EMAIL, password: ENV.ADMIN_PASSWORD }, headers: h });
  const adminCookie = cookieOf(login);
  const admin = (action, body = {}) => call(adminHandler, { url: `/api/admin?action=${action}`, body, cookie: adminCookie, headers: h });
  const api = (action, body, cookie = '') => call(site, { url: `/api/enquiry${action ? `?action=${action}` : ''}`, body, cookie });
  return { api, admin };
}

test('passwords are hashed with a salt and checked safely', () => {
  const a = hashPassword('welcome@123');
  assert.notEqual(a, hashPassword('welcome@123'));
  assert.ok(checkPassword('welcome@123', a));
  assert.ok(!checkPassword('welcome@124', a));
  assert.ok(!checkPassword('x', 'garbage'));
});

test('a company sets a password with its enquiry, logs in later and sees its enquiries', async () => {
  const { api, admin } = await setup();
  assert.equal((await api('', { ...FORM, password: 'short' })).status, 400);
  const sent = await api('', { ...FORM, password: 'welcome@123' });
  assert.equal(sent.status, 200, JSON.stringify(sent.body));
  assert.equal(sent.body.account.company, 'Acme Tech Pvt Ltd');
  assert.ok(!('passwordHash' in sent.body.account));
  const cookie = cookieOf(sent);
  assert.match(sent.headers['set-cookie'], /HttpOnly/);

  // A second enquiry with the same email shows up in the same portal.
  const again = await api('', { ...FORM, quantity: 10, password: 'other-pass-1' });
  assert.equal(again.status, 200);
  assert.match(again.body.loginError, /already has a company login/);

  const me = await api('me', {}, cookie);
  assert.equal(me.status, 200, JSON.stringify(me.body));
  assert.equal(me.body.enquiries.length, 2);
  assert.ok(me.body.enquiries.every((e) => !('note' in e)));

  // Shortlist through the login, without the browser token.
  const ref = me.body.enquiries[0].reference;
  const sl = await api('shortlist', { reference: ref, kits: ['new-joinee-eco-desk-kit'] }, cookie);
  assert.equal(sl.status, 200, JSON.stringify(sl.body));
  assert.equal((await api('shortlist', { reference: ref, kits: [] })).status, 404);

  assert.equal((await api('me', {})).status, 401);
  assert.equal((await api('login', { email: 'riya@acme.example', password: 'wrong-pass' })).status, 401);
  const login = await api('login', { email: ' RIYA@acme.example ', password: 'welcome@123' });
  assert.equal(login.status, 200, JSON.stringify(login.body));

  // Admin sees the login on the lead, and can turn it off.
  const leads = (await admin('leads.list')).body.leads;
  assert.ok(leads.every((l) => l.login === 'on'));
  assert.equal((await admin('leads.loginDisabled', { email: 'riya@acme.example', disabled: true })).status, 200);
  assert.equal((await api('me', {}, cookie)).status, 401);
  assert.equal((await api('login', { email: 'riya@acme.example', password: 'welcome@123' })).status, 403);
});

test('password change signs out old sessions; an admin reset link sets a new password once', async () => {
  // The admin side runs on the real clock, so the site must too for the link dates to match.
  const { api, admin } = await setup({ clock: () => new Date() });
  const sent = await api('', { ...FORM, password: 'welcome@123' });
  const oldCookie = cookieOf(sent);

  assert.equal((await api('password', { current: 'nope-nope', next: 'brand-new-1' }, oldCookie)).status, 401);
  const changed = await api('password', { current: 'welcome@123', next: 'brand-new-1' }, oldCookie);
  assert.equal(changed.status, 200, JSON.stringify(changed.body));
  assert.equal((await api('me', {}, oldCookie)).status, 401);
  assert.equal((await api('me', {}, cookieOf(changed))).status, 200);

  const link = await admin('leads.loginLink', { email: 'riya@acme.example', origin: 'https://www.preetiandyou.com' });
  assert.equal(link.status, 200, JSON.stringify(link.body));
  const token = decodeURIComponent(new URL(link.body.url).searchParams.get('reset'));
  const reset = await api('reset', { token, password: 'from-link-1' });
  assert.equal(reset.status, 200, JSON.stringify(reset.body));
  assert.equal((await api('reset', { token, password: 'again-link-1' })).status, 400);
  assert.equal((await api('login', { email: 'riya@acme.example', password: 'from-link-1' })).status, 200);
  assert.equal((await admin('leads.loginLink', { email: 'nobody@x.example' })).status, 404);
});
