// Artist marketplace: artist profiles, artist products with admin approval,
// category-wise commission and a payout ledger (record only, no money is moved).
// Everything is stored in Shopify (metaobjects, product tags/metafields), so
// there is no separate database. Runs only on the server.
import crypto from 'node:crypto';
import { adminGraphql, assertNoUserErrors, ShopifyError } from './shopify.js';

export const ARTIST_TYPE = 'artist_profile';
export const PAYOUT_TYPE = 'artist_payout';
export const CONFIG_TYPE = 'marketplace_config';
export const CONFIG_HANDLE = 'main';
export const DEFAULT_COMMISSION = 15;
export const MAX_IMAGES = 5;
export const MAX_IMAGE_BYTES = 3_000_000;

/** Categories artists may sell in (existing site categories, matched by the cat-<slug> tag). */
export const ARTIST_CATEGORIES = [
  { slug: 'photo-frames', name: 'Photo Frames' },
  { slug: 'personalised-gifts', name: 'Personalised Gifts' },
  { slug: 'jewellery-accessories', name: 'Jewellery & Accessories' },
  { slug: 'cards-keepsakes', name: 'Cards & Keepsakes' },
  { slug: 'portrait-sketches', name: 'Portrait Sketches' },
  { slug: 'crochet-gifts', name: 'Crochet & Handmade' },
  { slug: 'gift-hampers', name: 'Gift Hampers' },
];
const CATEGORY_BY_SLUG = Object.fromEntries(ARTIST_CATEGORIES.map((c) => [c.slug, c]));

export const ARTIST_STATUSES = ['pending', 'approved', 'rejected', 'suspended'];
export const SELLER_TYPES = ['artist', 'vendor'];
export const TAG = {
  marketplace: 'marketplace',
  artist: (slug) => `artist-${slug}`,
  pending: 'review-pending',
  approved: 'review-approved',
  rejected: 'review-rejected',
  editPending: 'review-edit-pending',
};
const REVIEW_TAGS = [TAG.pending, TAG.approved, TAG.rejected, TAG.editPending];

const round2 = (n) => Math.round(n * 100) / 100;

const bad = (message, status = 400, code = 'bad_request') => new ShopifyError(message, { status, code });
const need = (cond, message) => {
  if (!cond) throw bad(message);
};

// ------------------------------------------------------------------ pure helpers

