import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { signatureMatches, createRazorpay } from '../server/admin/razorpay.js';
import { createPayHandler } from '../server/admin/payRouter.js';

const secret = 'test_secret_only_for_tests';
const sign = (o, p) => crypto.createHmac('sha256', secret).update(`${o}|${p}`).digest('hex');

test('signature: a right signature passes', () => {
  assert.equal(signatureMatches({ orderId: 'order_1', paymentId: 'pay_1', signature: sign('order_1', 'pay_1'), secret }), true);
});

test('signature: wrong, swapped or missing values fail', () => {
  assert.equal(signatureMatches({ orderId: 'order_1', paymentId: 'pay_2', signature: sign('order_1', 'pay_1'), secret }), false);
  assert.equal(signatureMatches({ orderId: 'pay_1', paymentId: 'order_1', signature: sign('order_1', 'pay_1'), secret }), false);
  assert.equal(signatureMatches({ orderId: 'order_1', paymentId: 'pay_1', signature: 'abc', secret }), false);
  assert.equal(signatureMatches({ orderId: 'order_1', paymentId: 'pay_1', signature: '', secret }), false);
  assert.equal(signatureMatches({ orderId: 'order_1', paymentId: 'pay_1', signature: sign('order_1', 'pay_1'), secret: '' }), false);
});

test('razorpay: creates an order with Basic auth and maps errors (401 / 500)', async () => {
  const calls = [];
  const env = { RAZORPAY_KEY_ID: 'rzp_test_x', RAZORPAY_KEY_SECRET: secret };
  const ok = createRazorpay({ env, fetchImpl: async (url, init) => { calls.push({ url, init }); return new Response(JSON.stringify({ id: 'order_9', amount: 50000, currency: 'INR' }), { status: 200 }); } });
  const made = await ok.createOrder({ amount: 50000, receipt: 'r1' });
  assert.equal(made.id, 'order_9');
  assert.equal(calls[0].url, 'https://api.razorpay.com/v1/orders');
  assert.equal(calls[0].init.headers.Authorization, `Basic ${Buffer.from(`rzp_test_x:${secret}`).toString('base64')}`);
  assert.deepEqual(JSON.parse(calls[0].init.body), { amount: 50000, currency: 'INR', receipt: 'r1' });

  const denied = createRazorpay({ env, fetchImpl: async () => new Response('{}', { status: 401 }) });
  await assert.rejects(denied.createOrder({ amount: 100 }), (e) => e.status === 401);
  const broken = createRazorpay({ env, fetchImpl: async () => new Response(JSON.stringify({ error: { description: 'bad amount' } }), { status: 400 }) });
  await assert.rejects(broken.createOrder({ amount: 100 }), (e) => e.status === 500 && /bad amount/.test(e.message));
});

function call(handler, action, body) {
  return new Promise((resolve) => {
    const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(s) { resolve({ status: this.statusCode, body: JSON.parse(s) }); } };
    handler({ method: 'POST', url: `/api/pay?action=${action}`, headers: { 'content-type': 'application/json' }, body, socket: {} }, res);
  });
}

test('verify: a bad or missing signature gets 400 and never creates an order', async () => {
  let shopifyCalls = 0;
  const env = { RAZORPAY_KEY_ID: 'rzp_test_x', RAZORPAY_KEY_SECRET: secret, SHOPIFY_CLIENT_ID: 'id', SHOPIFY_CLIENT_SECRET: 's', SHOPIFY_STORE_DOMAIN: 'x.myshopify.com' };
  const handler = createPayHandler({ env, fetchImpl: async () => { shopifyCalls += 1; return new Response('{}', { status: 500 }); } });
  const missing = await call(handler, 'verify', { razorpay_order_id: 'order_1' });
  assert.equal(missing.status, 400);
  const wrong = await call(handler, 'verify', { razorpay_order_id: 'order_1', razorpay_payment_id: 'pay_1', razorpay_signature: sign('order_1', 'pay_X') });
  assert.equal(wrong.status, 400);
  assert.equal(wrong.body.code, 'bad_signature');
  assert.equal(shopifyCalls, 0);
});

