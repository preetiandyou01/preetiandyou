import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { createAdminHandler } from '../server/admin/router.js';
import { createArtistHandler } from '../server/admin/artistRouter.js';
import { createMockShopify } from '../server/admin/mockShopify.js';
import { resetTokenCache } from '../server/admin/shopify.js';
import { cleanApplication, cleanCode, creatorEarnings, suggestCode } from '../server/admin/creators.js';

const ENV = {
  ADMIN_EMAIL: 'owner@example.com',
  ADMIN_PASSWORD: 'test-pass-123',
  SHOPIFY_CLIENT_ID: 'id',
  SHOPIFY_CLIENT_SECRET: 'secret',
  SHOPIFY_STORE_DOMAIN: 'mock.myshopify.com',
  SHOPIFY_STOREFRONT_TOKEN: 'sf',
};
const APPLY = { name: 'Riya Sharma', phone: '98765 43210', city: 'Delhi', platform: 'instagram', handle: '@riya.gifts', followers: '5k-20k', niche: 'Lifestyle', about: 'I post gifting ideas.' };

function call(handler, path, action, body = {}, { cookie = '', headers = {} } = {}) {
  const req = Readable.from([Buffer.from(JSON.stringify(body))]);
  req.method = 'POST';
  req.url = `${path}?action=${action}`;
  req.headers = { cookie, ...headers };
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

async function setup() {
  resetTokenCache();
  const mock = createMockShopify();
  const adminHandler = createAdminHandler({ env: ENV, fetchImpl: mock.fetch });
  const site = createArtistHandler({ env: ENV, fetchImpl: mock.fetch });
  const login = await call(adminHandler, '/api/admin', 'login', { email: ENV.ADMIN_EMAIL, password: ENV.ADMIN_PASSWORD }, { headers: { 'x-admin-request': '1' } });
  const adminCookie = login.headers['set-cookie'].split(';')[0];
  const admin = (action, body) => call(adminHandler, '/api/admin', action, body, { cookie: adminCookie, headers: { 'x-admin-request': '1' } });
  const shopper = async (token) => {
    const r = await call(site, '/api/artist', 'connect', { token }, { headers: { 'x-artist-request': '1' } });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const cookie = r.headers['set-cookie'].split(';')[0];
    return (action, body) => call(site, '/api/artist', action, body, { cookie, headers: { 'x-artist-request': '1' } });
  };
  return { mock, admin, shopper };
}

test('codes and applications are checked and tidied', () => {
  assert.equal(cleanCode(' riya-10 '), 'RIYA10');
  assert.equal(cleanCode('10RIYA'), '');
  assert.equal(cleanCode('AB'), '');
  assert.equal(suggestCode('Riya Sharma'), 'RIYA10');
  assert.equal(suggestCode('  '), 'CREATOR10');
  const a = cleanApplication({ ...APPLY, handle: 'https://instagram.com/riya.gifts/?hl=en', wantedCode: 'riya15', upi: 'riya@okaxis' });
  assert.equal(a.handle, 'riya.gifts');
  assert.equal(a.phone, '9876543210');
  assert.equal(a.wantedCode, 'RIYA15');
  assert.throws(() => cleanApplication({ ...APPLY, phone: '123' }), /WhatsApp/);
  assert.throws(() => cleanApplication({ ...APPLY, handle: '' }), /handle/);
  assert.throws(() => cleanApplication({ ...APPLY, followers: 'lots' }), /follower/);
  assert.throws(() => cleanApplication({ ...APPLY, upi: 'not-upi' }), /UPI/);
});

test('commission: 5% of the order subtotal, pending until paid, nothing on cancelled orders', () => {
  const creator = { code: 'RIYA10', rate: 5, approvedAt: '2027-01-01T00:00:00Z', payouts: [{ amount: 20 }] };
  const orders = [
    { name: '#1', createdAt: '2027-01-02T10:00:00Z', discountCodes: ['riya10'], subtotal: 900, paid: true, cancelled: false },
    { name: '#2', createdAt: '2027-01-03T10:00:00Z', discountCodes: ['RIYA10'], subtotal: 450, paid: false, cancelled: false },
    { name: '#3', createdAt: '2027-01-03T11:00:00Z', discountCodes: ['RIYA10'], subtotal: 600, paid: true, cancelled: true },
    { name: '#4', createdAt: '2027-01-03T12:00:00Z', discountCodes: ['WELCOME100'], subtotal: 999, paid: true, cancelled: false },
    { name: '#5', createdAt: '2026-12-20T10:00:00Z', discountCodes: ['RIYA10'], subtotal: 999, paid: true, cancelled: false },
  ];
  const e = creatorEarnings(creator, orders);
  assert.equal(e.orders.length, 3);
  assert.equal(e.sales, 2);
  assert.equal(e.salesValue, 1350);
  assert.equal(e.earned, 45);
  assert.equal(e.pending, 22.5);
  assert.equal(e.paidOut, 20);
  assert.equal(e.balance, 25);
  assert.equal(e.orders.find((r) => r.order === '#3').commission, 0);
});

test('apply, approve with a Shopify code, earn on orders, record a payout', async () => {
  const { mock, admin, shopper } = await setup();
  const riya = await shopper('token-riya');

  assert.equal((await riya('creator.me')).body.creator, null);
  const applied = await riya('creator.apply', { ...APPLY, wantedCode: 'riya10' });
  assert.equal(applied.status, 200, JSON.stringify(applied.body));
  assert.equal(applied.body.creator.status, 'pending');
  assert.equal((await riya('creator.apply', APPLY)).status, 409);

  const list = await admin('creators.list');
  assert.equal(list.body.pendingCount, 1);
  const [c] = list.body.creators;
  assert.equal(c.suggestedCode, 'RIYA10');
  assert.equal(c.phone, '9876543210'); // the owner sees contact details

  const approved = await admin('creators.approve', { id: c.id, code: 'riya10', off: 10, rate: 5 });
  assert.equal(approved.status, 200, JSON.stringify(approved.body));
  assert.equal(approved.body.creator.code, 'RIYA10');
  const [discount] = mock.state.discounts;
  assert.equal(discount.code, 'RIYA10');
  assert.equal(discount.customerGets.value.percentage, 0.1);
  assert.equal(discount.active, true);

  // Two orders with the code (one paid, one COD not paid yet) and one cancelled.
  mock.addOrder({ items: [{ title: 'Frame', price: 1000, quantity: 1 }], paid: true, discount: 100, discountCodes: ['RIYA10'], shipping: 0, createdAt: new Date(Date.now() + 1000).toISOString() });
  mock.addOrder({ items: [{ title: 'Frame', price: 500, quantity: 1 }], paid: false, discount: 50, discountCodes: ['RIYA10'], createdAt: new Date(Date.now() + 2000).toISOString() });
  mock.addOrder({ items: [{ title: 'Frame', price: 500, quantity: 1 }], paid: true, cancelled: true, discountCodes: ['RIYA10'], createdAt: new Date(Date.now() + 3000).toISOString() });

  const me = (await riya('creator.me')).body;
  assert.equal(me.creator.code, 'RIYA10');
  assert.equal(me.earnings.earned, 45);
  assert.equal(me.earnings.pending, 22.5);
  for (const row of me.earnings.orders) assert.deepEqual(Object.keys(row).sort(), ['amount', 'commission', 'createdAt', 'order', 'status']);
  assert.equal('phone' in me.creator, false);

  const paid = await admin('creators.payout', { id: c.id, amount: 45, note: 'UPI Jan' });
  assert.equal(paid.status, 200);
  assert.equal((await riya('creator.me')).body.earnings.balance, 0);

  // Pause turns the Shopify code off; approving again turns it back on.
  await admin('creators.status', { id: c.id, status: 'paused' });
  assert.equal(mock.state.discounts[0].active, false);
  await admin('creators.status', { id: c.id, status: 'approved' });
  assert.equal(mock.state.discounts[0].active, true);
  assert.equal(mock.state.discounts.length, 1);
});

test('a code can only belong to one creator, and admin actions need the owner', async () => {
  const { admin, shopper } = await setup();
  await (await shopper('token-riya'))('creator.apply', APPLY);
  await (await shopper('token-artist-a'))('creator.apply', { ...APPLY, name: 'Asha Rao', handle: 'asha' });
  const { creators } = (await admin('creators.list')).body;
  assert.equal((await admin('creators.approve', { id: creators[0].id, code: 'GIFT10' })).status, 200);
  const clash = await admin('creators.approve', { id: creators[1].id, code: 'gift10' });
  assert.equal(clash.status, 409);
  assert.equal((await admin('creators.approve', { id: creators[1].id, code: 'GIFT20', off: 80 })).status, 400);

  const signedOut = await call(createAdminHandler({ env: ENV }), '/api/admin', 'creators.list', {}, { headers: { 'x-admin-request': '1' } });
  assert.equal(signedOut.status, 401);
});

test('a code made by hand in Shopify can be attached without making a new one', async () => {
  const { mock, admin, shopper } = await setup();
  await (await shopper('token-riya'))('creator.apply', APPLY);
  const [c] = (await admin('creators.list')).body.creators;
  const ok = await admin('creators.approve', { id: c.id, code: 'RIYA15', off: 15, rate: 5, existing: true });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.equal(mock.state.discounts.length, 0);
  const paused = await admin('creators.status', { id: c.id, status: 'paused' });
  assert.equal(paused.body.manualCode, true);
});
