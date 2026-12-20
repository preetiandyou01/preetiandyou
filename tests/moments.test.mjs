import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { createMockShopify } from '../server/admin/mockShopify.js';
import { resetTokenCache } from '../server/admin/shopify.js';
import { cleanMomentCode, cleanMomentInput, createMomentStore, newMomentCode } from '../server/admin/moments.js';
import { createMomentHandler } from '../server/admin/momentRouter.js';
import { MOMENTS, nextNewYear } from '../src/data/moments.js';

const ENV = { SHOPIFY_CLIENT_ID: 'id', SHOPIFY_CLIENT_SECRET: 'secret', SHOPIFY_STORE_DOMAIN: 'mock.myshopify.com' };
const NOW = new Date('2026-12-20T10:00:00Z');
const PHOTO = 'https://cdn.shopify.com/s/files/1/0001/files/a.jpg';

const form = (extra = {}) => ({
  occasion: 'newyear',
  toName: 'Riya',
  fromName: 'Aman',
  letter: 'What a year it has been with you.',
  photos: [PHOTO],
  items: 'More chai\nThat trip',
  senderPhone: '9876543210',
  ...extra,
});

function setup(now = NOW) {
  resetTokenCache();
  const mock = createMockShopify();
  let t = now;
  const store = createMomentStore({ env: ENV, fetchImpl: mock.fetch, now: () => t });
  return { mock, store, setNow: (d) => { t = d; } };
}

test('codes and every gift in the list', () => {
  const code = newMomentCode();
  assert.match(code, /^[A-HJKMNP-Z2-9]{8}$/);
  assert.equal(cleanMomentCode(code.toLowerCase().replace(/(.{4})/, '$1-')), code);
  assert.equal(cleanMomentCode('O0I1LLLL'), '');
  assert.equal(MOMENTS.length, 8);
  assert.deepEqual(MOMENTS.map((m) => m.slug), ['new-year', 'birthday', 'girlfriend', 'best-friend', 'anniversary', 'proposal', 'apology', 'photo-puzzle']);
  const ny = nextNewYear(NOW);
  assert.equal(ny.year, 2027);
  assert.equal(ny.opensAt, '2026-12-31T18:30:00.000Z'); // midnight in India
});

test('the builder form is checked', () => {
  const m = cleanMomentInput(form({ photos: [PHOTO, 'https://evil.example/x.jpg', 'javascript:alert(1)'] }), NOW);
  assert.deepEqual(m.photos, [PHOTO]);
  assert.deepEqual(m.items, ['More chai', 'That trip']);
  assert.equal(m.question, '');
  assert.throws(() => cleanMomentInput(form({ toName: '' }), NOW), /who the gift is for/);
  assert.throws(() => cleanMomentInput(form({ letter: 'hi' }), NOW), /letter/);
  assert.throws(() => cleanMomentInput(form({ photos: [] }), NOW), /at least one photo/);
  assert.throws(() => cleanMomentInput(form({ senderPhone: '12345' }), NOW), /mobile/);
  assert.throws(() => cleanMomentInput(form({ occasion: 'nope' }), NOW), /pick a gift/);
  assert.throws(() => cleanMomentInput(form({ occasion: 'anniversary' }), NOW), /Together since/);
  assert.throws(() => cleanMomentInput(form({ occasion: 'anniversary', date: '2030-01-01' }), NOW), /future/);
  // Proposal: photos optional, question has a default, items and lock ignored.
  const p = cleanMomentInput(form({ occasion: 'proposal', photos: [], opensAt: '2026-12-31T18:30:00Z' }), NOW);
  assert.equal(p.question, 'Will you be mine?');
  assert.deepEqual(p.items, []);
  assert.equal(p.opensAt, '');
  // Unlock time only in the future.
  assert.equal(cleanMomentInput(form({ opensAt: '2026-12-31T18:30:00Z' }), NOW).opensAt, '2026-12-31T18:30:00.000Z');
  assert.equal(cleanMomentInput(form({ opensAt: '2020-01-01T00:00:00Z' }), NOW).opensAt, '');
  assert.equal(cleanMomentInput(form({ items: Array.from({ length: 20 }, (_, i) => `wish ${i}`) }), NOW).items.length, 6);
});

