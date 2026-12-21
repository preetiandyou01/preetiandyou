import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMockShopify } from '../server/admin/mockShopify.js';
import { resetTokenCache } from '../server/admin/shopify.js';
import { createGiftStore, cleanGiftCode, newGiftCode } from '../server/admin/giftLinks.js';
import { createGiftHandler } from '../server/admin/giftRouter.js';

const env = { SHOPIFY_CLIENT_ID: 'id', SHOPIFY_CLIENT_SECRET: 'secret', SHOPIFY_STORE_DOMAIN: 'mock.myshopify.com' };

function setup(clock = () => new Date('2027-01-10T10:00:00Z')) {
  resetTokenCache();
  const shop = createMockShopify();
  const store = createGiftStore({ env, fetchImpl: shop.fetch, now: () => clock() });
  const variant = shop.state.products[0].variants[0];
  return { shop, store, variant };
}

const sender = { senderName: 'Aman Verma', senderPhone: '+91 98111 22333', recipientName: 'Riya', message: 'Happy birthday!' };
const address = { fullname: 'Riya Sharma', mobile: '9876543210', pincode: '110017', flatno: 'B-12 Green Park', area: 'Aurobindo Marg', city_district: 'New Delhi', state: 'Delhi' };

test('gift codes are readable and typed codes are cleaned', () => {
  const code = newGiftCode();
  assert.match(code, /^[A-HJ-NP-Z2-9]{10}$/);
  assert.equal(cleanGiftCode(` ${code.slice(0, 5).toLowerCase()}-${code.slice(5)} `), code);
  assert.equal(cleanGiftCode('short'), '');
});

test('a gift uses Shopify prices, hides the sender phone and is claimed once', async () => {
  const { shop, store, variant } = setup();
  const made = await store.create({ ...sender, lines: [{ variantId: variant.id, quantity: 2, price: 1, attributes: [{ key: 'Name on frame', value: 'Riya' }] }] });
  assert.equal(made.total, Number(variant.price) * 2);

  const seen = await store.view(made.code.toLowerCase());
  assert.equal(seen.from, 'Aman');
  assert.equal(seen.status, 'waiting');
  assert.equal(seen.itemCount, 2);
  assert.ok(!JSON.stringify(seen).includes('98111'));

  await assert.rejects(store.claim({ code: made.code, address: { ...address, pincode: '12' } }), /PIN/);
  const done = await store.claim({ code: made.code, address });
  assert.ok(done.orderName);
  const order = shop.state.orders[0];
  assert.ok(order.tags.includes('gift-link'));
  assert.match(order.note, /Aman Verma \(\+91 9811122333\)/);
  assert.equal(order.shippingAddress.provinceCode, 'DL');
  assert.deepEqual(order.lineItemsInput[0].properties, [{ name: 'Name on frame', value: 'Riya' }]);

  await assert.rejects(store.claim({ code: made.code, address }), (e) => e.status === 409);
  assert.equal((await store.view(made.code)).status, 'claimed');
});

test('surprise gifts hide the items, and old links expire', async () => {
  let now = new Date('2027-01-10T10:00:00Z');
  const { store, variant } = setup(() => now);
  const made = await store.create({ ...sender, surprise: true, lines: [{ variantId: variant.id, quantity: 1 }] });
  const seen = await store.view(made.code);
  assert.deepEqual(seen.items, []);
  assert.equal(seen.itemCount, 1);
  now = new Date('2027-02-15T10:00:00Z');
  assert.equal((await store.view(made.code)).status, 'expired');
  await assert.rejects(store.claim({ code: made.code, address }), (e) => e.status === 410);
});

test('bad input and unknown codes get clear errors', async () => {
  const { store, variant } = setup();
  await assert.rejects(store.create({ ...sender, senderPhone: '123', lines: [{ variantId: variant.id, quantity: 1 }] }), /mobile/);
  await assert.rejects(store.create({ ...sender, lines: [{ variantId: 'gid://shopify/ProductVariant/999999', quantity: 1 }] }), /not available/);
  await assert.rejects(store.view('ABCDEFGHJK'), (e) => e.status === 404);
});

test('the public endpoint answers JSON and rejects unknown actions', async () => {
  resetTokenCache();
  const shop = createMockShopify();
  const handler = createGiftHandler({ env, fetchImpl: shop.fetch });
  const call = (action, body) => new Promise((resolve) => {
    const req = { method: 'POST', url: `/api/gift?action=${action}`, headers: { 'content-type': 'application/json' }, body, socket: {} };
    const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(text) { resolve({ status: this.statusCode, body: JSON.parse(text) }); } };
    handler(req, res);
  });
  const variant = shop.state.products[0].variants[0];
  const made = await call('create', { ...sender, lines: [{ variantId: variant.id, quantity: 1 }] });
  assert.equal(made.status, 200);
  assert.equal((await call('view', { code: made.body.code })).body.gift.to, 'Riya');
  assert.equal((await call('nope', {})).status, 404);
});

test('a small gift (under ₹500) adds ₹100 delivery to the total and the order', async () => {
  const { shop, store } = setup();
  const cheap = shop.state.products.find((p) => Number(p.variants[0].price) < 500).variants[0];
  const made = await store.create({ ...sender, lines: [{ variantId: cheap.id, quantity: 1, attributes: [] }] });
  assert.equal(made.total, Number(cheap.price) + 100);
  await store.claim({ code: made.code, address });
  const call = shop.calls.filter((c) => c.name === 'GiftOrderCreate').pop();
  assert.equal(call.variables.order.shippingLines[0].priceSet.shopMoney.amount, '100.00');
});
