import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { createAdminHandler } from '../server/admin/router.js';
import { createMockShopify } from '../server/admin/mockShopify.js';
import { checkCredentials, createSessionToken, verifySessionToken } from '../server/admin/auth.js';
import { insights, orderStatus, summarize, normalizeOrder } from '../server/admin/actions.js';
import { resetTokenCache } from '../server/admin/shopify.js';

const ENV = {
  ADMIN_EMAIL: 'owner@example.com',
  ADMIN_PASSWORD: 'test-pass-123',
  SHOPIFY_CLIENT_ID: 'id',
  SHOPIFY_CLIENT_SECRET: 'secret',
  SHOPIFY_STORE_DOMAIN: 'mock.myshopify.com',
};

function call(handler, action, body = {}, { cookie = '', headers = {}, method = 'POST' } = {}) {
  const req = Readable.from([Buffer.from(JSON.stringify(body))]);
  req.method = method;
  req.url = `/api/admin?action=${action}`;
  req.headers = { 'x-admin-request': '1', cookie, ...headers };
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

async function signedIn(env = ENV) {
  resetTokenCache();
  const mock = createMockShopify();
  const handler = createAdminHandler({ env, fetchImpl: mock.fetch });
  const login = await call(handler, 'login', { email: 'Owner@Example.com', password: 'test-pass-123' });
  assert.equal(login.status, 200);
  const cookie = login.headers['set-cookie'].split(';')[0];
  return { mock, handler, cookie, api: (action, body) => call(handler, action, body, { cookie }) };
}

test('credentials: env password, email check, legacy fallback', () => {
  assert.ok(checkCredentials('owner@example.com', 'test-pass-123', ENV));
  assert.ok(!checkCredentials('owner@example.com', 'wrong', ENV));
  assert.ok(!checkCredentials('someone@else.com', 'test-pass-123', ENV));
  assert.ok(!checkCredentials('', '', ENV));
  // without ADMIN_PASSWORD the old hash is used; a random password must fail
  assert.ok(!checkCredentials('a@b.com', 'x', {}));
});

test('session tokens expire and cannot be forged', () => {
  const t = createSessionToken('s1', 1000);
  assert.ok(verifySessionToken(t, 's1', 2000));
  assert.ok(!verifySessionToken(t, 's2', 2000));
  assert.ok(!verifySessionToken(t, 's1', 1000 + 8 * 86400_000));
  const [payload] = t.split('.');
  assert.ok(!verifySessionToken(`${payload}.AAAA`, 's1', 2000));
});

test('API refuses requests without sign-in, CSRF header or POST', async () => {
  const handler = createAdminHandler({ env: ENV, fetchImpl: createMockShopify().fetch });
  assert.equal((await call(handler, 'dashboard')).status, 401);
  assert.equal((await call(handler, 'dashboard', {}, { headers: { 'x-admin-request': '' } })).status, 403);
  assert.equal((await call(handler, 'dashboard', {}, { method: 'GET' })).status, 405);
  const bad = await call(handler, 'login', { email: 'owner@example.com', password: 'nope' });
  assert.equal(bad.status, 401);
  assert.equal(bad.headers['set-cookie'], undefined);
});

test('login sets a secure HttpOnly cookie and session reports signed in', async () => {
  const { handler, cookie } = await signedIn({ ...ENV, VERCEL: '1' });
  const login = await call(handler, 'login', { email: 'owner@example.com', password: 'test-pass-123' });
  assert.match(login.headers['set-cookie'], /HttpOnly; SameSite=Strict; Max-Age=604800; Secure/);
  const s = await call(handler, 'session', {}, { cookie });
  assert.deepEqual(s.body, { signedIn: true, shopify: true, setupRequired: false });
  const out = await call(handler, 'logout', {}, { cookie });
  assert.match(out.headers['set-cookie'], /Max-Age=0/);
});

test('without any private key the login works only for browser tools', async () => {
  const handler = createAdminHandler({ env: { ADMIN_PASSWORD: 'x' }, fetchImpl: createMockShopify().fetch });
  // ADMIN_PASSWORD alone is enough as a signing secret
  const ok = await call(handler, 'login', { email: 'any@x.com', password: 'x' });
  assert.equal(ok.body.serverSession, true);
  assert.equal(ok.body.shopify, false);
});

test('dashboard adds up sales, unpaid, to-ship, expenses and profit', async () => {
  const { api } = await signedIn();
  const r = await api('dashboard');
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const s = r.body.summary;
  // seed: today 2×1499 + 80 delivery (unpaid, new); 2 days ago 2499 (paid, shipped); 9 days ago 1899 (delivered)
  assert.equal(s.todaySales, 3078);
  assert.equal(s.unpaidAmount, 3078);
  assert.equal(s.unpaidOrders, 1);
  assert.equal(s.toShip, 1);
  assert.ok(s.lowStock.some((p) => p.title === 'Tulip Dream Gift Box'));
  assert.ok(!s.lowStock.some((p) => p.title.includes('hamper item')));
  assert.equal(r.body.recentOrders.length, 3);
});

test('create a WhatsApp order: customer, items, delivery, stock goes down', async () => {
  const { api, mock } = await signedIn();
  const products = (await api('products.list')).body.products;
  const box = products.find((p) => p.title.startsWith('Haldi'));
  const before = box.variants[0].stock;
  const r = await api('orders.create', {
    customer: { name: 'Neha Gupta', phone: '98100 00001', address: '12 MG Road', city: 'Delhi', pincode: '110001' },
    items: [{ variantId: box.variants[0].id, price: 1499, quantity: 2 }, { title: 'Name engraving', price: 100, quantity: 1 }],
    shipping: 60,
    paid: true,
    note: 'Deliver before 20 Dec',
  });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.order.total, 1499 * 2 + 100 + 60);
  assert.equal(r.body.order.status, 'new');
  assert.equal(r.body.order.paid, true);
  assert.equal(r.body.order.customer.phone, '+919810000001');
  const sent = mock.calls.find((c) => c.name === 'AdminOrderCreate').variables;
  // No email: Shopify cannot upsert by phone, so the customer is found or created, then associated.
  assert.equal(sent.order.customer.toUpsert, undefined);
  assert.match(sent.order.customer.toAssociate.id, /^gid:\/\/shopify\/Customer\//);
  assert.ok(mock.calls.some((c) => c.name === 'OrderCustomerCreate'));
  assert.deepEqual(sent.order.tags, ['whatsapp-order', 'status:new']);
  assert.equal(sent.order.transactions[0].amountSet.shopMoney.amount, '3158.00');
  const after = (await api('products.list')).body.products.find((p) => p.id === box.id).variants[0].stock;
  assert.equal(after, before - 2);
  const customers = (await api('customers.list', { search: 'Neha' })).body.customers;
  assert.equal(customers.length, 1);
  assert.equal(customers[0].orders, 1);
});

test('order form checks: name, phone and items are required', async () => {
  const { api } = await signedIn();
  const noPhone = await api('orders.create', { customer: { name: 'A', phone: '123' }, items: [{ title: 'x', price: 1, quantity: 1 }] });
  assert.equal(noPhone.status, 400);
  assert.match(noPhone.body.error, /10-digit/);
  const noItems = await api('orders.create', { customer: { name: 'A', phone: '9876543210' }, items: [] });
  assert.equal(noItems.status, 400);
});

test('order status moves through tags; cancel and mark paid work', async () => {
  const { api } = await signedIn();
  const [first] = (await api('orders.list')).body.orders;
  assert.equal(first.status, 'new');
  assert.equal((await api('orders.status', { id: first.id, status: 'packed' })).status, 200);
  let again = (await api('orders.list')).body.orders.find((o) => o.id === first.id);
  assert.equal(again.status, 'packed');
  assert.ok(!again.tags.includes('status:new'));
  assert.equal((await api('orders.paid', { id: first.id })).status, 200);
  assert.equal((await api('orders.status', { id: first.id, status: 'cancelled' })).status, 200);
  again = (await api('orders.list')).body.orders.find((o) => o.id === first.id);
  assert.equal(again.status, 'cancelled');
  assert.equal(again.paid, true);
  assert.equal((await api('orders.status', { id: first.id, status: 'lost' })).status, 400);
});

test('products: price, cost and hide/show', async () => {
  const { api } = await signedIn();
  const [p] = (await api('products.list')).body.products;
  const v = p.variants[0];
  assert.equal((await api('products.save', { productId: p.id, variants: [{ id: v.id, price: '999', cost: '450' }] })).status, 200);
  assert.equal((await api('products.save', { productId: p.id, status: 'DRAFT' })).status, 200);
  const p2 = (await api('products.list')).body.products.find((x) => x.id === p.id);
  assert.equal(p2.variants[0].price, 999);
  assert.equal(p2.variants[0].cost, 450);
  assert.equal(p2.status, 'DRAFT');
  assert.equal((await api('products.save', { productId: p.id, variants: [{ id: v.id, price: -1 }] })).status, 400);
});

test('products: the collage builder switch is a tag, other tags kept', async () => {
  const { api } = await signedIn();
  const p = (await api('products.list')).body.products.find((x) => x.tags.includes('hamper-item'));
  const out = await api('products.save', { productId: p.id, customise: { on: true, tags: p.tags } });
  assert.equal(out.status, 200);
  assert.deepEqual(out.body.tags, ['hamper-item', 'collage-builder']);
  const again = await api('products.save', { productId: p.id, customise: { on: false, tags: out.body.tags } });
  assert.deepEqual(again.body.tags, ['hamper-item']);
  assert.equal((await api('products.save', { productId: p.id, customise: { on: true } })).status, 400);
});

test('orders: a photo-customised line shows its photos, preview and text', () => {
  const order = normalizeOrder({
    id: 'gid://shopify/Order/1', name: '#1', createdAt: '2026-12-20T00:00:00Z', tags: [],
    totalPriceSet: { shopMoney: { amount: '199' } },
    lineItems: { nodes: [{ title: 'Frame', quantity: 1, originalUnitPriceSet: { shopMoney: { amount: '199' } }, customAttributes: [
      { key: 'Photos', value: '2 added' }, { key: 'Name', value: 'Riya & Aman' }, { key: 'Message', value: 'Happy anniversary!' },
      { key: '_Photo 2', value: '/images/gift-art/valentine.jpg' }, { key: '_Photo 1', value: '/images/gift-art/anniversary.jpg' },
      { key: '_Preview', value: '/images/gift-art/anniversary.jpg' },
    ] }] },
  });
  const line = order.items[0];
  assert.deepEqual(line.photos, ['/images/gift-art/anniversary.jpg', '/images/gift-art/valentine.jpg']);
  assert.equal(line.preview, '/images/gift-art/anniversary.jpg');
  assert.deepEqual(line.details.map((d) => d.key), ['Photos', 'Name', 'Message']);
});

test('stock: set, stale value is refused, untracked item gets activated', async () => {
  const { api, mock } = await signedIn();
  const products = (await api('products.list')).body.products;
  const tracked = products.find((p) => p.title.startsWith('Tulip')).variants[0];
  const ok = await api('stock.set', { inventoryItemId: tracked.inventoryItemId, quantity: 10, current: tracked.stock, tracked: true });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  const stale = await api('stock.set', { inventoryItemId: tracked.inventoryItemId, quantity: 4, current: 2, tracked: true });
  assert.equal(stale.status, 409);
  assert.ok(mock.calls.filter((c) => c.name === 'AdminSetStock').every((c) => c.variables.key));

  const rose = products.find((p) => p.title.startsWith('Crochet')).variants[0];
  assert.equal(rose.tracked, false);
  const r = await api('stock.set', { inventoryItemId: rose.inventoryItemId, quantity: 7, current: null, tracked: false });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const after = (await api('products.list')).body.products.find((p) => p.title.startsWith('Crochet')).variants[0];
  assert.equal(after.tracked, true);
  assert.equal(after.stock, 7);
  assert.equal((await api('stock.set', { inventoryItemId: rose.inventoryItemId, quantity: -3 })).status, 400);
});

test('expenses: definition is created once, add, list and delete', async () => {
  const { api, mock } = await signedIn();
  const list = await api('expenses.list');
  assert.equal(list.status, 200);
  assert.equal(list.body.expenses.length, 2);
  const add = await api('expenses.add', { date: '2026-12-05', category: 'Delivery', amount: 320, note: 'Porter' });
  assert.equal(add.status, 200, JSON.stringify(add.body));
  assert.equal(add.body.expense.amount, 320);
  await api('expenses.list');
  assert.equal(mock.calls.filter((c) => c.name === 'AdminCreateExpenseDefinition').length, 1);
  assert.equal((await api('expenses.add', { date: '2026-12-05', category: 'Party', amount: 5 })).status, 400);
  assert.equal((await api('expenses.add', { date: 'today', category: 'Delivery', amount: 5 })).status, 400);
  assert.equal((await api('expenses.delete', { id: add.body.expense.id })).status, 200);
  assert.equal((await api('expenses.list')).body.expenses.length, 2);
});

test('missing Shopify keys gives a clear setup message', async () => {
  const handler = createAdminHandler({ env: { ADMIN_PASSWORD: 'p', ADMIN_SESSION_SECRET: 'k' }, fetchImpl: createMockShopify().fetch });
  const login = await call(handler, 'login', { email: 'a@b.c', password: 'p' });
  const cookie = login.headers['set-cookie'].split(';')[0];
  const r = await call(handler, 'dashboard', {}, { cookie });
  assert.equal(r.status, 503);
  assert.equal(r.body.code, 'setup_required');
});

test('orderStatus and summarize helpers', () => {
  assert.equal(orderStatus({ tags: ['status:shipped'] }), 'shipped');
  assert.equal(orderStatus({ tags: [], displayFulfillmentStatus: 'FULFILLED' }), 'shipped');
  assert.equal(orderStatus({ tags: ['status:packed'], cancelledAt: '2026-01-01' }), 'cancelled');
  const now = new Date('2026-12-11T10:00:00');
  const o = (createdAt, total, extra = {}) => normalizeOrder({
    id: createdAt, name: '#1', createdAt, tags: [], displayFinancialStatus: 'PAID',
    totalPriceSet: { shopMoney: { amount: String(total) } },
    lineItems: { nodes: [{ title: 'x', quantity: 1, originalUnitPriceSet: { shopMoney: { amount: String(total) } }, variant: { inventoryItem: { unitCost: { amount: '100' } } } }] },
    ...extra,
  });
  const s = summarize({
    now,
    orders: [o('2026-12-11T09:00:00', 500), o('2026-12-02T09:00:00', 1000), o('2026-11-20T09:00:00', 700), o('2026-12-03T09:00:00', 900, { cancelledAt: 'x' })],
    expenses: [{ date: '2026-12-01', category: 'Packing', amount: 200 }, { date: '2026-11-30', category: 'Packing', amount: 999 }],
  });
  assert.equal(s.todaySales, 500);
  assert.equal(s.monthSales, 1500);
  assert.equal(s.monthProductCost, 200);
  assert.equal(s.monthExpenses, 200);
  assert.equal(s.monthProfit, 1100);
});

test('insights: month-to-date KPIs vs last month, daily series, best sellers, top customers', () => {
  const now = new Date('2026-12-11T10:00:00');
  const o = (createdAt, total, customer, title = 'Rose Box') => normalizeOrder({
    id: `${createdAt}-${customer.id}`, name: '#1', createdAt, tags: [], displayFinancialStatus: 'PAID',
    totalPriceSet: { shopMoney: { amount: String(total) } },
    customer,
    lineItems: { nodes: [{ title, quantity: 1, product: { id: title, tags: [] }, originalUnitPriceSet: { shopMoney: { amount: String(total) } } }] },
  });
  const a = { id: 'cA', displayName: 'Asha', numberOfOrders: '1' };
  const b = { id: 'cB', displayName: 'Bina', numberOfOrders: '3' }; // one older order we did not fetch
  const c = { id: 'cC', displayName: 'Chitra', numberOfOrders: '2' };
  const r = insights({
    now,
    orders: [
      o('2026-12-08T09:00:00', 700, b, 'Teddy'), o('2026-12-05T09:00:00', 1000, a),
      o('2026-11-25T09:00:00', 400, c), o('2026-11-05T09:00:00', 500, b), o('2026-11-03T09:00:00', 300, c),
    ],
  });
  assert.equal(r.kpis.revenue.value, 1700);
  assert.equal(r.kpis.revenue.previous, 800); // Nov 1–11 only
  assert.equal(r.kpis.revenue.change, 112.5);
  assert.equal(r.kpis.aov.value, 850);
  assert.equal(r.kpis.newCustomers.value, 1); // Asha; Bina ordered before
  assert.equal(r.kpis.newCustomers.previous, 1); // Chitra
  assert.equal(r.kpis.repeatRate.value, 50); // Bina
  assert.equal(r.kpis.repeatRate.previous, 50); // Bina had 2 by Nov 11, Chitra only 1
  assert.equal(r.daily.length, 30);
  assert.equal(r.daily.at(-1).date, '2026-12-11');
  assert.equal(r.daily.find((d) => d.date === '2026-12-05').sales, 1000);
  assert.equal(r.daily.reduce((s, d) => s + d.orders, 0), 3); // Nov 3 and Nov 5 are older than 30 days
  assert.deepEqual(r.topProducts.map((p) => p.title), ['Rose Box', 'Teddy']);
  assert.deepEqual(r.topCustomers.map((x) => x.name), ['Asha', 'Bina']);
});
