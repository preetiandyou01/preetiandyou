import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { createAdminHandler } from '../server/admin/router.js';
import { createArtistHandler, createArtistToken, verifyArtistToken } from '../server/admin/artistRouter.js';
import { createMockShopify } from '../server/admin/mockShopify.js';
import { resetTokenCache } from '../server/admin/shopify.js';
import { normalizeOrder } from '../server/admin/actions.js';
import { applyRates, artistEarnings, cleanProductInput, emptyConfig, rateAt, textToHtml } from '../server/admin/marketplace.js';

const ENV = {
  ADMIN_EMAIL: 'owner@example.com',
  ADMIN_PASSWORD: 'test-pass-123',
  SHOPIFY_CLIENT_ID: 'id',
  SHOPIFY_CLIENT_SECRET: 'secret',
  SHOPIFY_STORE_DOMAIN: 'mock.myshopify.com',
  SHOPIFY_STOREFRONT_TOKEN: 'sf',
};

const IMG = `data:image/jpeg;base64,${Buffer.from('fake-jpeg-bytes').toString('base64')}`;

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
  const artistHandler = createArtistHandler({ env: ENV, fetchImpl: mock.fetch });
  const login = await call(adminHandler, '/api/admin', 'login', { email: 'owner@example.com', password: 'test-pass-123' }, { headers: { 'x-admin-request': '1' } });
  const adminCookie = login.headers['set-cookie'].split(';')[0];
  const admin = (action, body) => call(adminHandler, '/api/admin', action, body, { cookie: adminCookie, headers: { 'x-admin-request': '1' } });
  const artistLogin = async (token) => {
    const r = await call(artistHandler, '/api/artist', 'connect', { token }, { headers: { 'x-artist-request': '1' } });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const cookie = r.headers['set-cookie'].split(';')[0];
    return (action, body) => call(artistHandler, '/api/artist', action, body, { cookie, headers: { 'x-artist-request': '1' } });
  };
  return { mock, admin, artistLogin, artistHandler };
}

const APPLY = { name: 'Asha Rao', storeName: 'Asha Crafts', phone: '9876500000', city: 'Pune', upiId: 'asha@upi' };
const PRODUCT = { title: 'Hand-painted Photo Frame', description: 'A frame painted by hand with flowers.', category: 'photo-frames', price: 899, stock: 4 };

test('artist login needs a valid customer token, a cookie and the CSRF header', async () => {
  const { artistHandler } = await setup();
  const bad = await call(artistHandler, '/api/artist', 'connect', { token: 'nope' }, { headers: { 'x-artist-request': '1' } });
  assert.equal(bad.status, 401);
  const noHeader = await call(artistHandler, '/api/artist', 'me', {});
  assert.equal(noHeader.status, 403);
  const noCookie = await call(artistHandler, '/api/artist', 'me', {}, { headers: { 'x-artist-request': '1' } });
  assert.equal(noCookie.status, 401);
  // tokens are signed and scoped to the artist API
  const t = createArtistToken({ customerId: 'c1', email: 'a@b.c' }, 's', 1000);
  assert.deepEqual(verifyArtistToken(t, 's', 2000), { customerId: 'c1', email: 'a@b.c' });
  assert.equal(verifyArtistToken(t, 'other', 2000), null);
  assert.equal(verifyArtistToken(t, 's', 1000 + 8 * 86400_000), null);
});