test('pay: not set up -> 503, unknown action -> 404', async () => {
  const off = createPayHandler({ env: {}, fetchImpl: async () => new Response('{}') });
  assert.equal((await call(off, 'order', {})).status, 503);
  assert.equal((await call(off, 'nope', {})).status, 404);
});

test('verify: a good payment makes one paid Shopify order, and a repeat call returns the same order', async () => {
  const { createMockShopify } = await import('../server/admin/mockShopify.js');
  const shop = createMockShopify();
  const cartId = 'gid://shopify/Cart/abc123?key=k1';
  const rz = { order: null, payment: null, captured: 0 };
  const fetchImpl = async (url, init = {}) => {
    const u = String(url);
    if (u.startsWith('https://shop.example/api/')) {
      return new Response(JSON.stringify({ data: { cart: {
        id: cartId, discountCodes: [],
        cost: { subtotalAmount: { amount: '299.0' }, totalAmount: { amount: '299.0' } },
        lines: { nodes: [{ quantity: 1, attributes: [], cost: { subtotalAmount: { amount: '299.0' }, totalAmount: { amount: '299.0' } }, merchandise: { id: 'gid://shopify/ProductVariant/1', title: 'Default Title', product: { title: 'Star Charm Bracelet' } } }] },
      } } }));
    }
    if (u === 'https://api.razorpay.com/v1/orders') {
      const b = JSON.parse(init.body);
      rz.order = { id: 'order_T1', amount: b.amount, currency: 'INR', notes: b.notes };
      return new Response(JSON.stringify(rz.order));
    }
    if (u.startsWith('https://api.razorpay.com/v1/orders/')) return new Response(JSON.stringify(rz.order));
    if (u.endsWith('/capture')) { rz.captured += 1; return new Response(JSON.stringify({ ...rz.payment, status: 'captured' })); }
    if (u.startsWith('https://api.razorpay.com/v1/payments/')) return new Response(JSON.stringify(rz.payment));
    return shop.fetch(url, init);
  };
  const env = { RAZORPAY_KEY_ID: 'rzp_test_x', RAZORPAY_KEY_SECRET: secret, SHOPIFY_CLIENT_ID: 'mock', SHOPIFY_CLIENT_SECRET: 'mock-secret', SHOPIFY_STORE_DOMAIN: 'mock.myshopify.com', VITE_SHOPIFY_STORE_DOMAIN: 'shop.example', VITE_SHOPIFY_STOREFRONT_TOKEN: 't' };
  const handler = createPayHandler({ env, fetchImpl });
  const address = { fullname: 'Test Buyer', mobile: '9810072491', email: '', pincode: '110001', flatno: '12 Test Lane', area: 'Connaught Place', landmark: '', city_district: 'New Delhi', state: 'Delhi' };

  const noAddress = await call(handler, 'order', { cartId });
  assert.equal(noAddress.status, 400, 'no Razorpay order without an address');

  const made = await call(handler, 'order', { cartId, address });
  assert.equal(made.status, 200);
  assert.equal(made.body.amount, 39900, '₹299 + ₹100 delivery, in paise');
  assert.equal(made.body.keyId, 'rzp_test_x');
  assert.equal(JSON.stringify(made.body).includes(secret), false, 'the secret never goes to the browser');

  rz.payment = { id: 'pay_T1', order_id: 'order_T1', amount: 39900, status: 'authorized', method: 'upi' };
  const body = { razorpay_order_id: 'order_T1', razorpay_payment_id: 'pay_T1', razorpay_signature: sign('order_T1', 'pay_T1'), cartId, address };
  const first = await call(handler, 'verify', body);
  assert.equal(first.status, 200, JSON.stringify(first.body));
  assert.ok(first.body.orderName);
  assert.equal(first.body.paid, 399);
  assert.equal(rz.captured, 1);
  const order = shop.state.orders.find((o) => o.name === first.body.orderName);
  assert.equal(order.displayFinancialStatus, 'PAID');

  rz.payment.status = 'captured';
  const again = await call(handler, 'verify', body);
  assert.equal(again.body.orderName, first.body.orderName, 'no second order for the same payment');

  const otherBag = await call(handler, 'verify', { ...body, cartId: 'gid://shopify/Cart/zzz' });
  assert.equal(otherBag.status, 200, 'already-made order is returned before anything else');
});