export function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** Plain text (artist input) → safe HTML paragraphs. Artists never send HTML. */
export function textToHtml(text) {
  return String(text || '')
    .trim()
    .split(/\n{2,}/)
    .filter(Boolean)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

export function htmlToText(html) {
  return String(html || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>\s*<p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .trim();
}

export function categoryOfTags(tags = []) {
  for (const t of tags) {
    const slug = String(t).startsWith('cat-') ? t.slice(4) : null;
    if (slug && CATEGORY_BY_SLUG[slug]) return slug;
  }
  return null;
}

export function artistSlugOfTags(tags = []) {
  if (!tags.includes(TAG.marketplace)) return null;
  const t = tags.find((x) => x.startsWith('artist-'));
  return t ? t.slice('artist-'.length) : null;
}

export function reviewState(tags = []) {
  if (tags.includes(TAG.rejected)) return 'rejected';
  if (tags.includes(TAG.pending)) return 'pending';
  if (tags.includes(TAG.approved)) return tags.includes(TAG.editPending) ? 'edit-pending' : 'approved';
  return 'pending';
}

export function emptyConfig() {
  return { defaultRate: DEFAULT_COMMISSION, rates: {}, history: [] };
}

export function normalizeConfig(raw) {
  const c = raw && typeof raw === 'object' ? raw : {};
  return {
    defaultRate: Number.isFinite(Number(c.defaultRate)) ? Number(c.defaultRate) : DEFAULT_COMMISSION,
    rates: c.rates && typeof c.rates === 'object' ? c.rates : {},
    history: Array.isArray(c.history) ? c.history : [],
  };
}

const validRate = (r) => Number.isFinite(Number(r)) && Number(r) >= 0 && Number(r) <= 90;

/**
 * Apply new rates. Every change is appended to history with its time, so old orders keep
 * the rate that applied when they were placed.
 */
export function applyRates(config, { defaultRate, rates = {} }, at) {
  const next = normalizeConfig(JSON.parse(JSON.stringify(config)));
  const stamp = new Date(at).toISOString();
  if (defaultRate != null && defaultRate !== '') {
    need(validRate(defaultRate), 'Commission must be between 0 and 90%.');
    const r = Number(defaultRate);
    if (r !== next.defaultRate || !next.history.some((h) => h.category === 'default')) {
      next.history.push({ at: stamp, category: 'default', rate: r });
    }
    next.defaultRate = r;
  }
  for (const [slug, value] of Object.entries(rates)) {
    need(CATEGORY_BY_SLUG[slug], `Unknown category: ${slug}`);
    if (value === '' || value == null) {
      if (slug in next.rates) {
        delete next.rates[slug];
        next.history.push({ at: stamp, category: slug, rate: null });
      }
      continue;
    }
    need(validRate(value), 'Commission must be between 0 and 90%.');
    const r = Number(value);
    if (next.rates[slug] !== r) next.history.push({ at: stamp, category: slug, rate: r });
    next.rates[slug] = r;
  }
  next.history = next.history.slice(-500);
  return next;
}

/** Commission % for a category at a given time (category rate, else default rate, as they were then). */
export function rateAt(config, category, when) {
  const c = normalizeConfig(config);
  const t = new Date(when).toISOString();
  // The entry in force at time t. Orders placed before the first recorded rate use that
  // first rate (there was no marketplace commission before it was first set).
  const entryAt = (cat) => {
    const list = c.history.filter((h) => h.category === cat);
    let hit = null;
    for (const h of list) if (h.at <= t) hit = h;
    return hit || list[0] || null;
  };
  if (category) {
    const h = entryAt(category);
    if (h) {
      if (h.rate != null) return Number(h.rate);
    } else if (category in c.rates) {
      return Number(c.rates[category]);
    }
  }
  const d = entryAt('default');
  return d ? Number(d.rate) : c.defaultRate;
}

/**
 * Earnings of artists from orders. Only paid, non-cancelled orders count.
 * Delivered orders are payable; other paid orders are pending.
 */
export function artistEarnings({ orders, config, payouts = [], slugs = null }) {
  const byArtist = {};
  const lines = [];
  const bucket = (slug) =>
    (byArtist[slug] ||= { slug, sales: 0, commission: 0, earning: 0, payable: 0, pending: 0, paidOut: 0, balance: 0, lines: 0 });
  for (const o of orders) {
    if (o.status === 'cancelled' || !o.paid) continue;
    for (const item of o.items || []) {
      const slug = artistSlugOfTags(item.productTags || []);
      if (!slug || (slugs && !slugs.includes(slug))) continue;
      const category = categoryOfTags(item.productTags || []);
      const sale = round2(item.price * item.quantity);
      const rate = rateAt(config, category, o.createdAt);
      const commission = round2((sale * rate) / 100);
      const earning = round2(sale - commission);
      const delivered = o.status === 'delivered';
      const b = bucket(slug);
      b.sales += sale;
      b.commission += commission;
      b.earning += earning;
      b[delivered ? 'payable' : 'pending'] += earning;
      b.lines += 1;
      lines.push({
        orderName: o.name, createdAt: o.createdAt, status: o.status, artist: slug, title: item.title,
        variantTitle: item.variantTitle || '', quantity: item.quantity, price: item.price, category, sale, rate, commission, earning,
      });
    }
  }
  for (const p of payouts) {
    if (slugs && !slugs.includes(p.artist)) continue;
    bucket(p.artist).paidOut += p.amount;
  }
  for (const b of Object.values(byArtist)) {
    for (const k of ['sales', 'commission', 'earning', 'payable', 'pending', 'paidOut']) b[k] = round2(b[k]);
    b.balance = round2(b.payable - b.paidOut);
  }
  return { artists: byArtist, lines };
}

const fieldsOf = (node) => Object.fromEntries((node?.fields || []).map((f) => [f.key, f.value]));

export function normalizeArtist(node) {
  const f = fieldsOf(node);
  return {
    id: node.id,
    customerId: f.customer_id || '',
    email: f.email || '',
    name: f.name || '',
    storeName: f.store_name || '',
    slug: f.slug || '',
    phone: f.phone || '',
    city: f.city || '',
    instagram: f.instagram || '',
    bio: f.bio || '',
    upiId: f.upi_id || '',
    sellerType: SELLER_TYPES.includes(f.seller_type) ? f.seller_type : 'artist',
    status: ARTIST_STATUSES.includes(f.status) ? f.status : 'pending',
    remark: f.remark || '',
    updatedAt: node.updatedAt || null,
  };
}

/** What an artist (or the public) may see about an artist. No UPI for others. */
export const publicArtist = (a) => ({ storeName: a.storeName, slug: a.slug, city: a.city, instagram: a.instagram, bio: a.bio, sellerType: a.sellerType });

export function normalizePayout(node) {
  const f = fieldsOf(node);
  return {
    id: node.id,
    artist: f.artist || '',
    amount: Number(f.amount || 0),
    date: f.date || '',
    reference: f.reference || '',
    note: f.note || '',
  };
}

function parseJson(value) {
  try {
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
}

export function normalizeArtistProduct(p) {
  const tags = p.tags || [];
  const variant = p.variants?.nodes?.[0] || {};
  const pendingEdit = parseJson(p.pendingEdit?.value);
  return {
    id: p.id,
    title: p.title,
    handle: p.handle,
    status: p.status,
    review: reviewState(tags),
    artist: artistSlugOfTags(tags),
    vendor: p.vendor || '',
    category: categoryOfTags(tags),
    description: htmlToText(p.descriptionHtml),
    images: (p.media?.nodes || []).map((m) => m.preview?.image?.url).filter(Boolean),
    media: (p.media?.nodes || []).map((m) => ({ id: m.id, url: m.preview?.image?.url || null })),
    variantId: variant.id || null,
    price: Number(variant.price || 0),
    compareAtPrice: variant.compareAtPrice ? Number(variant.compareAtPrice) : null,
    stock: variant.inventoryQuantity ?? 0,
    inventoryItemId: variant.inventoryItem?.id || null,
    tracked: Boolean(variant.inventoryItem?.tracked),
    note: p.reviewNote?.value || '',
    pendingEdit,
    updatedAt: p.updatedAt || null,
  };
}

/** Validate an artist's product form. Returns clean values. */
export function cleanProductInput(input = {}, { requireImages = true } = {}) {
  const title = String(input.title || '').trim();
  const description = String(input.description || '').trim();
  const category = String(input.category || '');
  const price = Number(input.price);
  const compare = input.compareAtPrice === '' || input.compareAtPrice == null ? null : Number(input.compareAtPrice);
  const stock = input.stock === '' || input.stock == null ? 0 : Math.round(Number(input.stock));
  const images = (Array.isArray(input.images) ? input.images : []).map(String).filter(Boolean);
  need(title.length >= 3 && title.length <= 120, 'Product name 3 se 120 characters ka hona chahiye.');
  need(description.length >= 10 && description.length <= 5000, 'Description kam se kam 10 characters ki likho.');
  need(CATEGORY_BY_SLUG[category], 'Category choose karo.');
  need(Number.isFinite(price) && price >= 1 && price <= 500000, 'Price sahi daalo (₹1 ya zyada).');
  need(compare == null || (Number.isFinite(compare) && compare > price), 'MRP (compare price) selling price se zyada hona chahiye, ya khaali chhodo.');
  need(Number.isFinite(stock) && stock >= 0 && stock <= 10000, 'Stock 0 se 10000 ke beech hona chahiye.');
  need(images.length <= MAX_IMAGES, `Maximum ${MAX_IMAGES} photos.`);
  if (requireImages) need(images.length >= 1, 'Kam se kam 1 photo upload karo.');
  for (const url of images) need(/^https:\/\//.test(url), 'Photo link galat hai. Photo dobara upload karo.');
  return { title, description, category, price, compareAtPrice: compare, stock, images };
}

/** Tags for an artist product: keep unrelated tags, reset artist/category/review tags. */
export function productTags(existing, { artistSlug, category, review, editPending = false }) {
  const keep = (existing || []).filter(
    (t) => t !== TAG.marketplace && !t.startsWith('artist-') && !REVIEW_TAGS.includes(t) && !(t.startsWith('cat-') && CATEGORY_BY_SLUG[t.slice(4)])
  );
  const tags = [...keep, TAG.marketplace, TAG.artist(artistSlug), `cat-${category}`, CATEGORY_BY_SLUG[category].name, review];
  if (editPending) tags.push(TAG.editPending);
  return [...new Set(tags)];
}

// ------------------------------------------------------------------ Shopify data access

const ARTIST_PRODUCT_FIELDS = `
  id title handle status vendor tags descriptionHtml updatedAt
  media(first: 10) { nodes { id preview { image { url } } } }
  variants(first: 1) { nodes { id price compareAtPrice inventoryQuantity inventoryItem { id tracked } } }
  pendingEdit: metafield(namespace: "marketplace", key: "pending_edit") { value }
  reviewNote: metafield(namespace: "marketplace", key: "review_note") { value }
`;

const DEFINITIONS = {
  [ARTIST_TYPE]: {
    name: 'Artist profile',
    description: 'Artists selling on Preeti & You (managed from the store admin).',
    displayNameKey: 'store_name',
    fields: [
      ['customer_id', 'Customer ID', 'single_line_text_field', true],
      ['email', 'Email', 'single_line_text_field'],
      ['name', 'Artist name', 'single_line_text_field'],
      ['store_name', 'Store name', 'single_line_text_field', true],
      ['slug', 'Slug', 'single_line_text_field', true],
      ['phone', 'Phone', 'single_line_text_field'],
      ['city', 'City', 'single_line_text_field'],
      ['instagram', 'Instagram / portfolio', 'single_line_text_field'],
      ['bio', 'About', 'multi_line_text_field'],
      ['upi_id', 'UPI ID (payouts)', 'single_line_text_field'],
      ['seller_type', 'Artist or vendor', 'single_line_text_field'],
      ['status', 'Status', 'single_line_text_field', true],
      ['remark', 'Admin remark', 'multi_line_text_field'],
    ],
  },
  [PAYOUT_TYPE]: {
    name: 'Artist payout',
    description: 'Payouts the owner made to artists (record only).',
    displayNameKey: 'artist',
    fields: [
      ['artist', 'Artist slug', 'single_line_text_field', true],
      ['amount', 'Amount (₹)', 'number_decimal', true],
      ['date', 'Date', 'date', true],
      ['reference', 'UPI / bank reference', 'single_line_text_field'],
      ['note', 'Note', 'multi_line_text_field'],
    ],
  },
  [CONFIG_TYPE]: {
    name: 'Marketplace settings',
    description: 'Commission rates for artist products.',
    displayNameKey: 'name',
    fields: [
      ['name', 'Name', 'single_line_text_field'],
      ['data', 'Settings', 'json', true],
    ],
  },
};

export function createMarketplace({ env = process.env, fetchImpl = fetch, now = () => new Date() } = {}) {
  const gql = (query, variables) => adminGraphql(query, variables, { env, fetchImpl });
  const ensured = new Set();

  async function ensureDefinition(type) {
    if (ensured.has(type)) return;
    const data = await gql(
      `query MarketDefinition($type: String!) { metaobjectDefinitionByType(type: $type) { id fieldDefinitions { key } } }`,
      { type }
    );
    if (!data.metaobjectDefinitionByType) {
      const def = DEFINITIONS[type];
      const created = await gql(
        `mutation MarketCreateDefinition($definition: MetaobjectDefinitionCreateInput!) {
          metaobjectDefinitionCreate(definition: $definition) { metaobjectDefinition { id } userErrors { field message } }
        }`,
        {
          definition: {
            type,
            name: def.name,
            description: def.description,
            displayNameKey: def.displayNameKey,
            access: { storefront: 'NONE' },
            fieldDefinitions: def.fields.map(([key, name, t, required]) => ({ key, name, type: t, required: Boolean(required) })),
          },
        }
      );
      assertNoUserErrors(created.metaobjectDefinitionCreate, 'Could not set up the artist marketplace');
    } else if (data.metaobjectDefinitionByType.fieldDefinitions) {
      // Fields added after the store was set up (e.g. seller_type) are created here.
      const have = new Set(data.metaobjectDefinitionByType.fieldDefinitions.map((f) => f.key));
      const missing = DEFINITIONS[type].fields.filter(([key]) => !have.has(key));
      if (missing.length) {
        const updated = await gql(
          `mutation MarketAddFields($id: ID!, $definition: MetaobjectDefinitionUpdateInput!) {
            metaobjectDefinitionUpdate(id: $id, definition: $definition) { metaobjectDefinition { id } userErrors { field message } }
          }`,
          {
            id: data.metaobjectDefinitionByType.id,
            definition: { fieldDefinitions: missing.map(([key, name, t]) => ({ create: { key, name, type: t, required: false } })) },
          }
        );
        assertNoUserErrors(updated.metaobjectDefinitionUpdate, 'Could not update the artist marketplace');
      }
    }
    ensured.add(type);
  }

  async function listMetaobjects(type) {
    await ensureDefinition(type);
    const out = [];
    let after = null;
    for (let page = 0; page < 8; page += 1) {
      const data = await gql(
        `query MarketObjects($type: String!, $after: String) {
          metaobjects(type: $type, first: 250, after: $after) {
            nodes { id handle updatedAt fields { key value } }
            pageInfo { hasNextPage endCursor }
          }
        }`,
        { type, after }
      );
      out.push(...data.metaobjects.nodes);
      if (!data.metaobjects.pageInfo.hasNextPage) break;
      after = data.metaobjects.pageInfo.endCursor;
    }
    return out;
  }

  const toFields = (obj) =>
    Object.entries(obj)
      .filter(([, v]) => v !== undefined)
      .map(([key, value]) => ({ key, value: value == null ? '' : String(value) }));

  async function createObject(type, fields) {
    await ensureDefinition(type);
    const data = await gql(
      `mutation MarketObjectCreate($metaobject: MetaobjectCreateInput!) {
        metaobjectCreate(metaobject: $metaobject) { metaobject { id handle updatedAt fields { key value } } userErrors { field message } }
      }`,
      { metaobject: { type, fields: toFields(fields) } }
    );
    return assertNoUserErrors(data.metaobjectCreate, 'Could not save').metaobject;
  }

  async function updateObject(id, fields) {
    const data = await gql(
      `mutation MarketObjectUpdate($id: ID!, $metaobject: MetaobjectUpdateInput!) {
        metaobjectUpdate(id: $id, metaobject: $metaobject) { metaobject { id handle updatedAt fields { key value } } userErrors { field message } }
      }`,
      { id, metaobject: { fields: toFields(fields) } }
    );
    return assertNoUserErrors(data.metaobjectUpdate, 'Could not save').metaobject;
  }

  async function deleteObject(id) {
    const data = await gql(
      `mutation MarketObjectDelete($id: ID!) { metaobjectDelete(id: $id) { deletedId userErrors { field message } } }`,
      { id }
    );
    assertNoUserErrors(data.metaobjectDelete, 'Could not delete');
  }

  const listArtists = async () => (await listMetaobjects(ARTIST_TYPE)).map(normalizeArtist);
  const listPayouts = async () =>
    (await listMetaobjects(PAYOUT_TYPE)).map(normalizePayout).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

  async function getConfig() {
    await ensureDefinition(CONFIG_TYPE);
    const data = await gql(
      `query MarketConfig($handle: MetaobjectHandleInput!) { metaobjectByHandle(handle: $handle) { id fields { key value } } }`,
      { handle: { type: CONFIG_TYPE, handle: CONFIG_HANDLE } }
    );
    const f = fieldsOf(data.metaobjectByHandle);
    return normalizeConfig(parseJson(f.data) || emptyConfig());
  }

  async function saveConfig(config) {
    await ensureDefinition(CONFIG_TYPE);
    const data = await gql(
      `mutation MarketConfigSave($handle: MetaobjectHandleInput!, $metaobject: MetaobjectUpsertInput!) {
        metaobjectUpsert(handle: $handle, metaobject: $metaobject) { metaobject { id } userErrors { field message } }
      }`,
      {
        handle: { type: CONFIG_TYPE, handle: CONFIG_HANDLE },
        metaobject: { fields: [{ key: 'name', value: 'Commission' }, { key: 'data', value: JSON.stringify(config) }] },
      }
    );
    assertNoUserErrors(data.metaobjectUpsert, 'Could not save commission');
    return config;
  }

  async function artistProducts(query) {
    const out = [];
    let after = null;
    for (let page = 0; page < 6; page += 1) {
      const data = await gql(
        `query MarketProducts($query: String, $after: String) {
          products(first: 50, after: $after, query: $query, sortKey: UPDATED_AT, reverse: true) {
            nodes { ${ARTIST_PRODUCT_FIELDS} }
            pageInfo { hasNextPage endCursor }
          }
        }`,
        { query, after }
      );
      out.push(...data.products.nodes.map(normalizeArtistProduct));
      if (!data.products.pageInfo.hasNextPage) break;
      after = data.products.pageInfo.endCursor;
    }
    return out;
  }

  async function getProduct(id) {
    const data = await gql(`query MarketProduct($id: ID!) { product(id: $id) { ${ARTIST_PRODUCT_FIELDS} } }`, { id });
    if (!data.product) throw bad('Product nahi mila.', 404, 'not_found');
    return { raw: data.product, product: normalizeArtistProduct(data.product) };
  }

  async function primaryLocationId() {
    const data = await gql(`query MarketLocations { locations(first: 1) { nodes { id } } }`);
    const id = data.locations?.nodes?.[0]?.id;
    if (!id) throw bad('No store location found in Shopify.');
    return id;
  }

  async function setMetafields(ownerId, values) {
    const data = await gql(
      `mutation MarketMetafields($metafields: [MetafieldsSetInput!]!) {
        metafieldsSet(metafields: $metafields) { metafields { id } userErrors { field message } }
      }`,
      {
        metafields: Object.entries(values).map(([key, v]) => ({
          ownerId,
          namespace: 'marketplace',
          key,
          type: key === 'pending_edit' ? 'json' : 'multi_line_text_field',
          value: v,
        })),
      }
    );
    assertNoUserErrors(data.metafieldsSet, 'Could not save');
  }

  async function deleteMetafield(ownerId, key) {
    const data = await gql(
      `mutation MarketMetafieldDelete($metafields: [MetafieldIdentifierInput!]!) {
        metafieldsDelete(metafields: $metafields) { deletedMetafields { key } userErrors { field message } }
      }`,
      { metafields: [{ ownerId, namespace: 'marketplace', key }] }
    );
    assertNoUserErrors(data.metafieldsDelete, 'Could not save');
  }

  async function productSet(input, identifier) {
    const data = await gql(
      `mutation MarketProductSet($input: ProductSetInput!, $identifier: ProductSetIdentifiers) {
        productSet(input: $input, identifier: $identifier, synchronous: true) { product { id status } userErrors { field message } }
      }`,
      { input, identifier: identifier || null }
    );
    return assertNoUserErrors(data.productSet, 'Shopify ne product save nahi kiya').product;
  }

  async function setTags(id, add, remove) {
    const data = await gql(
      `mutation MarketTags($id: ID!, $add: [String!]!, $remove: [String!]!) {
        tagsRemove(id: $id, tags: $remove) { userErrors { field message } }
        tagsAdd(id: $id, tags: $add) { userErrors { field message } }
      }`,
      { id, add, remove }
    );
    assertNoUserErrors(data.tagsRemove, 'Could not update the product');
    assertNoUserErrors(data.tagsAdd, 'Could not update the product');
  }

  async function setStatus(id, status) {
    const data = await gql(
      `mutation MarketProductStatus($product: ProductUpdateInput!) {
        productUpdate(product: $product) { product { id status } userErrors { field message } }
      }`,
      { product: { id, status } }
    );
    assertNoUserErrors(data.productUpdate, 'Could not change the product status');
  }

  /** Online Store + Headless channels (SHOPIFY_PUBLICATION_IDS overrides). */
  async function storefrontPublications() {
    if (env.SHOPIFY_PUBLICATION_IDS) return env.SHOPIFY_PUBLICATION_IDS.split(',').map((s) => s.trim()).filter(Boolean);
    const data = await gql(`query MarketPublications { publications(first: 50) { nodes { id catalog { title } } } }`);
    const all = data.publications.nodes;
    const wanted = all.filter((p) => /online store|headless/i.test(p.catalog?.title || ''));
    return (wanted.length ? wanted : all).map((p) => p.id);
  }

  async function publish(id) {
    const ids = await storefrontPublications();
    const data = await gql(
      `mutation MarketPublish($id: ID!, $input: [PublicationInput!]!) {
        publishablePublish(id: $id, input: $input) { userErrors { field message } }
      }`,
      { id, input: ids.map((publicationId) => ({ publicationId })) }
    );
    assertNoUserErrors(data.publishablePublish, 'Could not publish the product');
  }

  async function unpublish(id) {
    const ids = await storefrontPublications();
    const data = await gql(
      `mutation MarketUnpublish($id: ID!, $input: [PublicationInput!]!) {
        publishableUnpublish(id: $id, input: $input) { userErrors { field message } }
      }`,
      { id, input: ids.map((publicationId) => ({ publicationId })) }
    );
    assertNoUserErrors(data.publishableUnpublish, 'Could not hide the product');
  }

  /**
   * Save staged uploads as Shopify files right away (so a pending edit can wait for approval
   * without its upload links expiring). Returns [{ id, url }] in the same order.
   */
  async function createFiles(sources) {
    if (!sources.length) return [];
    const data = await gql(
      `mutation MarketFileCreate($files: [FileCreateInput!]!) {
        fileCreate(files: $files) { files { id preview { image { url } } } userErrors { field message } }
      }`,
      { files: sources.map((originalSource) => ({ originalSource, contentType: 'IMAGE' })) }
    );
    const files = assertNoUserErrors(data.fileCreate, 'Photo save nahi hui').files || [];
    return files.map((f) => ({ id: f.id, url: f.preview?.image?.url || null }));
  }

  /** Fill in preview URLs for file ids (images still processing come back later). */
  async function fileUrls(ids) {
    if (!ids.length) return {};
    const data = await gql(
      `query MarketFiles($ids: [ID!]!) { nodes(ids: $ids) { id ... on MediaImage { image { url } } } }`,
      { ids }
    );
    return Object.fromEntries((data.nodes || []).filter(Boolean).map((n) => [n.id, n.image?.url || null]));
  }

  /** Upload one image (data URL) to Shopify's staged storage; returns the resourceUrl for productSet. */
  async function uploadImage(dataUrl, filename = 'artist-photo.jpg') {
    const m = /^data:(image\/(jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
    need(m, 'Sirf JPG, PNG ya WebP photo upload karo.');
    const bytes = Buffer.from(m[3], 'base64');
    need(bytes.length > 0 && bytes.length <= MAX_IMAGE_BYTES, 'Photo bahut badi hai (max 3 MB).');
    const mimeType = m[1];
    const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[mimeType];
    const safeName = `${slugify(String(filename).replace(/\.[a-z0-9]+$/i, '')) || 'photo'}-${crypto.randomBytes(3).toString('hex')}.${ext}`;
    const data = await gql(
      `mutation MarketStagedUpload($input: [StagedUploadInput!]!) {
        stagedUploadsCreate(input: $input) { stagedTargets { url resourceUrl parameters { name value } } userErrors { field message } }
      }`,
      { input: [{ resource: 'IMAGE', filename: safeName, mimeType, httpMethod: 'POST', fileSize: String(bytes.length) }] }
    );
    const target = assertNoUserErrors(data.stagedUploadsCreate, 'Photo upload nahi hua').stagedTargets?.[0];
    if (!target) throw bad('Photo upload nahi hua.', 502, 'upload_failed');
    const form = new FormData();
    for (const p of target.parameters) form.append(p.name, p.value);
    form.append('file', new Blob([bytes], { type: mimeType }), safeName);
    const res = await fetchImpl(target.url, { method: 'POST', body: form });
    if (!res.ok && res.status !== 201 && res.status !== 204) throw bad('Photo upload nahi hua. Dobara try karo.', 502, 'upload_failed');
    return target.resourceUrl;
  }

  return {
    gql, listArtists, listPayouts, getConfig, saveConfig, artistProducts, getProduct, primaryLocationId, setMetafields,
    deleteMetafield, productSet, createFiles, fileUrls, setTags, setStatus, publish, unpublish, uploadImage, createObject, updateObject, deleteObject, now,
  };
}
