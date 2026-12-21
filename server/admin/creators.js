// Creator (influencer) program. A shopper signs in with their normal customer account and applies
// on /creators. The owner approves them in Admin > Creators: that makes a Shopify discount code in
// their name (e.g. RIYA10, 10% off for followers). Every order that used the code earns the creator
// a commission (5% by default) on the order's current subtotal (after the discount and any refunds,
// before shipping). Cancelled orders earn nothing; unpaid ones (COD not yet delivered) show as pending.
// Each creator is one Shopify metaobject (type creator_profile): JSON data plus status/code/customer fields.
import { adminGraphql, assertNoUserErrors, ShopifyError } from './shopify.js';

export const CREATOR_TYPE = 'creator_profile';
export const CREATOR_STATUSES = ['pending', 'approved', 'paused', 'rejected'];
export const DEFAULT_RATE = 5; // % commission
export const DEFAULT_OFF = 10; // % off for followers
export const PLATFORMS = ['instagram', 'youtube', 'facebook', 'other'];
export const FOLLOWER_BANDS = ['under-5k', '5k-20k', '20k-100k', '100k-plus'];

const bad = (message, status = 400, code = 'bad_request') => new ShopifyError(message, { status, code });
// eslint-disable-next-line no-control-regex -- drop control characters from form text
const text = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').replace(/[ \t]+/g, ' ').trim().slice(0, max);
const oneLine = (v, max) => text(v, max).replace(/\s+/g, ' ');
const isId = (id) => /^gid:\/\/shopify\/Metaobject\/\d+$/.test(String(id || ''));
const round2 = (n) => Math.round(n * 100) / 100;
const money = (set) => Number(set?.shopMoney?.amount ?? 0);

/** A discount code: 4–15 capital letters/digits, must start with a letter. */
export function cleanCode(value) {
  const code = String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 15);
  return /^[A-Z][A-Z0-9]{3,14}$/.test(code) ? code : '';
}

/** Suggest a code from the creator's name: "Riya Sharma" -> RIYA10. */
export function suggestCode(name, off = DEFAULT_OFF) {
  const base = String(name || '').toUpperCase().replace(/[^A-Z]/g, ' ').trim().split(/\s+/)[0] || 'CREATOR';
  return cleanCode(`${base.slice(0, 10)}${off}`) || `CREATOR${off}`;
}