test('full flow: apply → admin approves artist → product pending → approved and published', async () => {
  const { mock, admin, artistLogin } = await setup();
  const asha = await artistLogin('token-artist-a');

  assert.equal((await asha('me')).body.artist, null);
  assert.equal((await asha('apply', APPLY)).status, 200);
  const me = (await asha('me')).body.artist;
  assert.equal(me.status, 'pending');
  assert.equal(me.slug, 'asha-crafts');

  // not approved yet: cannot upload or add products
  assert.equal((await asha('products.save', { ...PRODUCT, images: [] })).status, 403);
  assert.equal((await asha('upload', { dataUrl: IMG })).status, 403);

  const overview = (await admin('market.overview')).body;
  assert.equal(overview.artists.length, 1);
  assert.equal((await admin('market.artistStatus', { id: me.id, status: 'rejected' })).status, 400, 'reject needs a reason');
  assert.equal((await admin('market.artistStatus', { id: me.id, status: 'approved' })).status, 200);

  const up = await asha('upload', { dataUrl: IMG, filename: 'frame.jpg' });
  assert.equal(up.status, 200, JSON.stringify(up.body));
  assert.equal((await asha('upload', { dataUrl: 'data:text/html;base64,PGI+' })).status, 400);

  const saved = await asha('products.save', { ...PRODUCT, images: [up.body.url] });
  assert.equal(saved.status, 200, JSON.stringify(saved.body));
  const created = mock.state.products.find((p) => p.id === saved.body.id);
  assert.equal(created.status, 'DRAFT');
  assert.equal(created.vendor, 'Asha Crafts');
  assert.ok(created.tags.includes('cat-photo-frames'));
  assert.ok(created.tags.includes('review-pending'));
  assert.ok(!mock.state.published.has(created.id), 'pending product is not published');

  const list = (await asha('products.list')).body.products;
  assert.equal(list.length, 1);
  assert.equal(list[0].review, 'pending');

  assert.equal((await admin('market.productReview', { id: created.id, decision: 'approve' })).status, 200);
  assert.equal(created.status, 'ACTIVE');
  assert.ok(created.tags.includes('review-approved'));
  assert.deepEqual([...mock.state.published.get(created.id)].sort(), ['gid://shopify/Publication/1', 'gid://shopify/Publication/3']);
});

test('reject needs a reason, the artist sees it and can resubmit', async () => {
  const { mock, admin, artistLogin } = await setup();
  const asha = await artistLogin('token-artist-a');
  await asha('apply', APPLY);
  await admin('market.artistStatus', { id: (await asha('me')).body.artist.id, status: 'approved' });
  const url = (await asha('upload', { dataUrl: IMG })).body.url;
  const id = (await asha('products.save', { ...PRODUCT, images: [url] })).body.id;

  assert.equal((await admin('market.productReview', { id, decision: 'reject' })).status, 400);
  assert.equal((await admin('market.productReview', { id, decision: 'reject', note: 'Photo blurry hai' })).status, 200);
  let p = (await asha('products.list')).body.products[0];
  assert.equal(p.review, 'rejected');
  assert.equal(p.note, 'Photo blurry hai');

  assert.equal((await asha('products.save', { ...PRODUCT, id, title: 'Hand-painted Frame v2', images: p.images })).status, 200);
  p = (await asha('products.list')).body.products[0];
  assert.equal(p.review, 'pending');
  assert.equal(p.title, 'Hand-painted Frame v2');
  assert.equal(p.note, '');
  assert.equal(mock.state.products.find((x) => x.id === id).status, 'DRAFT');
});

test('editing a live product: price/stock apply now, content waits for approval while the old version stays live', async () => {
  const { mock, admin, artistLogin } = await setup();
  const asha = await artistLogin('token-artist-a');
  await asha('apply', APPLY);
  await admin('market.artistStatus', { id: (await asha('me')).body.artist.id, status: 'approved' });
  const url = (await asha('upload', { dataUrl: IMG })).body.url;
  const id = (await asha('products.save', { ...PRODUCT, images: [url] })).body.id;
  await admin('market.productReview', { id, decision: 'approve' });
  const live = mock.state.products.find((x) => x.id === id);
  const images = (await asha('products.list')).body.products[0].images;

  const r = await asha('products.save', { ...PRODUCT, id, title: 'New name', price: 999, stock: 2, images });
  assert.equal(r.body.review, 'edit-pending');
  assert.equal(live.title, PRODUCT.title, 'old title still live');
  assert.equal(live.status, 'ACTIVE');
  assert.equal(live.variants[0].price, '999', 'price changes straight away');
  assert.equal(live.variants[0].inventoryQuantity, 2, 'stock changes straight away');

  // price-only change does not need approval
  const r2 = await asha('products.save', { ...PRODUCT, id, title: 'New name', price: 950, stock: 2, images });
  assert.equal(r2.body.review, 'edit-pending');

  // add a new photo to the pending edit: it is saved as a Shopify file straight away
  const newPhoto = (await asha('upload', { dataUrl: IMG })).body.url;
  const r3 = await asha('products.save', { ...PRODUCT, id, title: 'New name', price: 950, stock: 2, images: [...images, newPhoto] });
  assert.equal(r3.status, 200, JSON.stringify(r3.body));
  const pending = JSON.parse(live.metafields.pending_edit);
  assert.equal(pending.images.length, 2);
  assert.ok(pending.images.every((i) => i.id.startsWith('gid://shopify/MediaImage/')));
  assert.equal(live.media.length, 1, 'live photos unchanged until approval');
  const queued = (await admin('market.overview')).body.products.find((p) => p.id === id);
  assert.equal(queued.pendingEdit.images.length, 2, 'admin sees both edit photos');
  // re-saving the same edit keeps the same file ids (no duplicates)
  const listed = (await asha('products.list')).body.products[0];
  await asha('products.save', { ...PRODUCT, id, title: 'New name', price: 950, stock: 2, images: listed.pendingEdit.images });
  assert.deepEqual(JSON.parse(live.metafields.pending_edit).images.map((i) => i.id), pending.images.map((i) => i.id));

  assert.equal((await admin('market.productReview', { id, decision: 'approve' })).status, 200);
  assert.equal(live.title, 'New name');
  assert.equal(live.media.length, 2, 'edit photos are live after approval');
  assert.ok(!live.tags.includes('review-edit-pending'));
  assert.ok(!live.metafields.pending_edit);
  assert.equal(live.status, 'ACTIVE');
});

