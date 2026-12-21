import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { createAdminHandler } from '../server/admin/router.js';
import { createReviewHandler } from '../server/admin/reviewRouter.js';
import { createMockShopify } from '../server/admin/mockShopify.js';
import { resetTokenCache } from '../server/admin/shopify.js';
import { cleanReview, publicReview } from '../server/admin/reviews.js';
import { WELCOME, welcomeShortfall } from '../src/lib/offer.js';

const ENV = {
  ADMIN_EMAIL: 'owner@example.com',
  ADMIN_PASSWORD: 'test-pass-123',
  SHOPIFY_CLIENT_ID: 'id',
  SHOPIFY_CLIENT_SECRET: 'secret',
  SHOPIFY_STORE_DOMAIN: 'mock.myshopify.com',
};
const NOW = new Date('2027-01-05T10:00:00Z');
const REVIEW = {
  product: 'halo-collage-photo-frame', productTitle: 'Halo Collage Photo Frame', name: 'Riya Sharma', city: 'Delhi',
  rating: 5, title: 'Loved it', body: 'Print quality was lovely and it came packed so well.', order: '#1023', phone: '98765 43210', elapsedMs: 30000,
};

function call(handler, { method = 'POST', url, body, cookie = '', headers = {}, ip }) {
  const req = Readable.from(body === undefined ? [] : [Buffer.from(JSON.stringify(body))]);
  req.method = method;
  req.url = url;
  req.headers = { 'content-type': 'application/json', cookie, ...headers };
  req.socket = { remoteAddress: ip || `ip-${Math.random()}` };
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

async function setup() {
  resetTokenCache();
  const mock = createMockShopify({ now: NOW });
  const site = createReviewHandler({ env: ENV, fetchImpl: mock.fetch, now: () => NOW });
  const adminHandler = createAdminHandler({ env: ENV, fetchImpl: mock.fetch });
  const h = { 'x-admin-request': '1' };
  const login = await call(adminHandler, { url: '/api/admin?action=login', body: { email: ENV.ADMIN_EMAIL, password: ENV.ADMIN_PASSWORD }, headers: h });
  const cookie = login.headers['set-cookie'].split(';')[0];
  const admin = (action, body = {}) => call(adminHandler, { url: `/api/admin?action=${action}`, body, cookie, headers: h });
  const submit = (body, opts = {}) => call(site, { url: '/api/reviews', body, ...opts });
  const read = (query = '') => call(site, { method: 'GET', url: `/api/reviews${query}` });
  return { admin, submit, read, site };
}

test('cleanReview checks rating, name and text and tidies values', () => {
  const r = cleanReview(REVIEW);
  assert.equal(r.rating, 5);
  assert.equal(r.phone, '9876543210');
  assert.equal(r.order, '#1023');
  assert.throws(() => cleanReview({ ...REVIEW, rating: 0 }), /star rating/);
  assert.throws(() => cleanReview({ ...REVIEW, rating: 6 }), /star rating/);
  assert.throws(() => cleanReview({ ...REVIEW, name: '  ' }), /name/);
  assert.throws(() => cleanReview({ ...REVIEW, body: 'ok' }), /few words/);
  assert.throws(() => cleanReview({ ...REVIEW, phone: '123' }), /phone/);
});

test('publicReview never exposes phone or order number and shortens the surname', () => {
  const p = publicReview({ id: 'gid://shopify/Metaobject/77', ...cleanReview(REVIEW), verified: true, createdAt: NOW.toISOString() });
  assert.equal(p.name, 'Riya S.');
  assert.equal(p.id, '77');
  assert.equal(p.verified, true);
  assert.equal('phone' in p, false);
  assert.equal('order' in p, false);
});

test('a new review stays hidden until the owner approves it', async () => {
  const { admin, submit, read } = await setup();
  const sent = await submit(REVIEW);
  assert.equal(sent.status, 200);
  assert.deepEqual(sent.body, { ok: true });

  const before = await read('?product=halo-collage-photo-frame');
  assert.equal(before.body.count, 0);

  const list = await admin('reviews.list');
  assert.equal(list.body.pendingCount, 1);
  const [pending] = list.body.reviews;
  assert.equal(pending.status, 'pending');
  assert.equal(pending.phone, '9876543210'); // the owner can see it to verify

  const ok = await admin('reviews.update', { id: pending.id, status: 'approved', verified: true });
  assert.equal(ok.body.review.status, 'approved');
  assert.equal(ok.body.review.verified, true);
});

test('approved reviews are listed per product with an average, without private fields', async () => {
  resetTokenCache();
  const mock = createMockShopify({ now: NOW });
  const site = createReviewHandler({ env: ENV, fetchImpl: mock.fetch, now: () => NOW });
  const adminHandler = createAdminHandler({ env: ENV, fetchImpl: mock.fetch });
  const h = { 'x-admin-request': '1' };
  const login = await call(adminHandler, { url: '/api/admin?action=login', body: { email: ENV.ADMIN_EMAIL, password: ENV.ADMIN_PASSWORD }, headers: h });
  const cookie = login.headers['set-cookie'].split(';')[0];
  const admin = (action, body = {}) => call(adminHandler, { url: `/api/admin?action=${action}`, body, cookie, headers: h });

  await call(site, { url: '/api/reviews', body: REVIEW });
  await call(site, { url: '/api/reviews', body: { ...REVIEW, rating: 4, name: 'Aman', body: 'Nice frame, quick delivery too.' } });
  await call(site, { url: '/api/reviews', body: { ...REVIEW, product: 'other-gift', name: 'Neha K', body: 'Cute hamper for my sister.' } });
  const { body } = await admin('reviews.list');
  for (const r of body.reviews.filter((x) => x.name !== 'Neha K')) await admin('reviews.update', { id: r.id, status: 'approved' });

  // New handler = empty cache, like a new serverless instance.
  const fresh = createReviewHandler({ env: ENV, fetchImpl: mock.fetch, now: () => NOW });
  const res = await call(fresh, { method: 'GET', url: '/api/reviews?product=halo-collage-photo-frame' });
  assert.equal(res.status, 200);
  assert.equal(res.body.count, 2);
  assert.equal(res.body.average, 4.5);
  assert.equal(res.body.store.count, 2); // the unapproved one is not counted
  for (const r of res.body.reviews) {
    assert.equal('phone' in r, false);
    assert.equal('order' in r, false);
  }
  assert.match(res.headers['cache-control'], /s-maxage/);
});

test('review form spam guards: honeypot, instant submit, per-IP limit, bad input', async () => {
  const { submit, admin } = await setup();
  assert.deepEqual((await submit({ ...REVIEW, website: 'spam.example' })).body, { ok: true });
  assert.deepEqual((await submit({ ...REVIEW, elapsedMs: 400 })).body, { ok: true });
  assert.equal((await admin('reviews.list')).body.reviews.length, 0);

  assert.equal((await submit({ ...REVIEW, rating: 0 })).status, 400);
  for (let i = 0; i < 5; i += 1) assert.equal((await submit(REVIEW, { ip: '9.9.9.9' })).status, 200);
  assert.equal((await submit(REVIEW, { ip: '9.9.9.9' })).status, 429);
});

test('reviews admin actions need a signed-in owner', async () => {
  const { admin } = await setup();
  const adminHandler = createAdminHandler({ env: ENV });
  const res = await call(adminHandler, { url: '/api/admin?action=reviews.list', body: {}, headers: { 'x-admin-request': '1' } });
  assert.equal(res.status, 401);
  assert.equal((await admin('reviews.update', { id: 'nope', status: 'approved' })).status, 400);
});

test('welcome offer shortfall', () => {
  assert.equal(WELCOME.code, 'WELCOME100');
  assert.equal(welcomeShortfall(299), 301);
  assert.equal(welcomeShortfall(599), 1);
  assert.equal(welcomeShortfall(600), 0);
  assert.equal(welcomeShortfall(898), 0);
  assert.equal(welcomeShortfall(0), WELCOME.min);
});
