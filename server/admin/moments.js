// Digital gifts ("moments"): the sender fills in names, photos and a letter, sees the whole
// gift free, pays ₹199 on WhatsApp, and the owner switches it on from the admin. Then the
// link works for the person it is for, for 90 days.
// Each gift is one metaobject (type digital_gift, handle moment-<code>) holding the gift as
// JSON plus a status (preview | live | off). Storefront access is off; only this server reads it.
// The sender gets a private key with the link: with it they can preview and edit.
import crypto from 'node:crypto';
import { adminGraphql, assertNoUserErrors, ShopifyError } from './shopify.js';
import { cleanMobile } from '../../src/lib/checkoutAddress.js';
import { MOMENT_BY_KEY, MOMENT_LIVE_DAYS, MOMENT_MAX_PHOTOS, MOMENT_PRICE } from '../../src/data/moments.js';

export const MOMENT_TYPE = 'digital_gift';
export const MOMENT_STATUSES = ['preview', 'live', 'off'];
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I/L
const DAY = 24 * 3600_000;

const bad = (message, status = 400, code = 'bad_request') => new ShopifyError(message, { status, code });
// eslint-disable-next-line no-control-regex -- drop control characters from form text
const text = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').replace(/[ \t]+/g, ' ').trim().slice(0, max);
const oneLine = (v, max) => text(v, max).replace(/\s+/g, ' ');

export function newMomentCode() {
  let out = '';
  for (let i = 0; i < 8; i += 1) out += CODE_CHARS[crypto.randomInt(CODE_CHARS.length)];
  return out;
}

export function cleanMomentCode(value) {
  const code = String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return new RegExp(`^[${CODE_CHARS}]{8}$`).test(code) ? code : '';
}

// Photos must be ones we uploaded to the store's own Shopify Files.
const PHOTO_URL = /^https:\/\/(cdn\.shopify\.com|[a-z0-9-]+\.myshopify\.com\/cdn|cdn\.mock)\/[^\s"'<>]+$/;

/** Check the builder form. Throws a friendly 400 on bad input. */
export function cleanMomentInput(input = {}, now = new Date()) {
  const def = MOMENT_BY_KEY[input.occasion];
  if (!def) throw bad('Please pick a gift.');
  const f = def.fields;
  const m = {
    occasion: def.key,
    toName: oneLine(input.toName, 40),
    fromName: oneLine(input.fromName, 40),
    letter: text(input.letter, 2000).replace(/\n{3,}/g, '\n\n'),
    photos: (Array.isArray(input.photos) ? input.photos : []).map((u) => String(u || '').trim()).filter((u) => PHOTO_URL.test(u)).slice(0, MOMENT_MAX_PHOTOS),
    items: f.items ? (Array.isArray(input.items) ? input.items : String(input.items || '').split('\n')).map((x) => oneLine(x, 140)).filter(Boolean).slice(0, f.items.max) : [],
    question: f.question ? oneLine(input.question, 80) || f.question.default : '',
    date: f.date && /^\d{4}-\d{2}-\d{2}$/.test(String(input.date || '')) ? String(input.date) : '',
    age: f.age && Number(input.age) >= 1 && Number(input.age) <= 120 ? Math.round(Number(input.age)) : null,
    opensAt: '',
    sender: { name: oneLine(input.senderName || input.fromName, 60), phone: cleanMobile(input.senderPhone) },
  };
  if (f.lock && input.opensAt) {
    const t = new Date(input.opensAt);
    if (!Number.isNaN(t.getTime()) && t > now && t - now < 400 * DAY) m.opensAt = t.toISOString();
  }
  if (m.toName.length < 1) throw bad('Please enter who the gift is for.');
  if (m.fromName.length < 1) throw bad('Please enter your name, as they know you.');
  if (m.letter.length < 10) throw bad('Please write your letter (at least a line).');
  if (m.photos.length < (def.minPhotos || 0)) throw bad(def.minPhotos === 1 ? 'Please add at least one photo.' : `Please add at least ${def.minPhotos} photos.`);
  if (f.date?.required && !m.date) throw bad(`Please fill in "${f.date.label}".`);
  if (m.date && new Date(`${m.date}T00:00:00Z`) > now) throw bad('That date is in the future. Please check it.');
  if (!/^[6-9]\d{9}$/.test(m.sender.phone)) throw bad('Please enter your 10-digit mobile number, so we can confirm your payment.');
  return m;
}

const parse = (node) => {
  if (!node) return null;
  const f = Object.fromEntries((node.fields || []).map((x) => [x.key, x.value]));
  let data = {};
  try { data = JSON.parse(f.data || '{}'); } catch { data = {}; }
  return { id: node.id, handle: node.handle, ...data, status: MOMENT_STATUSES.includes(f.status) ? f.status : 'preview', updatedAt: node.updatedAt };
};

const safeEqual = (a, b) => {
  const x = Buffer.from(String(a || ''));
  const y = Buffer.from(String(b || ''));
  return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y);
};