test('one artist cannot see or change another artist\'s products', async () => {
  const { admin, artistLogin } = await setup();
  const asha = await artistLogin('token-artist-a');
  const bina = await artistLogin('token-artist-b');
  await asha('apply', APPLY);
  await bina('apply', { ...APPLY, name: 'Bina', storeName: 'Bina Knits' });
  for (const a of (await admin('market.overview')).body.artists) await admin('market.artistStatus', { id: a.id, status: 'approved' });
  const url = (await asha('upload', { dataUrl: IMG })).body.url;
  const id = (await asha('products.save', { ...PRODUCT, images: [url] })).body.id;

  assert.equal((await bina('products.list')).body.products.length, 0);
  const steal = await bina('products.save', { ...PRODUCT, id, title: 'Mine now', images: [url] });
  assert.equal(steal.status, 404);
  // existing store products (no artist tag) cannot be edited either
  const storeProduct = (await admin('products.list')).body.products.find((p) => !p.tags.includes('marketplace'));
  assert.equal((await bina('products.save', { ...PRODUCT, id: storeProduct.id, images: [url] })).status, 404);
  // the artist's own profile can't be pointed at someone else's customer id
  const me = (await bina('me')).body.artist;
  assert.equal(me.storeName, 'Bina Knits');
});

test('category commission, earnings from orders, payouts and suspension', async () => {
  const { mock, admin, artistLogin } = await setup();
  const asha = await artistLogin('token-artist-a');
  await asha('apply', APPLY);
  const artistId = (await asha('me')).body.artist.id;
  await admin('market.artistStatus', { id: artistId, status: 'approved' });
  const url = (await asha('upload', { dataUrl: IMG })).body.url;
  const id = (await asha('products.save', { ...PRODUCT, images: [url] })).body.id;
  await admin('market.productReview', { id, decision: 'approve' });

  assert.equal((await admin('market.commission', { rates: { 'photo-frames': 120 } })).status, 400);
  const c = await admin('market.commission', { defaultRate: 15, rates: { 'photo-frames': 20 } });
  assert.equal(c.body.config.rates['photo-frames'], 20);

  // a paid, delivered WhatsApp order with 2 frames
  const product = mock.state.products.find((p) => p.id === id);
  const order = await admin('orders.create', {
    customer: { name: 'Riya', phone: '9876543210' }, items: [{ variantId: product.variants[0].id, quantity: 2, price: 899 }], paid: true,
  });
  assert.equal(order.status, 200, JSON.stringify(order.body));
  assert.equal(order.body.order.items[0].vendor, 'Asha Crafts');
  await admin('orders.status', { id: order.body.order.id, status: 'delivered' });

  const mine = (await asha('orders')).body;
  assert.equal(mine.summary.sales, 1798);
  assert.equal(mine.summary.commission, 359.6);
  assert.equal(mine.summary.payable, 1438.4);
  assert.equal(mine.lines[0].rate, 20);
  assert.equal(JSON.stringify(mine).includes('9876543210'), false, 'artist does not see customer phone');

  assert.equal((await admin('market.payoutAdd', { artist: 'asha-crafts', amount: 1000, date: '2026-12-01', reference: 'UTR123' })).status, 200);
  const after = (await asha('orders')).body.summary;
  assert.equal(after.paidOut, 1000);
  assert.equal(after.balance, 438.4);

  // rate change later does not change this old order
  await admin('market.commission', { rates: { 'photo-frames': 5 } });
  assert.equal((await asha('orders')).body.summary.commission, 359.6);

  // suspend: live products are hidden; re-approve brings them back
  await admin('market.artistStatus', { id: artistId, status: 'suspended' });
  assert.equal(product.status, 'DRAFT');
  assert.equal((await asha('products.list')).status, 403);
  await admin('market.artistStatus', { id: artistId, status: 'approved' });
  assert.equal(product.status, 'ACTIVE');
});

