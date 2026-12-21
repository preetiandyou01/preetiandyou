// Gift links: send a gift without knowing the address.
// The sender picks gifts and gets a private link to share (on WhatsApp). The person
// who opens it types their own delivery address, and only then the order is made in
// Shopify (payment pending, settled with the sender on WhatsApp as for every order).
// Each link is one metaobject (type gift_link, handle gift-<code>) with the gift as
// JSON and a status. Storefront access is off; only this server reads it.
import crypto from 'node:crypto';
import { orderCustomer } from './orderCustomer.js';
import { adminGraphql, assertNoUserErrors, ShopifyError } from './shopify.js';
import { validateAddress, tidyAddress, toCartAddress, cleanMobile } from '../../src/lib/checkoutAddress.js';
import { deliveryFee } from '../../src/lib/delivery.js';

export const GIFT_TYPE = 'gift_link';
export const GIFT_STATUSES = ['waiting', 'claimed', 'cancelled'];
export const GIFT_DAYS = 30;
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I/L

const bad = (message, status = 400, code = 'bad_request') => new ShopifyError(message, { status, code });
// eslint-disable-next-line no-control-regex -- drop control characters from form text
const text = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').replace(/[ \t]+/g, ' ').trim().slice(0, max);
const oneLine = (v, max) => text(v, max).replace(/\s+/g, ' ');
const firstName = (name) => String(name || '').trim().split(/\s+/)[0] || '';

export function newGiftCode() {
  let out = '';
  for (let i = 0; i < 10; i += 1) out += CODE_CHARS[crypto.randomInt(CODE_CHARS.length)];
  return out;
}

/** Codes are typed by hand too: ignore spaces, dashes and case. */
export function cleanGiftCode(value) {
  const code = String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return new RegExp(`^[${CODE_CHARS}]{10}$`).test(code) ? code : '';
}

/** Check the sender's form and the gifts. Throws a friendly 400 on bad input. */
export function cleanGiftInput(input = {}) {
  const g = {
    senderName: oneLine(input.senderName, 80),
    senderPhone: cleanMobile(input.senderPhone),
    senderEmail: oneLine(input.senderEmail, 120).toLowerCase(),
    recipientName: oneLine(input.recipientName, 80),
    message: text(input.message, 300),
    surprise: Boolean(input.surprise),
    lines: (Array.isArray(input.lines) ? input.lines : []).slice(0, 30).map((l) => ({
      variantId: String(l?.variantId || ''),
      quantity: Math.round(Number(l?.quantity)),
      // Room for a photo-customised line: up to 30 photos plus its name, message and preview.
      attributes: (Array.isArray(l?.attributes) ? l.attributes : []).slice(0, 36)
        .map((a) => ({ key: oneLine(a?.key, 60), value: text(a?.value, 300) }))
        .filter((a) => a.key && a.value),
    })),
  };
  if (g.senderName.length < 2) throw bad('Please enter your name.');
  if (!/^[6-9]\d{9}$/.test(g.senderPhone)) throw bad('Please enter your 10-digit mobile number.');
  if (g.senderEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(g.senderEmail)) throw bad('Please check your email.');
  if (g.recipientName.length < 2) throw bad('Please enter who the gift is for.');
  if (!g.lines.length) throw bad('Your bag is empty.');
  for (const l of g.lines) {
    if (!/^gid:\/\/shopify\/ProductVariant\/\d+$/.test(l.variantId)) throw bad('One of the gifts could not be found. Please refresh your bag.');
    if (!Number.isFinite(l.quantity) || l.quantity < 1 || l.quantity > 20) throw bad('Please check the quantities in your bag.');
  }
  return g;
}

const parse = (node) => {
  if (!node) return null;
  const f = Object.fromEntries((node.fields || []).map((x) => [x.key, x.value]));
  let data = {};
  try { data = JSON.parse(f.data || '{}'); } catch { data = {}; }
  return { id: node.id, handle: node.handle, ...data, status: GIFT_STATUSES.includes(f.status) ? f.status : 'waiting', updatedAt: node.updatedAt };
};

