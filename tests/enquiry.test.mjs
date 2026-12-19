import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { createAdminHandler } from '../server/admin/router.js';
import { createEnquiryHandler } from '../server/admin/enquiryRouter.js';
import { createMockShopify } from '../server/admin/mockShopify.js';
import { resetTokenCache } from '../server/admin/shopify.js';
import { cleanEnquiry } from '../server/admin/enquiries.js';

const ENV = {
  ADMIN_EMAIL: 'owner@example.com',
  ADMIN_PASSWORD: 'test-pass-123',
  SHOPIFY_CLIENT_ID: 'id',
  SHOPIFY_CLIENT_SECRET: 'secret',
  SHOPIFY_STORE_DOMAIN: 'mock.myshopify.com',
};
const NOW = new Date('2027-01-05T10:00:00Z');
const FORM = {
  company: 'Acme Tech Pvt Ltd', name: 'Riya Sharma', email: 'Riya@Acme.example', phone: '+91 98765 43210', city: 'Gurugram',
  kitType: 'new-joinee', quantity: '40', budget: '1000-2000', neededBy: '2027-02-01', branding: true,
  message: 'Welcome kits for our February batch.', elapsedMs: 30000,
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
  const form = createEnquiryHandler({ env: ENV, fetchImpl: mock.fetch, now: () => NOW });
  const adminHandler = createAdminHandler({ env: ENV, fetchImpl: mock.fetch });
  const h = { 'x-admin-request': '1' };
  const login = await call(adminHandler, { url: '/api/admin?action=login', body: { email: ENV.ADMIN_EMAIL, password: ENV.ADMIN_PASSWORD }, headers: h });
  const cookie = login.headers['set-cookie'].split(';')[0];
  const admin = (action, body = {}) => call(adminHandler, { url: `/api/admin?action=${action}`, body, cookie, headers: h });
  const submit = (body, opts = {}) => call(form, { url: '/api/enquiry', body, ...opts });
  return { mock, admin, submit, adminHandler };
}

test('cleanEnquiry checks the required fields and tidies values', () => {
  const e = cleanEnquiry(FORM, { now: NOW });
  assert.equal(e.email, 'riya@acme.example');
  assert.equal(e.phone, '+919876543210');
  assert.equal(e.quantity, 40);
  assert.equal(e.branding, true);
  assert.throws(() => cleanEnquiry({ ...FORM, company: ' ' }, { now: NOW }), /company/);
  assert.throws(() => cleanEnquiry({ ...FORM, email: 'nope' }, { now: NOW }), /email/);
  assert.throws(() => cleanEnquiry({ ...FORM, phone: '12' }, { now: NOW }), /phone/);
  assert.throws(() => cleanEnquiry({ ...FORM, quantity: 0 }, { now: NOW }), /how many/);
  assert.throws(() => cleanEnquiry({ ...FORM, neededBy: '2026-12-01' }, { now: NOW }), /past/);
  assert.equal(cleanEnquiry({ ...FORM, kitType: 'evil', budget: 'x' }, { now: NOW }).kitType, 'new-joinee');
});

test('an enquiry from the website shows up in Admin > Leads and can be updated and deleted', async () => {
  const { admin, submit } = await setup();
  const sent = await submit(FORM);
  assert.equal(sent.status, 200, JSON.stringify(sent.body));
  assert.ok(sent.body.reference);

  const list = await admin('leads.list');
  assert.equal(list.status, 200, JSON.stringify(list.body));
  assert.equal(list.body.leads.length, 1);
  assert.equal(list.body.newCount, 1);
  const lead = list.body.leads[0];
  assert.equal(lead.company, 'Acme Tech Pvt Ltd');
  assert.equal(lead.status, 'new');
  assert.equal(lead.createdAt, NOW.toISOString());

  const upd = await admin('leads.update', { id: lead.id, status: 'contacted', note: 'Called, sending samples' });
  assert.equal(upd.status, 200, JSON.stringify(upd.body));
  assert.equal(upd.body.lead.status, 'contacted');
  assert.equal(upd.body.lead.note, 'Called, sending samples');
  assert.equal((await admin('leads.list')).body.newCount, 0);
  assert.equal((await admin('leads.update', { id: lead.id, status: 'bogus' })).status, 400);

  assert.equal((await admin('leads.delete', { id: lead.id })).status, 200);
  assert.equal((await admin('leads.list')).body.leads.length, 0);
});

test('bad input gets a clear message; bots and floods are stopped', async () => {
  const { admin, submit } = await setup();
  const badEmail = await submit({ ...FORM, email: 'x' });
  assert.equal(badEmail.status, 400);
  assert.match(badEmail.body.error, /email/);

  // honeypot and too-fast submissions look successful but save nothing
  assert.equal((await submit({ ...FORM, website: 'http://spam' })).status, 200);
  assert.equal((await submit({ ...FORM, elapsedMs: 300 })).status, 200);
  assert.equal((await admin('leads.list')).body.leads.length, 0);

  for (let i = 0; i < 5; i += 1) assert.equal((await submit(FORM, { ip: '1.2.3.4' })).status, 200);
  const sixth = await submit(FORM, { ip: '1.2.3.4' });
  assert.equal(sixth.status, 429);

  const getReq = await submit(undefined, { method: 'GET' });
  assert.equal(getReq.status, 405);
  const notJson = await submit(FORM, { headers: { 'content-type': 'text/plain' } });
  assert.equal(notJson.status, 415);
});

test('leads need the admin session; the form works without Shopify keys only as a clear error', async () => {
  const { adminHandler } = await setup();
  const anon = await call(adminHandler, { url: '/api/admin?action=leads.list', body: {}, headers: { 'x-admin-request': '1' } });
  assert.equal(anon.status, 401);
  const noKeys = createEnquiryHandler({ env: {}, fetchImpl: () => { throw new Error('no network'); } });
  const r = await call(noKeys, { url: '/api/enquiry', body: FORM });
  assert.equal(r.status, 503);
  assert.match(r.body.error, /WhatsApp/);
});

test('a company can save its kit shortlist to its own enquiry only', async () => {
  const { admin, submit } = await setup();
  const sent = await submit(FORM);
  assert.equal(sent.status, 200, JSON.stringify(sent.body));
  const { reference, token } = sent.body;
  assert.ok(token, 'token returned with the enquiry');
  const shortlist = (body) => submit(body, { url: '/api/enquiry?action=shortlist' });

  const ok = await shortlist({ reference, token, kits: ['new-joinee-eco-desk-kit', 'not-a-kit', 'new-joinee-eco-desk-kit', 'new-joinee-premium-welcome-hamper'] });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.deepEqual(ok.body.kits, ['new-joinee-eco-desk-kit', 'new-joinee-premium-welcome-hamper']);

  const lead = (await admin('leads.list')).body.leads[0];
  assert.deepEqual(lead.kits, ['new-joinee-eco-desk-kit', 'new-joinee-premium-welcome-hamper']);
  assert.equal(lead.company, 'Acme Tech Pvt Ltd');
  assert.equal(lead.status, 'new');

  assert.equal((await shortlist({ reference, token: 'forged', kits: [] })).status, 404);
  assert.equal((await shortlist({ reference: '999', token, kits: [] })).status, 404);
});