/** The gift as the page shows it. Owners also get the state they need to pay or share. */
export function momentView(m, { owner = false, now = new Date() } = {}) {
  const expired = m.status === 'live' && m.expiresAt && new Date(m.expiresAt) < now;
  const state = expired ? 'expired' : m.status;
  const gift = {
    code: m.code,
    occasion: m.occasion,
    toName: m.toName,
    fromName: m.fromName,
    letter: m.letter,
    photos: m.photos || [],
    items: m.items || [],
    question: m.question || '',
    date: m.date || '',
    age: m.age ?? null,
    opensAt: m.opensAt || '',
    answer: m.answer || null,
  };
  if (owner) {
    return { state, owner: true, gift, price: MOMENT_PRICE, expiresAt: m.expiresAt || '', createdAt: m.createdAt, senderPhone: m.sender?.phone || '' };
  }
  if (state !== 'live') return { state, owner: false, gift: { occasion: m.occasion, toName: m.toName, fromName: m.fromName } };
  // Before the unlock time they only see who it is for and when it opens.
  if (m.opensAt && new Date(m.opensAt) > now) {
    return { state: 'locked', owner: false, gift: { occasion: m.occasion, toName: m.toName, fromName: m.fromName, opensAt: m.opensAt } };
  }
  return { state, owner: false, gift: { ...gift, answer: null }, expiresAt: m.expiresAt };
}

/** One line for the admin list. */
export function adminMoment(m, now = new Date()) {
  return {
    id: m.id,
    code: m.code,
    occasion: m.occasion,
    name: MOMENT_BY_KEY[m.occasion]?.name || m.occasion,
    toName: m.toName,
    fromName: m.fromName,
    sender: m.sender || {},
    photos: (m.photos || []).length,
    status: m.status === 'live' && m.expiresAt && new Date(m.expiresAt) < now ? 'expired' : m.status,
    createdAt: m.createdAt,
    paidAt: m.paidAt || '',
    expiresAt: m.expiresAt || '',
    opensAt: m.opensAt || '',
    orderName: m.orderName || '',
    answer: m.answer || null,
  };
}