/** What the person opening the link may see: never the sender's phone or email. */
export function publicGift(gift, now = new Date()) {
  const expired = gift.status === 'waiting' && new Date(gift.expiresAt) < now;
  return {
    code: gift.code,
    from: firstName(gift.sender?.name),
    to: gift.recipientName,
    message: gift.message || '',
    surprise: Boolean(gift.surprise),
    itemCount: (gift.lines || []).reduce((a, l) => a + l.quantity, 0),
    items: gift.surprise ? [] : (gift.lines || []).map((l) => ({ title: l.title, variant: l.variant, quantity: l.quantity, image: l.image })),
    status: expired ? 'expired' : gift.status,
    expiresAt: gift.expiresAt,
    orderName: gift.status === 'claimed' ? gift.orderName || '' : '',
  };
}

export function createGiftStore({ env = process.env, fetchImpl = fetch, now = () => new Date() } = {}) {
  const gql = (query, variables) => adminGraphql(query, variables, { env, fetchImpl });
  let ensured = false;

  async function ensureDefinition() {
    if (ensured) return;
    const data = await gql(`query GiftDefinition($type: String!) { metaobjectDefinitionByType(type: $type) { id } }`, { type: GIFT_TYPE });
    if (!data.metaobjectDefinitionByType) {
      const created = await gql(
        `mutation GiftCreateDefinition($definition: MetaobjectDefinitionCreateInput!) {
          metaobjectDefinitionCreate(definition: $definition) { metaobjectDefinition { id } userErrors { field message } }
        }`,
        {
          definition: {
            type: GIFT_TYPE,
            name: 'Gift link',
            description: 'Gifts sent as a link; the receiver adds the delivery address.',
            access: { storefront: 'NONE' },
            fieldDefinitions: [
              { key: 'data', name: 'Gift', type: 'json', required: true },
              { key: 'status', name: 'Status', type: 'single_line_text_field', required: false },
            ],
          },
        }
      );
      assertNoUserErrors(created.metaobjectDefinitionCreate, 'Could not set up gift links');
    }
    ensured = true;
  }

  async function find(code) {
    const clean = cleanGiftCode(code);
    if (!clean) throw bad('This gift code is not right. Please check it and try again.', 404, 'not_found');
    await ensureDefinition();
    const data = await gql(
      `query GiftByHandle($handle: MetaobjectHandleInput!) { metaobjectByHandle(handle: $handle) { id handle updatedAt fields { key value } } }`,
      { handle: { type: GIFT_TYPE, handle: `gift-${clean.toLowerCase()}` } }
    );
    const gift = parse(data.metaobjectByHandle);
    if (!gift) throw bad('We could not find this gift. Please check the code.', 404, 'not_found');
    return gift;
  }

  async function save(gift, status) {
    const { id, handle: _h, status: _s, updatedAt: _u, ...data } = gift;
    const out = await gql(
      `mutation GiftSave($id: ID!, $metaobject: MetaobjectUpdateInput!) {
        metaobjectUpdate(id: $id, metaobject: $metaobject) { metaobject { id handle updatedAt fields { key value } } userErrors { field message } }
      }`,
      { id, metaobject: { fields: [{ key: 'data', value: JSON.stringify(data) }, { key: 'status', value: status }] } }
    );
    return parse(assertNoUserErrors(out.metaobjectUpdate, 'Could not save the gift').metaobject);
  }

  /** Sender: save the gift with prices from Shopify (never the browser's) and return its code. */
  async function create(input) {
    const g = cleanGiftInput(input);
    const ids = [...new Set(g.lines.map((l) => l.variantId))];
    const found = await gql(
      `query GiftVariants($ids: [ID!]!) {
        nodes(ids: $ids) { ... on ProductVariant { id title price availableForSale image { url } product { title handle status featuredImage { url } } } }
      }`,
      { ids }
    );
    const byId = new Map((found.nodes || []).filter(Boolean).map((v) => [v.id, v]));
    const lines = g.lines.map((l) => {
      const v = byId.get(l.variantId);
      if (!v || v.product?.status !== 'ACTIVE' || v.availableForSale === false) throw bad('One of the gifts is not available any more. Please update your bag.');
      return {
        ...l,
        title: v.product.title,
        variant: v.title && v.title !== 'Default Title' ? v.title : '',
        handle: v.product.handle,
        image: v.image?.url || v.product.featuredImage?.url || '',
        price: Number(v.price),
      };
    });
    const created = now();
    const gift = {
      code: newGiftCode(),
      sender: { name: g.senderName, phone: g.senderPhone, email: g.senderEmail },
      recipientName: g.recipientName,
      message: g.message,
      surprise: g.surprise,
      lines,
      ...(() => {
        const items = lines.reduce((a, l) => a + l.price * l.quantity, 0);
        const shipping = deliveryFee(items); // free from ₹500
        return { shipping, total: items + shipping };
      })(),
      createdAt: created.toISOString(),
      expiresAt: new Date(created.getTime() + GIFT_DAYS * 86_400_000).toISOString(),
    };
    await ensureDefinition();
    const data = await gql(
      `mutation GiftCreate($metaobject: MetaobjectCreateInput!) {
        metaobjectCreate(metaobject: $metaobject) { metaobject { id handle updatedAt fields { key value } } userErrors { field message } }
      }`,
      { metaobject: { type: GIFT_TYPE, handle: `gift-${gift.code.toLowerCase()}`, fields: [{ key: 'data', value: JSON.stringify(gift) }, { key: 'status', value: 'waiting' }] } }
    );
    assertNoUserErrors(data.metaobjectCreate, 'Could not create the gift link');
    return { code: gift.code, total: gift.total, expiresAt: gift.expiresAt, recipientName: gift.recipientName };
  }

  async function view(code) {
    return publicGift(await find(code), now());
  }

  /** Receiver: add the address; this makes the Shopify order. Works once. */
  async function claim({ code, address } = {}) {
    const gift = await find(code);
    const pub = publicGift(gift, now());
    if (pub.status === 'claimed') throw bad('This gift has already been claimed. 🎉', 409, 'claimed');
    if (pub.status === 'expired') throw bad('This gift link has expired. Please ask the sender to contact us.', 410, 'expired');
    if (pub.status !== 'waiting') throw bad('This gift link is no longer active.', 410, 'inactive');
    const errors = validateAddress(address || {});
    if (Object.keys(errors).length) throw bad(Object.values(errors)[0]);
    const a = tidyAddress(address);
    const ship = toCartAddress(a);

    // Mark it first, so a second tap cannot make a second order.
    const claiming = await save({ ...gift, claimedAt: now().toISOString() }, 'claimed');
    const inr = (amount) => ({ shopMoney: { amount: Number(amount).toFixed(2), currencyCode: 'INR' } });
    const note = [
      `🎁 Gift link ${gift.code}`,
      `From: ${gift.sender.name} (+91 ${gift.sender.phone}${gift.sender.email ? `, ${gift.sender.email}` : ''})`,
      `For: ${gift.recipientName}`,
      gift.message ? `Message: ${gift.message}` : '',
      gift.surprise ? 'Surprise: do not tell the receiver what is inside.' : '',
      'Payment: collect from the sender on WhatsApp.',
    ].filter(Boolean).join('\n');
    try {
      const data = await gql(
        `mutation GiftOrderCreate($order: OrderCreateOrderInput!, $options: OrderCreateOptionsInput) {
          orderCreate(order: $order, options: $options) { order { id name } userErrors { field message } }
        }`,
        {
          order: {
            currency: 'INR',
            sourceName: 'gift-link',
            tags: ['gift-link', 'status:new'],
            note,
            phone: ship.phone,
            financialStatus: 'PENDING',
            customer: await orderCustomer(gql, { firstName: ship.firstName, lastName: ship.lastName, phone: ship.phone, tags: ['gift-receiver'] }),
            shippingAddress: ship,
            customAttributes: [{ key: 'Gift link', value: gift.code }, { key: 'Gift from', value: gift.sender.name }],
            ...(gift.shipping > 0 ? { shippingLines: [{ title: 'Delivery', priceSet: inr(gift.shipping) }] } : {}),
            lineItems: gift.lines.map((l) => ({
              variantId: l.variantId,
              quantity: l.quantity,
              priceSet: inr(l.price),
              properties: l.attributes.map((x) => ({ name: x.key, value: x.value })),
            })),
          },
          options: { inventoryBehaviour: 'DECREMENT_IGNORING_POLICY', sendReceipt: false, sendFulfillmentReceipt: false },
        }
      );
      const order = assertNoUserErrors(data.orderCreate, 'Could not place the gift order').order;
      await save({ ...claiming, orderId: order.id, orderName: order.name }, 'claimed').catch(() => null);
      return { ok: true, orderName: order.name };
    } catch (error) {
      await save({ ...gift }, 'waiting').catch(() => null);
      throw error;
    }
  }

  return { create, view, claim };
}