test('preview for the sender, nothing for others until it is paid', async () => {
  const { mock, store } = setup();
  const { code, key } = await store.create(form());
  assert.match(code, /^[A-Z2-9]{8}$/);
  assert.equal(key.length, 24);

  const outsider = await store.view({ code });
  assert.equal(outsider.state, 'preview');
  assert.deepEqual(Object.keys(outsider.gift).sort(), ['fromName', 'occasion', 'toName']);

  const owner = await store.view({ code, key });
  assert.equal(owner.owner, true);
  assert.equal(owner.gift.letter, 'What a year it has been with you.');
  assert.equal(owner.price, 199);

  await assert.rejects(store.update({ code, key: 'wrong', ...form() }), (e) => e.status === 403);
  await store.update({ code, key, ...form({ toName: 'Riya S' }) });
  assert.equal((await store.view({ code, key })).gift.toName, 'Riya S');

  // Owner switches it on: a paid ₹199 order, live for 90 days.
  const before = mock.orders?.length;
  const { moment } = await store.adminActivate({ code });
  assert.equal(moment.status, 'live');
  assert.equal(moment.expiresAt, '2027-03-20T10:00:00.000Z');
  assert.ok(moment.orderName);
  if (before !== undefined) assert.equal(mock.orders.length, before + 1);
  const again = await store.adminActivate({ code });
  assert.equal(again.moment.orderName, moment.orderName); // no second order

  const pub = await store.view({ code });
  assert.equal(pub.state, 'live');
  assert.equal(pub.gift.letter, 'What a year it has been with you.');
  assert.equal(JSON.stringify(pub).includes('9876543210'), false);
  assert.equal(JSON.stringify(pub).includes(key), false);

  const list = await store.adminList();
  assert.equal(list.moments[0].code, code);
  assert.equal(list.moments[0].sender.phone, '9876543210');

  await store.adminSetStatus({ code, status: 'off' });
  assert.equal((await store.view({ code })).state, 'off');
  await assert.rejects(store.view({ code: 'ABCDEFGH' }), (e) => e.status === 404);
});

test('locked until midnight, answers, expiry', async () => {
  const { store, setNow } = setup();
  const { code } = await store.create(form({ opensAt: '2026-12-31T18:30:00Z' }));
  await store.adminActivate({ code });
  const locked = await store.view({ code });
  assert.equal(locked.state, 'locked');
  assert.equal(locked.gift.letter, undefined);
  setNow(new Date('2026-12-31T18:31:00Z'));
  assert.equal((await store.view({ code })).state, 'live');

  const p = await store.create(form({ occasion: 'proposal', photos: [] }));
  await assert.rejects(store.answer({ code: p.code, value: 'yes' }), (e) => e.status === 409); // not paid yet
  await store.adminActivate({ code: p.code });
  await assert.rejects(store.answer({ code: p.code, value: 'maybe' }), /Unknown answer/);
  await store.answer({ code: p.code, value: 'yes' });
  assert.equal((await store.view({ code: p.code, key: p.key })).gift.answer.value, 'yes');
  assert.equal((await store.view({ code: p.code })).gift.answer, null); // only the sender sees it
  await assert.rejects(store.answer({ code, value: 'yes' }), /Unknown answer/); // New Year has no question

  setNow(new Date('2027-06-01T00:00:00Z'));
  assert.equal((await store.view({ code })).state, 'expired');
});

function call(handler, action, body = {}, headers = { 'content-type': 'application/json' }) {
  const req = Readable.from([Buffer.from(JSON.stringify(body))]);
  req.method = 'POST';
  req.url = `/api/moment?action=${action}`;
  req.headers = headers;
  req.socket = { remoteAddress: `ip-${Math.random()}` };
  return new Promise((resolve) => {
    const res = { statusCode: 200, setHeader() {}, end(text) { resolve({ status: this.statusCode, body: JSON.parse(text) }); } };
    handler(req, res);
  });
}

test('public endpoint', async () => {
  resetTokenCache();
  const mock = createMockShopify();
  const handler = createMomentHandler({ env: ENV, fetchImpl: mock.fetch, now: () => NOW });
  assert.equal((await call(handler, 'nope')).status, 404);
  assert.equal((await call(handler, 'view', {}, {})).status, 415);

  const up = await call(handler, 'upload', { dataUrl: `data:image/jpeg;base64,${Buffer.from('fake-jpeg').toString('base64')}` });
  assert.equal(up.status, 200);
  assert.match(up.body.url, /^https:\/\/cdn\.mock\//);
  assert.equal((await call(handler, 'upload', { dataUrl: 'data:text/html;base64,PGI+' })).status, 400);

  const made = await call(handler, 'create', form({ photos: [up.body.url] }));
  assert.equal(made.status, 200);
  assert.ok(made.body.code && made.body.key);
  const bot = await call(handler, 'create', { ...form(), website: 'x' });
  assert.equal(bot.body.code, '');

  const seen = await call(handler, 'view', { code: made.body.code, key: made.body.key });
  assert.equal(seen.body.owner, true);
  assert.deepEqual(seen.body.gift.photos, [up.body.url]);
  assert.equal((await call(handler, 'create', form({ letter: '' }))).status, 400);
});