test('pure helpers: rates by time, validation, safe HTML', () => {
  let cfg = emptyConfig();
  assert.equal(rateAt(cfg, 'photo-frames', '2026-01-01'), 15);
  cfg = applyRates(cfg, { defaultRate: 12, rates: { 'crochet-gifts': 8 } }, '2026-02-01T00:00:00Z');
  assert.equal(rateAt(cfg, 'crochet-gifts', '2026-03-01'), 8);
  assert.equal(rateAt(cfg, 'photo-frames', '2026-03-01'), 12);
  cfg = applyRates(cfg, { rates: { 'crochet-gifts': 10 } }, '2026-04-01T00:00:00Z');
  assert.equal(rateAt(cfg, 'crochet-gifts', '2026-03-15'), 8);
  assert.equal(rateAt(cfg, 'crochet-gifts', '2026-04-15'), 10);
  cfg = applyRates(cfg, { rates: { 'crochet-gifts': '' } }, '2026-05-01T00:00:00Z');
  assert.equal(rateAt(cfg, 'crochet-gifts', '2026-05-15'), 12, 'removed category rate falls back to default');
  assert.throws(() => applyRates(cfg, { rates: { 'not-a-category': 5 } }, '2026-06-01'));

  assert.throws(() => cleanProductInput({ ...PRODUCT, category: 'birthday-gifts', images: ['https://x'] }));
  assert.throws(() => cleanProductInput({ ...PRODUCT, compareAtPrice: 100, images: ['https://x'] }));
  assert.throws(() => cleanProductInput({ ...PRODUCT, images: [] }));
  assert.equal(textToHtml('<b>hi</b>\nthere'), '<p>&lt;b&gt;hi&lt;/b&gt;<br>there</p>');

  const order = normalizeOrder({
    id: 'o', name: '#1', createdAt: '2026-03-01', tags: ['status:shipped'], displayFinancialStatus: 'PAID',
    totalPriceSet: { shopMoney: { amount: '500' } },
    lineItems: { nodes: [{ title: 'Rose', quantity: 1, vendor: 'X', originalUnitPriceSet: { shopMoney: { amount: '500' } }, product: { id: 'p', tags: ['marketplace', 'artist-x', 'cat-crochet-gifts'] } }] },
  });
  const e = artistEarnings({ orders: [order], config: cfg });
  assert.equal(e.artists.x.pending, 460, 'shipped (not delivered) earnings are pending');
  assert.equal(e.artists.x.payable, 0);
});

test('sellers choose artist or vendor; an older store gets the new field added', async () => {
  const { mock, admin, artistLogin } = await setup();
  // A store set up before seller_type existed.
  await mock.fetch('https://mock.myshopify.com/admin/api/graphql.json', {
    method: 'POST',
    body: JSON.stringify({
      query: 'mutation MarketCreateDefinition($definition: MetaobjectDefinitionCreateInput!) { x }',
      variables: { definition: { type: 'artist_profile', fieldDefinitions: [{ key: 'name' }, { key: 'store_name' }, { key: 'status' }] } },
    }),
  });
  const asha = await artistLogin('token-artist-a');
  const bina = await artistLogin('token-artist-b');
  assert.equal((await asha('apply', APPLY)).status, 200);
  assert.equal((await bina('apply', { ...APPLY, name: 'Bina', storeName: 'Bina Gifts', sellerType: 'vendor' })).status, 200);
  assert.equal((await asha('me')).body.artist.sellerType, 'artist');
  assert.equal((await bina('me')).body.artist.sellerType, 'vendor');
  const types = Object.fromEntries((await admin('market.overview')).body.artists.map((a) => [a.storeName, a.sellerType]));
  assert.deepEqual(types, { 'Asha Crafts': 'artist', 'Bina Gifts': 'vendor' });
  const def = await mock.fetch('https://mock.myshopify.com/admin/api/graphql.json', {
    method: 'POST',
    body: JSON.stringify({ query: 'query MarketDefinition($type: String!) { x }', variables: { type: 'artist_profile' } }),
  }).then((r) => r.json());
  assert.ok(def.data.metaobjectDefinitionByType.fieldDefinitions.some((f) => f.key === 'seller_type'));
});
