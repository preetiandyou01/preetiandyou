import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createMockShopify } from '../server/admin/mockShopify.js';
import { resetTokenCache } from '../server/admin/shopify.js';
import { createMomentHandler } from '../server/admin/momentRouter.js';
import { giftPayState } from '../server/admin/momentPay.js';

const secret = 'only_for_tests';
const ENV = { SHOPIFY_CLIENT_ID: 'id', SHOPIFY_CLIENT_SECRET: 'secret', SHOPIFY_STORE_DOMAIN: 'mock.myshopify.com', RAZORPAY_KEY_ID: 'rzp_live_x', RAZORPAY_KEY_SECRET: secret };
const form = { occasion: 'newyear', toName: 'Riya', fromName: 'Aman', letter: 'What a year.', photos: ['https://cdn.shopify.com/s/files/1/0001/files/a.jpg'], sections: { wishes: 'Chai', surprise: 'Goa' }, senderPhone: '9876543210' };

function setup(env = ENV) {
  resetTokenCache();
  const mock = createMockShopify();
  const rz = { orders: {}, payments: {}, captures: 0, sales: 0 };
  const fetchImpl = async (url, init = {}) => {
    const u = String(url);
    if (!u.startsWith('https://api.razorpay.com/v1')) {
      if (String(init.body).includes('MomentOrderCreate')) { rz.sales += 1; rz.sale = JSON.parse(init.body).variables.order; }
      return mock.fetch(url, init);
    }
    const [, kind, id, sub] = u.slice('https://api.razorpay.com/v1'.length).split('/');
    const reply = (x) => new Response(JSON.stringify(x), { status: 200 });
    if (init.method === 'POST' && !id) {
      const order = { id: `order_${Object.keys(rz.orders).length + 1}`, ...JSON.parse(init.body) };
      rz.orders[order.id] = order;
      return reply(order);
    }
    if (sub === 'payments') return reply({ items: Object.values(rz.payments).filter((p) => p.order_id === id) });
    if (sub === 'capture') { rz.captures += 1; rz.payments[id].status = 'captured'; return reply(rz.payments[id]); }
    return reply(rz[kind][id]);
  };
  const handler = createMomentHandler({ env, fetchImpl });
  const call = (action, body) => new Promise((resolve) => {
    const res = { setHeader() {}, end(s) { resolve({ status: this.statusCode, body: JSON.parse(s) }); } };
    handler({ method: 'POST', url: `/api/moment?action=${action}`, headers: { 'content-type': 'application/json' }, body, socket: {} }, res);
  });
  const pay = (orderId, id, extra = {}) => {
    rz.payments[id] = { id, order_id: orderId, amount: rz.orders[orderId].amount, currency: 'INR', status: 'captured', ...extra };
    return { razorpay_order_id: orderId, razorpay_payment_id: id, razorpay_signature: crypto.createHmac('sha256', secret).update(`${orderId}|${id}`).digest('hex') };
  };
  return { call, pay, rz };
}
const make = async (t) => { const { code, key } = (await t.call('create', form)).body; return { code, key }; };

test('gift payment: the price is fixed here, and a checked payment switches the gift on once', async () => {
  const t = setup();
  const gift = await make(t);
  const order = await t.call('payOrder', { ...gift, amount: 1 });
  assert.equal(order.body.amount, 19900);
  assert.equal(t.rz.orders.order_1.notes.gift, gift.code);
  const proof = t.pay(order.body.orderId, 'pay_1', { status: 'authorized' });
  assert.deepEqual((await t.call('paid', { ...gift, ...proof })).body, { ok: true, paid: true });
  assert.equal(t.rz.captures, 1);
  assert.equal((await t.call('view', { code: gift.code })).body.state, 'live');
  assert.equal((await t.call('paid', { ...gift, ...proof })).body.paid, true);
  assert.equal(t.rz.sales, 1);
  assert.equal((await t.call('payOrder', gift)).body.code, 'live');
});

test('gift payment: a payment is found again when the page was lost', async () => {
  const t = setup();
  const gift = await make(t);
  assert.equal((await t.call('paid', gift)).body.paid, false);
  const { body } = await t.call('payOrder', gift);
  assert.equal((await t.call('paid', gift)).body.paid, false);
  t.pay(body.orderId, 'pay_bad', { status: 'failed' });
  assert.equal((await t.call('paid', gift)).body.paid, false);
  t.pay(body.orderId, 'pay_ok');
  await t.call('payOrder', gift); // they tapped Pay again
  assert.equal((await t.call('view', gift)).body.payStarted, true);
  assert.equal((await t.call('paid', gift)).body.paid, true);
  assert.equal((await t.call('view', { code: gift.code })).body.state, 'live');
});

test('gift payment: forged, failed, underpaid or borrowed payments change nothing', async () => {
  const t = setup();
  const [a, b] = [await make(t), await make(t)];
  const { body } = await t.call('payOrder', a);
  const good = t.pay(body.orderId, 'pay_a');
  assert.equal((await t.call('paid', { ...a, ...good, razorpay_signature: 'x' })).body.code, 'bad_signature');
  assert.equal((await t.call('paid', { ...a, razorpay_payment_id: 'pay_a' })).body.code, 'bad_signature');
  assert.equal((await t.call('paid', { ...b, ...good })).body.code, 'mismatch');
  assert.equal((await t.call('paid', { ...a, ...t.pay(body.orderId, 'pay_low', { amount: 100 }) })).body.code, 'mismatch');
  assert.equal((await t.call('paid', { ...a, ...t.pay(body.orderId, 'pay_f', { status: 'failed' }) })).body.code, 'not_paid');
  assert.equal((await t.call('payOrder', { code: a.code, key: 'wrong' })).status, 403);
  for (const g of [a, b]) assert.equal((await t.call('view', { code: g.code })).body.state, 'preview');
  assert.equal(t.rz.sales, 0);
});

test('gift payment: test keys work on the real website, and the order says no money came', async () => {
  const testKeys = { ...ENV, RAZORPAY_KEY_ID: 'rzp_test_x' };
  assert.equal(giftPayState({ ...testKeys, VERCEL: '1' }), 'on');
  assert.equal(giftPayState({ ...ENV, VERCEL: '1' }), 'on');
  assert.equal(giftPayState({}), 'off');
  const t = setup({ ...testKeys, VERCEL: '1' });
  const gift = await make(t);
  assert.equal((await t.call('view', gift)).body.pay, 'on');
  const { body } = await t.call('payOrder', gift);
  assert.equal((await t.call('paid', { ...gift, ...t.pay(body.orderId, 'pay_t') })).body.paid, true);
  assert.equal(t.rz.sale.test, true);
  assert.ok(t.rz.sale.tags.includes('test-payment'));
  assert.match(t.rz.sale.note, /no money was received/);

  const off = setup({ ...ENV, RAZORPAY_KEY_ID: '' });
  const unpaid = await make(off);
  assert.equal((await off.call('payOrder', unpaid)).body.code, 'pay_off');
  assert.equal((await off.call('view', unpaid)).body.pay, 'off');
});
