// Customer reviews sent from the website. Each review is one Shopify metaobject
// (type site_review) with the review as JSON and a status the owner sets in
// Admin > Reviews. Only approved reviews are ever shown on the website, and only
// the fields in publicReview(). Storefront access is off: the website reads them
// through /api/reviews.
import { adminGraphql, assertNoUserErrors, ShopifyError } from './shopify.js';

// Not 'product_review': Shopify reserves that name for its own standard definition.
export const REVIEW_TYPE = 'site_review';
export const REVIEW_STATUSES = ['pending', 'approved', 'rejected'];

const bad = (message, status = 400, code = 'bad_request') => new ShopifyError(message, { status, code });
// eslint-disable-next-line no-control-regex -- drop control characters from form text
const text = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').replace(/[ \t]+/g, ' ').trim().slice(0, max);
const oneLine = (v, max) => text(v, max).replace(/\s+/g, ' ');
const isId = (id) => /^gid:\/\/shopify\/Metaobject\/\d+$/.test(String(id || ''));

/** Check and tidy a review sent from the website. Throws a friendly 400 on bad input. */
export function cleanReview(input = {}) {
  const r = {
    product: oneLine(input.product, 120).toLowerCase().replace(/[^a-z0-9-]/g, ''),
    productTitle: oneLine(input.productTitle, 140),
    name: oneLine(input.name, 60),
    city: oneLine(input.city, 40),
    rating: Math.round(Number(input.rating)),
    title: oneLine(input.title, 80),
    body: text(input.body, 1200),
    order: oneLine(input.order, 20).replace(/[^\dA-Za-z#-]/g, ''),
    phone: oneLine(input.phone, 20).replace(/[^\d+]/g, ''),
  };
  if (!r.name) throw bad('Please enter your name.');
  if (!(r.rating >= 1 && r.rating <= 5)) throw bad('Please choose a star rating.');
  if (r.body.length < 10) throw bad('Please write a few words about your gift (at least 10 letters).');
  if (r.phone && !/^\+?\d{10,13}$/.test(r.phone)) throw bad('Please enter a valid phone number, or leave it empty.');
  return r;
}

/** What the website may show: first name and last initial, never phone or order number. */
export function publicReview(r) {
  const [first = '', ...rest] = String(r.name || '').split(' ');
  const last = rest.filter(Boolean).pop();
  return {
    id: String(r.id || '').split('/').pop(),
    product: r.product || '',
    productTitle: r.productTitle || '',
    name: last ? `${first} ${last[0].toUpperCase()}.` : first,
    city: r.city || '',
    rating: r.rating,
    title: r.title || '',
    body: r.body || '',
    verified: Boolean(r.verified),
    createdAt: r.createdAt,
  };
}

const parse = (node) => {
  const f = Object.fromEntries((node?.fields || []).map((x) => [x.key, x.value]));
  let data = {};
  try { data = JSON.parse(f.data || '{}'); } catch { data = {}; }
  return {
    id: node.id,
    ...data,
    status: REVIEW_STATUSES.includes(f.status) ? f.status : 'pending',
    verified: f.verified === 'true',
    createdAt: data.createdAt || node.updatedAt,
    updatedAt: node.updatedAt,
  };
};

const summary = (list) => {
  const count = list.length;
  const average = count ? Math.round((list.reduce((s, r) => s + r.rating, 0) / count) * 10) / 10 : 0;
  return { count, average };
};

export function createReviewStore({ env = process.env, fetchImpl = fetch, now = () => new Date(), cacheMs = 5 * 60_000 } = {}) {
  const gql = (query, variables) => adminGraphql(query, variables, { env, fetchImpl });
  let ensured = false;
  let cache = null; // { at, approved }

  async function ensureDefinition() {
    if (ensured) return;
    const data = await gql(`query ReviewDefinition($type: String!) { metaobjectDefinitionByType(type: $type) { id } }`, { type: REVIEW_TYPE });
    if (!data.metaobjectDefinitionByType) {
      const created = await gql(
        `mutation ReviewCreateDefinition($definition: MetaobjectDefinitionCreateInput!) {
          metaobjectDefinitionCreate(definition: $definition) { metaobjectDefinition { id } userErrors { field message } }
        }`,
        {
          definition: {
            type: REVIEW_TYPE,
            name: 'Product review',
            description: 'Customer reviews from the website. Shown only after approval in Admin > Reviews.',
            access: { storefront: 'NONE' },
            fieldDefinitions: [
              { key: 'data', name: 'Review', type: 'json', required: true },
              { key: 'status', name: 'Status', type: 'single_line_text_field', required: false },
              { key: 'verified', name: 'Verified buyer', type: 'single_line_text_field', required: false },
            ],
          },
        }
      );
      assertNoUserErrors(created.metaobjectDefinitionCreate, 'Could not set up reviews');
    }
    ensured = true;
  }

  async function list() {
    await ensureDefinition();
    const out = [];
    let after = null;
    for (let i = 0; i < 10; i += 1) {
      const data = await gql(
        `query ReviewObjects($type: String!, $after: String) {
          metaobjects(type: $type, first: 250, after: $after) { nodes { id handle updatedAt fields { key value } } pageInfo { hasNextPage endCursor } }
        }`,
        { type: REVIEW_TYPE, after }
      );
      out.push(...data.metaobjects.nodes.map(parse));
      if (!data.metaobjects.pageInfo.hasNextPage) break;
      after = data.metaobjects.pageInfo.endCursor;
    }
    return out.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }

  async function approved() {
    if (cache && Date.now() - cache.at < cacheMs) return cache.approved;
    const all = (await list()).filter((r) => r.status === 'approved').map(publicReview);
    cache = { at: Date.now(), approved: all };
    return all;
  }

  /** Website: approved reviews for one product (or the newest across the store). */
  async function publicList({ product = '', limit = 30 } = {}) {
    const all = await approved();
    const handle = String(product).toLowerCase().replace(/[^a-z0-9-]/g, '');
    const mine = handle ? all.filter((r) => r.product === handle) : all;
    const capped = Math.min(Math.max(Number(limit) || 30, 1), 60);
    return { ...summary(mine), store: summary(all), reviews: mine.slice(0, capped) };
  }

  async function create(input) {
    const review = { ...cleanReview(input), createdAt: now().toISOString() };
    await ensureDefinition();
    const data = await gql(
      `mutation ReviewObjectCreate($metaobject: MetaobjectCreateInput!) {
        metaobjectCreate(metaobject: $metaobject) { metaobject { id handle updatedAt fields { key value } } userErrors { field message } }
      }`,
      { metaobject: { type: REVIEW_TYPE, fields: [{ key: 'data', value: JSON.stringify(review) }, { key: 'status', value: 'pending' }] } }
    );
    assertNoUserErrors(data.metaobjectCreate, 'Could not save your review');
    return { ok: true };
  }

  async function update({ id, status, verified } = {}) {
    if (!isId(id)) throw bad('Review not found.');
    const fields = [];
    if (status !== undefined) {
      if (!REVIEW_STATUSES.includes(status)) throw bad('Unknown status.');
      fields.push({ key: 'status', value: status });
    }
    if (verified !== undefined) fields.push({ key: 'verified', value: verified ? 'true' : 'false' });
    if (!fields.length) throw bad('Nothing to change.');
    const data = await gql(
      `mutation ReviewObjectUpdate($id: ID!, $metaobject: MetaobjectUpdateInput!) {
        metaobjectUpdate(id: $id, metaobject: $metaobject) { metaobject { id handle updatedAt fields { key value } } userErrors { field message } }
      }`,
      { id, metaobject: { fields } }
    );
    cache = null;
    return parse(assertNoUserErrors(data.metaobjectUpdate, 'Could not save').metaobject);
  }

  async function remove({ id } = {}) {
    if (!isId(id)) throw bad('Review not found.');
    const data = await gql(`mutation ReviewObjectDelete($id: ID!) { metaobjectDelete(id: $id) { deletedId userErrors { field message } } }`, { id });
    assertNoUserErrors(data.metaobjectDelete, 'Could not delete');
    cache = null;
    return { deleted: id };
  }

  return {
    create,
    publicList,
    async adminList() {
      const reviews = await list();
      return { reviews, pendingCount: reviews.filter((r) => r.status === 'pending').length };
    },
    async adminUpdate(body) { return { review: await update(body) }; },
    async adminDelete(body) { return remove(body); },
  };
}