/** Check and tidy an application sent from /creators. Throws a friendly 400 on bad input. */
export function cleanApplication(input = {}) {
  const handle = oneLine(input.handle, 60).replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/[/?#].*$/, '');
  const a = {
    name: oneLine(input.name, 60),
    phone: oneLine(input.phone, 20).replace(/[^\d+]/g, ''),
    city: oneLine(input.city, 40),
    platform: PLATFORMS.includes(input.platform) ? input.platform : 'instagram',
    handle,
    followers: FOLLOWER_BANDS.includes(input.followers) ? input.followers : '',
    niche: oneLine(input.niche, 80),
    about: text(input.about, 600),
    wantedCode: cleanCode(input.wantedCode),
    upi: oneLine(input.upi, 60).replace(/\s/g, ''),
  };
  if (!a.name) throw bad('Please enter your name.');
  if (!/^\+?\d{10,13}$/.test(a.phone)) throw bad('Please enter your WhatsApp number (10 digits).');
  if (!a.handle) throw bad('Please enter your Instagram or channel handle.');
  if (!a.followers) throw bad('Please choose your follower count.');
  if (input.wantedCode && !a.wantedCode) throw bad('Code: 4–15 letters or numbers, starting with a letter (e.g. RIYA10).');
  if (a.upi && !/^[\w.-]{2,}@[a-zA-Z]{2,}$/.test(a.upi)) throw bad('Please enter a valid UPI ID (like name@okaxis), or leave it empty for now.');
  return a;
}

/**
 * Commission for one creator from a list of orders (each with discountCodes, currentSubtotal, paid, cancelled).
 * Returns per-order rows and totals: pending (not paid yet), earned (paid), paidOut, balance.
 */
export function creatorEarnings(creator, orders) {
  const code = String(creator.code || '').toUpperCase();
  const rate = Number(creator.rate ?? DEFAULT_RATE);
  const since = creator.approvedAt ? new Date(creator.approvedAt).getTime() : 0;
  const rows = [];
  for (const o of orders) {
    if (!code || !(o.discountCodes || []).some((c) => String(c).toUpperCase() === code)) continue;
    if (since && new Date(o.createdAt).getTime() < since - 60_000) continue;
    const status = o.cancelled ? 'cancelled' : o.paid ? 'earned' : 'pending';
    const commission = status === 'cancelled' ? 0 : round2((o.subtotal * rate) / 100);
    rows.push({ order: o.name, createdAt: o.createdAt, amount: round2(o.subtotal), commission, status });
  }
  const sum = (s) => round2(rows.filter((r) => r.status === s).reduce((t, r) => t + r.commission, 0));
  const payouts = creator.payouts || [];
  const paidOut = round2(payouts.reduce((t, p) => t + Number(p.amount || 0), 0));
  const earned = sum('earned');
  return {
    orders: rows,
    sales: rows.filter((r) => r.status !== 'cancelled').length,
    salesValue: round2(rows.filter((r) => r.status !== 'cancelled').reduce((t, r) => t + r.amount, 0)),
    pending: sum('pending'),
    earned,
    paidOut,
    balance: round2(earned - paidOut),
    payouts,
  };
}

/** What the creator sees about their own orders: no customer names, phones or addresses. */
export const creatorView = (c) => ({
  id: c.id,
  name: c.name,
  status: c.status,
  code: c.code || '',
  off: c.off ?? DEFAULT_OFF,
  rate: c.rate ?? DEFAULT_RATE,
  handle: c.handle,
  platform: c.platform,
  upi: c.upi || '',
  remark: c.remark || '',
  createdAt: c.createdAt,
});

const parse = (node) => {
  const f = Object.fromEntries((node?.fields || []).map((x) => [x.key, x.value]));
  let data = {};
  try { data = JSON.parse(f.data || '{}'); } catch { data = {}; }
  return {
    ...data,
    id: node.id,
    status: CREATOR_STATUSES.includes(f.status) ? f.status : 'pending',
    code: f.code || '',
    customerId: f.customer || data.customerId || '',
    createdAt: data.createdAt || node.updatedAt,
    updatedAt: node.updatedAt,
  };
};

const ORDER_QUERY = `query CreatorOrders($after: String, $query: String) {
  orders(first: 100, after: $after, query: $query, sortKey: CREATED_AT, reverse: true) {
    nodes { id name createdAt cancelledAt displayFinancialStatus discountCodes currentSubtotalPriceSet { shopMoney { amount } } }
    pageInfo { hasNextPage endCursor }
  }
}`;

export function createCreatorStore({ env = process.env, fetchImpl = fetch, now = () => new Date() } = {}) {
  const gql = (query, variables) => adminGraphql(query, variables, { env, fetchImpl });
  let ensured = false;

  async function ensureDefinition() {
    if (ensured) return;
    const data = await gql(`query CreatorDefinition($type: String!) { metaobjectDefinitionByType(type: $type) { id } }`, { type: CREATOR_TYPE });
    if (!data.metaobjectDefinitionByType) {
      const created = await gql(
        `mutation CreatorCreateDefinition($definition: MetaobjectDefinitionCreateInput!) {
          metaobjectDefinitionCreate(definition: $definition) { metaobjectDefinition { id } userErrors { field message } }
        }`,
        {
          definition: {
            type: CREATOR_TYPE,
            name: 'Creator',
            description: 'Influencers in the creator program (/creators). Managed in Admin > Creators.',
            access: { storefront: 'NONE' },
            fieldDefinitions: [
              { key: 'data', name: 'Creator', type: 'json', required: true },
              { key: 'status', name: 'Status', type: 'single_line_text_field', required: false },
              { key: 'code', name: 'Discount code', type: 'single_line_text_field', required: false },
              { key: 'customer', name: 'Customer id', type: 'single_line_text_field', required: false },
            ],
          },
        }
      );
      assertNoUserErrors(created.metaobjectDefinitionCreate, 'Could not set up the creator program');
    }
    ensured = true;
  }

  async function list() {
    await ensureDefinition();
    const out = [];
    let after = null;
    for (let i = 0; i < 10; i += 1) {
      const data = await gql(
        `query CreatorObjects($type: String!, $after: String) {
          metaobjects(type: $type, first: 250, after: $after) { nodes { id handle updatedAt fields { key value } } pageInfo { hasNextPage endCursor } }
        }`,
        { type: CREATOR_TYPE, after }
      );
      out.push(...data.metaobjects.nodes.map(parse));
      if (!data.metaobjects.pageInfo.hasNextPage) break;
      after = data.metaobjects.pageInfo.endCursor;
    }
    return out.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }

  async function save(creator) {
    const { id, status, code, customerId, updatedAt: _updatedAt, earnings: _earnings, suggestedCode: _suggested, ...data } = creator;
    const fields = [
      { key: 'data', value: JSON.stringify({ ...data, customerId }) },
      { key: 'status', value: status },
      { key: 'code', value: code || '' },
      { key: 'customer', value: customerId || '' },
    ];
    if (id) {
      const out = await gql(
        `mutation CreatorObjectUpdate($id: ID!, $metaobject: MetaobjectUpdateInput!) {
          metaobjectUpdate(id: $id, metaobject: $metaobject) { metaobject { id handle updatedAt fields { key value } } userErrors { field message } }
        }`,
        { id, metaobject: { fields } }
      );
      return parse(assertNoUserErrors(out.metaobjectUpdate, 'Could not save').metaobject);
    }
    await ensureDefinition();
    const out = await gql(
      `mutation CreatorObjectCreate($metaobject: MetaobjectCreateInput!) {
        metaobjectCreate(metaobject: $metaobject) { metaobject { id handle updatedAt fields { key value } } userErrors { field message } }
      }`,
      { metaobject: { type: CREATOR_TYPE, fields } }
    );
    return parse(assertNoUserErrors(out.metaobjectCreate, 'Could not save your application').metaobject);
  }

  async function find(id) {
    if (!isId(id)) throw bad('Creator not found.', 404, 'not_found');
    const c = (await list()).find((x) => x.id === id);
    if (!c) throw bad('Creator not found.', 404, 'not_found');
    return c;
  }

  /** Orders that used any of these codes, since the first creator was approved. */
  async function ordersWithCodes(creators) {
    const codes = creators.map((c) => c.code).filter(Boolean);
    if (!codes.length) return [];
    const first = creators.map((c) => c.approvedAt).filter(Boolean).sort()[0];
    const query = first ? `created_at:>=${first.slice(0, 10)}` : null;
    const out = [];
    let after = null;
    for (let i = 0; i < 20; i += 1) {
      const data = await gql(ORDER_QUERY, { after, query });
      for (const o of data.orders.nodes) {
        if (!(o.discountCodes || []).length) continue;
        out.push({
          name: o.name,
          createdAt: o.createdAt,
          discountCodes: o.discountCodes,
          subtotal: money(o.currentSubtotalPriceSet),
          cancelled: Boolean(o.cancelledAt),
          paid: ['PAID', 'PARTIALLY_REFUNDED'].includes(o.displayFinancialStatus),
        });
      }
      if (!data.orders.pageInfo.hasNextPage) break;
      after = data.orders.pageInfo.endCursor;
    }
    return out;
  }

  async function createDiscount(creator) {
    const data = await gql(
      `mutation CreatorDiscountCreate($basicCodeDiscount: DiscountCodeBasicInput!) {
        discountCodeBasicCreate(basicCodeDiscount: $basicCodeDiscount) { codeDiscountNode { id } userErrors { field message } }
      }`,
      {
        basicCodeDiscount: {
          title: `Creator: ${creator.name} (${creator.code})`,
          code: creator.code,
          startsAt: now().toISOString(),
          context: { all: 'ALL' },
          customerGets: { value: { percentage: creator.off / 100 }, items: { all: true } },
          appliesOncePerCustomer: false,
          tags: ['creator'],
          combinesWith: { orderDiscounts: false, productDiscounts: false, shippingDiscounts: true },
        },
      }
    );
    return assertNoUserErrors(data.discountCodeBasicCreate, 'Could not make the discount code in Shopify').codeDiscountNode.id;
  }

  // A friendlier message when the Shopify app has no discount permission yet.
  async function tryDiscount(fn) {
    try {
      return await fn();
    } catch (error) {
      if (error.code === 'missing_scope') {
        throw bad('The Shopify app cannot make discount codes yet: add the read_discounts and write_discounts scopes (Admin > Setup). Or make the code in Shopify yourself and tick "I made this code in Shopify myself".', 403, 'missing_scope');
      }
      throw error;
    }
  }

  async function setDiscountActive(discountId, active) {
    if (!discountId) return;
    const op = active ? 'discountCodeActivate' : 'discountCodeDeactivate';
    const data = await gql(
      `mutation CreatorDiscount${active ? 'On' : 'Off'}($id: ID!) { ${op}(id: $id) { codeDiscountNode { id } userErrors { field message } } }`,
      { id: discountId }
    );
    assertNoUserErrors(data[op], 'Could not change the discount code');
  }

  const mineOf = async (customerId) => (await list()).find((c) => c.customerId === customerId) || null;

  return {
    // ---------------------------------------------------------------- creator (signed-in shopper)
    async me(session) {
      const creator = await mineOf(session.customerId);
      if (!creator) return { creator: null, defaults: { rate: DEFAULT_RATE, off: DEFAULT_OFF } };
      const earnings = creator.status === 'approved' || creator.status === 'paused'
        ? creatorEarnings(creator, await ordersWithCodes([creator]))
        : null;
      return { creator: creatorView(creator), earnings };
    },

    async apply(body, session) {
      const app = cleanApplication(body);
      const existing = await mineOf(session.customerId);
      if (existing && existing.status !== 'rejected') throw bad('You have already applied. We will WhatsApp you soon.', 409, 'exists');
      const creator = await save({
        ...(existing || {}),
        ...app,
        id: existing?.id,
        email: session.email || '',
        customerId: session.customerId,
        status: 'pending',
        remark: '',
        createdAt: existing?.createdAt || now().toISOString(),
      });
      return { creator: creatorView(creator) };
    },

    async saveUpi(body, session) {
      const creator = await mineOf(session.customerId);
      if (!creator) throw bad('Please apply first.', 404, 'not_found');
      const upi = oneLine(body.upi, 60).replace(/\s/g, '');
      if (!/^[\w.-]{2,}@[a-zA-Z]{2,}$/.test(upi)) throw bad('Please enter a valid UPI ID (like name@okaxis).');
      return { creator: creatorView(await save({ ...creator, upi })) };
    },

    // ---------------------------------------------------------------- admin
    async adminList() {
      const creators = await list();
      const live = creators.filter((c) => c.code);
      const orders = await ordersWithCodes(live);
      return {
        creators: creators.map((c) => ({ ...c, earnings: c.code ? creatorEarnings(c, orders) : null, suggestedCode: c.code || c.wantedCode || suggestCode(c.name) })),
        pendingCount: creators.filter((c) => c.status === 'pending').length,
        defaults: { rate: DEFAULT_RATE, off: DEFAULT_OFF },
      };
    },

    /** Approve: make the Shopify code (or attach one made by hand in Shopify with existing: true). */
    async adminApprove({ id, code, off = DEFAULT_OFF, rate = DEFAULT_RATE, existing = false } = {}) {
      const creator = await find(id);
      const clean = cleanCode(code);
      if (!clean) throw bad('Code: 4–15 letters or numbers, starting with a letter (e.g. RIYA10).');
      const pct = Math.round(Number(off));
      const commission = Number(rate);
      if (!(pct >= 1 && pct <= 50)) throw bad('Follower discount must be between 1% and 50%.');
      if (!(commission >= 0 && commission <= 30)) throw bad('Commission must be between 0% and 30%.');
      const all = await list();
      if (all.some((c) => c.id !== id && c.code === clean)) throw bad(`${clean} is already given to another creator.`, 409, 'exists');
      const next = { ...creator, code: clean, off: pct, rate: Math.round(commission * 10) / 10, status: 'approved', remark: '' };
      if (!creator.code) next.approvedAt = now().toISOString();
      if (!existing && (!creator.discountId || creator.code !== clean)) {
        next.discountId = await tryDiscount(() => createDiscount(next));
      } else if (existing) {
        next.discountId = '';
      } else if (creator.discountId) {
        await tryDiscount(() => setDiscountActive(creator.discountId, true));
      }
      return { creator: await save(next) };
    },

    async adminSetStatus({ id, status, remark = '' } = {}) {
      if (!['paused', 'rejected', 'approved'].includes(status)) throw bad('Unknown status.');
      const creator = await find(id);
      if (status === 'approved' && !creator.code) throw bad('Approve with a code first.');
      if (creator.discountId && creator.status !== status) await tryDiscount(() => setDiscountActive(creator.discountId, status === 'approved'));
      // manualCode: the code was made by hand in Shopify, so turn it on or off there too.
      return { creator: await save({ ...creator, status, remark: oneLine(remark, 200) }), manualCode: Boolean(creator.code && !creator.discountId) };
    },

    async adminSetRate({ id, rate } = {}) {
      const r = Number(rate);
      if (!(r >= 0 && r <= 30)) throw bad('Commission must be between 0% and 30%.');
      const creator = await find(id);
      return { creator: await save({ ...creator, rate: Math.round(r * 10) / 10 }) };
    },

    async adminPayout({ id, amount, note = '' } = {}) {
      const value = round2(Number(amount));
      if (!(value > 0 && value <= 500000)) throw bad('Enter the amount you paid.');
      const creator = await find(id);
      const payouts = [...(creator.payouts || []), { amount: value, note: oneLine(note, 120), paidAt: now().toISOString() }];
      return { creator: await save({ ...creator, payouts }) };
    },

    async adminDelete({ id } = {}) {
      const creator = await find(id);
      if (creator.discountId && creator.status === 'approved') await setDiscountActive(creator.discountId, false);
      const data = await gql(`mutation CreatorObjectDelete($id: ID!) { metaobjectDelete(id: $id) { deletedId userErrors { field message } } }`, { id });
      assertNoUserErrors(data.metaobjectDelete, 'Could not delete');
      return { deleted: id };
    },
  };
}