export function createMomentStore({ env = process.env, fetchImpl = fetch, now = () => new Date() } = {}) {
  const gql = (query, variables) => adminGraphql(query, variables, { env, fetchImpl });
  let ensured = false;

  async function ensureDefinition() {
    if (ensured) return;
    const data = await gql(`query MomentDefinition($type: String!) { metaobjectDefinitionByType(type: $type) { id } }`, { type: MOMENT_TYPE });
    if (!data.metaobjectDefinitionByType) {
      const created = await gql(
        `mutation MomentCreateDefinition($definition: MetaobjectDefinitionCreateInput!) {
          metaobjectDefinitionCreate(definition: $definition) { metaobjectDefinition { id } userErrors { field message } }
        }`,
        {
          definition: {
            type: MOMENT_TYPE,
            name: 'Digital gift',
            description: 'Digital gifts built on the website and sent as a link.',
            access: { storefront: 'NONE' },
            fieldDefinitions: [
              { key: 'data', name: 'Gift', type: 'json', required: true },
              { key: 'status', name: 'Status', type: 'single_line_text_field', required: false },
            ],
          },
        }
      );
      assertNoUserErrors(created.metaobjectDefinitionCreate, 'Could not set up digital gifts');
    }
    ensured = true;
  }

  async function find(code) {
    const clean = cleanMomentCode(code);
    if (!clean) throw bad('We could not find this gift. Please check the link.', 404, 'not_found');
    await ensureDefinition();
    const data = await gql(
      `query MomentByHandle($handle: MetaobjectHandleInput!) { metaobjectByHandle(handle: $handle) { id handle updatedAt fields { key value } } }`,
      { handle: { type: MOMENT_TYPE, handle: `moment-${clean.toLowerCase()}` } }
    );
    const m = parse(data.metaobjectByHandle);
    if (!m) throw bad('We could not find this gift. Please check the link.', 404, 'not_found');
    return m;
  }

  async function save(m, status = m.status) {
    const { id, handle: _h, status: _s, updatedAt: _u, ...data } = m;
    const out = await gql(
      `mutation MomentSave($id: ID!, $metaobject: MetaobjectUpdateInput!) {
        metaobjectUpdate(id: $id, metaobject: $metaobject) { metaobject { id handle updatedAt fields { key value } } userErrors { field message } }
      }`,
      { id, metaobject: { fields: [{ key: 'data', value: JSON.stringify(data) }, { key: 'status', value: status }] } }
    );
    return parse(assertNoUserErrors(out.metaobjectUpdate, 'Could not save the gift').metaobject);
  }

  const owns = (m, key) => safeEqual(m.key, key);

  return {
    async create(input = {}) {
      const clean = cleanMomentInput(input, now());
      await ensureDefinition();
      const record = { ...clean, key: crypto.randomBytes(12).toString('hex'), createdAt: now().toISOString() };
      for (let tries = 0; tries < 4; tries += 1) {
        const code = newMomentCode();
        const out = await gql(
          `mutation MomentCreate($metaobject: MetaobjectCreateInput!) {
            metaobjectCreate(metaobject: $metaobject) { metaobject { id handle } userErrors { field message code } }
          }`,
          {
            metaobject: {
              type: MOMENT_TYPE,
              handle: `moment-${code.toLowerCase()}`,
              fields: [{ key: 'data', value: JSON.stringify({ ...record, code }) }, { key: 'status', value: 'preview' }],
            },
          }
        );
        const errors = out.metaobjectCreate?.userErrors || [];
        if (errors.some((e) => e.code === 'TAKEN' || /taken|already/i.test(e.message))) continue;
        assertNoUserErrors(out.metaobjectCreate, 'Could not save your gift');
        return { code, key: record.key };
      }
      throw bad('Could not save your gift. Please try again.', 503, 'busy');
    },

    async update({ code, key, ...input } = {}) {
      const m = await find(code);
      if (!owns(m, key)) throw bad('This edit link is not right. Please use the link you got when you made the gift.', 403, 'forbidden');
      if (m.status === 'off') throw bad('This gift was switched off. Please message us on WhatsApp.', 410, 'off');
      const clean = cleanMomentInput({ ...input, occasion: m.occasion }, now());
      await save({ ...m, ...clean, sender: { ...clean.sender } });
      return { ok: true };
    },

    async view({ code, key } = {}) {
      const m = await find(code);
      return momentView(m, { owner: owns(m, key), now: now() });
    },

    /** The answer to a proposal or an apology. Only once the gift is live. */
    async answer({ code, value } = {}) {
      const m = await find(code);
      const def = MOMENT_BY_KEY[m.occasion];
      const allowed = (def.answers || []).map(([v]) => v);
      if (!allowed.includes(value)) throw bad('Unknown answer.');
      const view = momentView(m, { now: now() });
      if (view.state !== 'live') throw bad('This gift is not open yet.', 409, 'not_live');
      await save({ ...m, answer: { value, at: now().toISOString() } });
      return { ok: true };
    },

    // ---- admin ----
    async adminList() {
      await ensureDefinition();
      const out = [];
      let after = null;
      for (let page = 0; page < 10; page += 1) {
        const data = await gql(
          `query MomentList($type: String!, $after: String) {
            metaobjects(type: $type, first: 100, after: $after, sortKey: "updated_at", reverse: true) {
              nodes { id handle updatedAt fields { key value } } pageInfo { hasNextPage endCursor }
            }
          }`,
          { type: MOMENT_TYPE, after }
        );
        out.push(...(data.metaobjects?.nodes || []).map(parse));
        if (!data.metaobjects?.pageInfo?.hasNextPage) break;
        after = data.metaobjects.pageInfo.endCursor;
      }
      const t = now();
      const moments = out.map((m) => adminMoment(m, t)).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
      return { moments, waiting: moments.filter((m) => m.status === 'preview').length, price: MOMENT_PRICE };
    },

    /** Payment received: switch it on for 90 days and record the sale as a paid order. */
    async adminActivate({ code } = {}) {
      const m = await find(code);
      if (m.status === 'live' && m.expiresAt && new Date(m.expiresAt) > now()) return { moment: adminMoment(m, now()) };
      const def = MOMENT_BY_KEY[m.occasion];
      const paidAt = now();
      let orderName = m.orderName || '';
      if (!orderName) {
        const inr = (amount) => ({ shopMoney: { amount: Number(amount).toFixed(2), currencyCode: 'INR' } });
        const [firstName, ...rest] = String(m.sender?.name || m.fromName || 'Customer').split(/\s+/);
        const phone = m.sender?.phone ? `+91${m.sender.phone}` : undefined;
        const data = await gql(
          `mutation MomentOrderCreate($order: OrderCreateOrderInput!, $options: OrderCreateOptionsInput) {
            orderCreate(order: $order, options: $options) { order { id name } userErrors { field message } }
          }`,
          {
            order: {
              currency: 'INR',
              sourceName: 'digital-gift',
              tags: ['digital-gift', 'status:delivered'],
              note: `Digital gift ${m.code} (${def.name}) for ${m.toName}, from ${m.fromName}.`,
              phone,
              financialStatus: 'PAID',
              customer: { toUpsert: { firstName, lastName: rest.join(' ') || undefined, phone, tags: ['digital-gift'] } },
              lineItems: [{ title: `Digital gift: ${def.name}`, quantity: 1, priceSet: inr(MOMENT_PRICE), requiresShipping: false, taxable: false }],
              customAttributes: [{ key: 'Digital gift', value: m.code }],
              transactions: [{ kind: 'SALE', status: 'SUCCESS', gateway: 'manual', amountSet: inr(MOMENT_PRICE) }],
            },
            options: { sendReceipt: false, sendFulfillmentReceipt: false },
          }
        );
        orderName = assertNoUserErrors(data.orderCreate, 'Could not record the payment').order?.name || '';
      }
      const saved = await save({ ...m, paidAt: paidAt.toISOString(), expiresAt: new Date(paidAt.getTime() + MOMENT_LIVE_DAYS * DAY).toISOString(), orderName }, 'live');
      return { moment: adminMoment(saved, now()) };
    },

    /** Switch a gift off (refund, abuse) or back on. */
    async adminSetStatus({ code, status } = {}) {
      if (!['off', 'live', 'preview'].includes(status)) throw bad('Unknown status.');
      const m = await find(code);
      if (status === 'live' && !m.paidAt) throw bad('Use "Payment received" to switch on a new gift.');
      const saved = await save(m, status);
      return { moment: adminMoment(saved, now()) };
    },
  };
}
