import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { createAdminHandler } from '../server/admin/router.js';
import { createArtistHandler } from '../server/admin/artistRouter.js';
import { createMockShopify } from '../server/admin/mockShopify.js';
import { resetTokenCache } from '../server/admin/shopify.js';
import { addMonths, coinLedger, maxRedeemable } from '../server/admin/coins.js';

const RULES = { perOrder: 25, monthly: 20, months: 3, expiryMonths: 6, maxRedeemPercent: 20, start: '2026-01-01T00:00:00.000Z' };
const order = (name, createdAt, extra = {}) => ({ name, createdAt, paid: true, status: 'delivered', tags: [], ...extra });
const ledger = (orders, now) => coinLedger(orders, { now: new Date(now), rules: RULES });

test('25 coins per paid order, then 20 a month for 3 months', () => {
  const orders = [order('#1', '2026-02-10T10:00:00Z')];
  assert.equal(ledger(orders, '2026-02-11').balance, 25);
  assert.equal(ledger(orders, '2026-03-11').balance, 45);
  assert.equal(ledger(orders, '2026-05-11').balance, 85);
  assert.equal(ledger(orders, '2026-07-01').balance, 85, 'no more monthly coins after 3 months');
  assert.equal(ledger(orders, '2026-02-11').nextMonthly, '2026-03-10T10:00:00.000Z');
});

test('a new order restarts the 3 months', () => {
  const orders = [order('#1', '2026-02-10T10:00:00Z'), order('#2', '2026-03-20T10:00:00Z')];
  // #1: 25 + 20 (Mar 10). #2: 25, then Apr 20, May 20, Jun 20.
  assert.equal(ledger(orders, '2026-06-25').balance, 25 + 20 + 25 + 60);
});

test('unpaid, cancelled and pre-launch orders earn nothing', () => {
  const orders = [
    order('#0', '2025-12-10T10:00:00Z'),
    order('#1', '2026-02-10T10:00:00Z', { paid: false }),
    order('#2', '2026-02-11T10:00:00Z', { status: 'cancelled' }),
  ];
  assert.equal(ledger(orders, '2026-02-12').balance, 0);
});

test('used coins come off, and coins expire after 6 months', () => {
  const orders = [
    order('#1', '2026-01-10T10:00:00Z'),
    order('#2', '2026-01-20T10:00:00Z', { tags: ['coins-used:10'] }),
  ];
  const before = ledger(orders, '2026-02-01');
  assert.equal(before.balance, 25 - 10 + 25);
  assert.ok(before.history.some((h) => h.type === 'used' && h.amount === -10));
  // #1 coins (15 left) expire on Jul 10; #2 coins + its 3 monthly ones (to Apr 20) expire later.
  const after = ledger(orders, '2026-07-15');
  assert.equal(after.balance, 25 + 60);
  assert.ok(after.history.some((h) => h.type === 'expired' && h.amount === -15));
  assert.equal(ledger(orders, '2026-06-20').expiringSoon, 15);
});

test('max 20% of the bill, never more than the balance', () => {
  assert.equal(maxRedeemable(1000, 500), 200);
  assert.equal(maxRedeemable(1000, 50), 50);
  assert.equal(maxRedeemable(99, 500), 19);
  assert.equal(addMonths('2026-01-31T00:00:00Z', 1).toISOString(), '2026-02-28T00:00:00.000Z');
});

// ---- end to end through the admin + customer API (mock Shopify)

const ENV = {
  ADMIN_EMAIL: 'owner@example.com', ADMIN_PASSWORD: 'test-pass-123', SHOPIFY_CLIENT_ID: 'id', SHOPIFY_CLIENT_SECRET: 'secret',
  SHOPIFY_STORE_DOMAIN: 'mock.myshopify.com', SHOPIFY_STOREFRONT_TOKEN: 'sf',
};
function call(handler, path, action, body = {}, { cookie = '', headers = {} } = {}) {
  const req = Readable.from([Buffer.from(JSON.stringify(body))]);
  req.method = 'POST';
  req.url = `${path}?action=${action}`;
  req.headers = { cookie, ...headers };
  req.socket = { remoteAddress: `ip-${Math.random()}` };
  return new Promise((resolve) => {
    const res = { headers: {}, statusCode: 200, setHeader(k, v) { this.headers[k.toLowerCase()] = v; },
      end(text) { resolve({ status: this.statusCode, headers: this.headers, body: JSON.parse(text) }); } };
    handler(req, res);
  });
}

test('admin uses coins on a WhatsApp order; the shopper sees their balance', async () => {
  resetTokenCache();
  // Seed data sits before the coin program (13 Dec 2026); new orders are stamped 20 Dec.
  // Both dates are fixed, so the test does not depend on today's date.
  const now = () => new Date('2026-12-20T10:00:00Z');
  const mock = createMockShopify({ now: new Date('2026-12-08T10:00:00Z'), clock: now });
  const adminHandler = createAdminHandler({ env: ENV, fetchImpl: mock.fetch, now });
  const shopHandler = createArtistHandler({ env: ENV, fetchImpl: mock.fetch, now });
  const login = await call(adminHandler, '/api/admin', 'login', { email: ENV.ADMIN_EMAIL, password: ENV.ADMIN_PASSWORD }, { headers: { 'x-admin-request': '1' } });
  const cookie = login.headers['set-cookie'].split(';')[0];
  const admin = (action, body) => call(adminHandler, '/api/admin', action, body, { cookie, headers: { 'x-admin-request': '1' } });

  const variantId = (await admin('products.list')).body.products.find((p) => p.status === 'ACTIVE').variants[0].id;
  const item = { variantId, title: 'x', price: 1000, quantity: 1 };
  const riya = { name: 'Riya Sharma', phone: '98765 43210' };

  // Riya's seeded orders are from before the coin program; a new paid order earns 25.
  assert.equal((await admin('coins.lookup', { phone: riya.phone, subtotal: 1000 })).body.balance, 0);
  const first = await admin('orders.create', { customer: riya, items: [item], paid: true });
  assert.equal(first.status, 200, JSON.stringify(first.body));
  const look = (await admin('coins.lookup', { phone: riya.phone, subtotal: 1000 })).body;
  assert.equal(look.found, true);
  assert.equal(look.balance, 25);
  assert.equal(look.maxUse, 25);

  // Too many coins is refused, the right number works and lowers the bill.
  const tooMany = await admin('orders.create', { customer: riya, items: [item], paid: true, coins: 30 });
  assert.equal(tooMany.status, 400);
  const second = await admin('orders.create', { customer: riya, items: [item], paid: true, coins: 25 });
  assert.equal(second.status, 200, JSON.stringify(second.body));
  assert.equal(second.body.order.total, 975);
  assert.ok(second.body.order.tags.includes('coins-used:25'));

  // Shopper view (customer login): 25 + 25 - 25 = 25.
  const r = await call(shopHandler, '/api/artist', 'connect', { token: 'token-riya' }, { headers: { 'x-artist-request': '1' } });
  const shopCookie = r.headers['set-cookie'].split(';')[0];
  const mine = await call(shopHandler, '/api/artist', 'coins', {}, { cookie: shopCookie, headers: { 'x-artist-request': '1' } });
  assert.equal(mine.status, 200, JSON.stringify(mine.body));
  assert.equal(mine.body.balance, 25);
  assert.ok(mine.body.nextMonthly);

  // A stranger with no orders has 0 and cannot use coins.
  const none = await admin('orders.create', { customer: { name: 'New Person', phone: '9000000001' }, items: [item], paid: true, coins: 5 });
  assert.equal(none.status, 400);
});
