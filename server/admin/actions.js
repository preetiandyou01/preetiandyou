// Business manager actions: dashboard, orders, customers, products & stock, expenses.
// Every action talks to Shopify, so the data is live and the same on every device.
import { customiserTags, readCustomAttributes } from '../../src/lib/customiser.js';
import crypto from 'node:crypto';
import { orderCustomer } from './orderCustomer.js';
import { adminGraphql, assertNoUserErrors, ShopifyError } from './shopify.js';
import {
  assertRedeem, coinLedger, COINS, COINS_TAG, customerByPhone, linkedCustomerIds, maxRedeemable, ordersOfCustomers,
} from './coins.js';

export const ORDER_STATUSES = ['new', 'packed', 'shipped', 'delivered'];
export const EXPENSE_TYPE = 'business_expense';
export const EXPENSE_CATEGORIES = ['Packing', 'Delivery', 'Product purchase', 'Marketing / Ads', 'Rent & bills', 'Salary', 'Other'];
export const LOW_STOCK = 3;
export const REQUIRED_SCOPES = [
  'read_orders', 'write_orders', 'read_customers', 'write_customers', 'read_products', 'write_products',
  'read_inventory', 'write_inventory', 'read_locations', 'read_metaobject_definitions', 'write_metaobject_definitions',
  'read_metaobjects', 'write_metaobjects', 'read_publications', 'write_publications', 'read_content', 'write_content', 'read_files', 'write_files',
];

const money = (set) => Number(set?.shopMoney?.amount ?? set?.amount ?? 0);
const STATUS_PREFIX = 'status:';

// ------------------------------------------------------------------ helpers (pure)

export function orderStatus(order) {
  if (order.cancelledAt) return 'cancelled';
  const tag = (order.tags || []).find((t) => t.startsWith(STATUS_PREFIX));
  const status = tag?.slice(STATUS_PREFIX.length);
  if (ORDER_STATUSES.includes(status)) return status;
  if (order.displayFulfillmentStatus === 'FULFILLED') return 'shipped';
  return 'new';
}

export function isPaid(order) {
  return ['PAID', 'PARTIALLY_REFUNDED'].includes(order.displayFinancialStatus);
}

function readLineNotes(attributes) {
  const { photos, preview, details } = readCustomAttributes(attributes || []);
  return { details, photos, preview };
}

export function normalizeOrder(o) {
  const address = o.shippingAddress || {};
  const items = (o.lineItems?.nodes || []).map((li) => ({
    title: li.title,
    variantTitle: li.variantTitle && li.variantTitle !== 'Default Title' ? li.variantTitle : '',
    quantity: li.quantity,
    price: money(li.originalUnitPriceSet),
    unitCost: li.variant?.inventoryItem?.unitCost ? Number(li.variant.inventoryItem.unitCost.amount) : null,
    image: li.image?.url || null,
    vendor: li.vendor || '',
    productId: li.product?.id || null,
    productTags: li.product?.tags || [],
    // Photo customiser notes (see src/lib/customiser.js): visible details, plus hidden photos and preview.
    ...readLineNotes(li.customAttributes),
  }));
  return {
    id: o.id,
    name: o.name,
    createdAt: o.createdAt,
    status: orderStatus(o),
    paid: isPaid(o),
    financialStatus: o.displayFinancialStatus,
    total: money(o.totalPriceSet),
    note: o.note || '',
    source: o.sourceName || '',
    tags: o.tags || [],
    customer: {
      id: o.customer?.id || null,
      name: o.customer?.displayName || address.name || 'Guest',
      phone: o.customer?.defaultPhoneNumber?.phoneNumber || o.phone || address.phone || '',
      lifetimeOrders: o.customer?.numberOfOrders != null ? Number(o.customer.numberOfOrders) : null,
    },
    address: [address.address1, address.address2, address.city, address.province, address.zip].filter(Boolean).join(', '),
    items,
  };
}

/** Product cost of an order (only items that have a cost price set). */
export function orderCost(order) {
  return order.items.reduce((sum, it) => sum + (it.unitCost != null ? it.unitCost * it.quantity : 0), 0);
}

export function monthKey(date) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** Numbers for the dashboard. orders = normalized orders, expenses = normalized expenses. */
export function summarize({ orders, expenses, now = new Date(), lowStock = [] }) {
  const today = now.toDateString();
  const month = monthKey(now);
  const live = orders.filter((o) => o.status !== 'cancelled');
  const sum = (list, f) => list.reduce((a, x) => a + f(x), 0);
  const monthOrders = live.filter((o) => monthKey(o.createdAt) === month);
  const monthExpenses = expenses.filter((e) => monthKey(e.date) === month);
  const sales = sum(monthOrders, (o) => o.total);
  const cost = sum(monthOrders, orderCost);
  const spent = sum(monthExpenses, (e) => e.amount);
  return {
    todaySales: sum(live.filter((o) => new Date(o.createdAt).toDateString() === today), (o) => o.total),
    todayOrders: live.filter((o) => new Date(o.createdAt).toDateString() === today).length,
    monthSales: sales,
    monthOrders: monthOrders.length,
    monthProductCost: cost,
    monthExpenses: spent,
    monthProfit: sales - cost - spent,
    pendingOrders: live.filter((o) => o.status !== 'delivered').length,
    toShip: live.filter((o) => o.status === 'new' || o.status === 'packed').length,
    unpaidAmount: sum(live.filter((o) => !o.paid), (o) => o.total),
    unpaidOrders: live.filter((o) => !o.paid).length,
    lowStock,
    expensesByCategory: EXPENSE_CATEGORIES.map((c) => ({
      category: c,
      amount: sum(monthExpenses.filter((e) => e.category === c), (e) => e.amount),
    })).filter((x) => x.amount > 0),
  };
}

const DAY_MS = 86400_000;

/** Local calendar day as YYYY-MM-DD. */
export function dayKey(date) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const pctChange = (cur, prev) => (prev ? ((cur - prev) / Math.abs(prev)) * 100 : null);

/**
 * Dashboard insights from real orders (and expenses): this month so far compared with the same
 * days of last month, a daily sales series, best sellers and the week's top customers.
 * orders must cover at least the start of last month until now (the dashboard fetches that).
 */
export function insights({ orders, expenses = [], now = new Date() }) {
  const thisStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const prevStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  // the same number of days into last month, capped at the end of last month
  const prevEnd = new Date(Math.min(prevStart.getTime() + (now.getTime() - thisStart.getTime()), thisStart.getTime()));
  const t = (o) => new Date(o.createdAt).getTime();
  const live = orders.filter((o) => o.status !== 'cancelled');
  const sum = (list, f) => list.reduce((a, x) => a + f(x), 0);
  const custKey = (o) => o.customer?.id || o.customer?.phone || '';

  // every order (cancelled too) per customer: Shopify's lifetime count includes them
  const byCustomer = new Map();
  for (const o of orders) {
    const k = custKey(o);
    if (!k) continue;
    if (!byCustomer.has(k)) byCustomer.set(k, []);
    byCustomer.get(k).push(o);
  }

  const period = (a, b) => {
    const list = live.filter((o) => t(o) >= a.getTime() && t(o) < b.getTime());
    const revenue = sum(list, (o) => o.total);
    const customers = [...new Set(list.map(custKey).filter(Boolean))];
    let fresh = 0;
    let repeat = 0;
    for (const k of customers) {
      const all = byCustomer.get(k);
      const lifetime = all[0].customer.lifetimeOrders ?? all.length;
      const first = Math.min(...all.filter((o) => o.status !== 'cancelled').map(t));
      // new: first order is in this period and there are no orders from before what we fetched
      if (first >= a.getTime() && lifetime <= all.length) fresh += 1;
      // repeat: at least 2 orders by the end of the period
      const later = all.filter((o) => t(o) >= b.getTime()).length;
      if (lifetime - later >= 2) repeat += 1;
    }
    const spent = sum(expenses.filter((e) => {
      const d = new Date(`${e.date}T12:00:00`);
      return d >= a && d < b;
    }), (e) => e.amount);
    return {
      revenue,
      aov: list.length ? revenue / list.length : 0,
      newCustomers: fresh,
      repeatRate: customers.length ? (repeat / customers.length) * 100 : null,
      profit: revenue - sum(list, orderCost) - spent,
    };
  };

  const cur = period(thisStart, new Date(now.getTime() + 1));
  const prev = period(prevStart, prevEnd);
  const kpis = {};
  for (const key of Object.keys(cur)) {
    const known = cur[key] != null && prev[key] != null;
    kpis[key] = {
      value: cur[key],
      previous: prev[key],
      change: known ? pctChange(cur[key], prev[key]) : null,
      delta: known ? cur[key] - prev[key] : null,
    };
  }

  // the last 30 days, oldest first
  const daily = [];
  for (let i = 29; i >= 0; i -= 1) {
    daily.push({ date: dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)), sales: 0, orders: 0 });
  }
  const dayIndex = new Map(daily.map((d, i) => [d.date, i]));
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29).getTime();
  const recent = live.filter((o) => t(o) >= from && t(o) <= now.getTime());
  for (const o of recent) {
    const d = daily[dayIndex.get(dayKey(o.createdAt))];
    if (!d) continue;
    d.sales += o.total;
    d.orders += 1;
  }

  const products = new Map();
  for (const o of recent) {
    for (const it of o.items) {
      if ((it.productTags || []).includes('hamper-item')) continue;
      const k = it.productId || it.title;
      const p = products.get(k) || { id: k, title: it.title, image: it.image, sold: 0, sales: 0 };
      p.sold += it.quantity;
      p.sales += it.price * it.quantity;
      p.image = p.image || it.image;
      products.set(k, p);
    }
  }
  const topProducts = [...products.values()].sort((a, b) => b.sold - a.sold || b.sales - a.sales).slice(0, 5);

  const weekAgo = now.getTime() - 7 * DAY_MS;
  const people = new Map();
  for (const o of live) {
    if (t(o) < weekAgo || t(o) > now.getTime()) continue;
    const k = custKey(o) || `guest:${o.customer?.name}`;
    const c = people.get(k) || { id: o.customer?.id || null, name: o.customer?.name || 'Guest', phone: o.customer?.phone || '', orders: 0, spent: 0 };
    c.orders += 1;
    c.spent += o.total;
    people.set(k, c);
  }
  const topCustomers = [...people.values()].sort((a, b) => b.spent - a.spent || b.orders - a.orders).slice(0, 5);

  return { kpis, daily, topProducts, topCustomers };
}

export function normalizeExpense(node) {
  const f = Object.fromEntries((node.fields || []).map((x) => [x.key, x.value]));
  return {
    id: node.id,
    date: f.date || node.updatedAt?.slice(0, 10) || '',
    category: f.category || 'Other',
    amount: Number(f.amount || 0),
    note: f.note || '',
  };
}

function cleanPhone(phone) {
  const digits = String(phone || '').replace(/[^\d+]/g, '');
  if (!digits) return '';
  if (digits.startsWith('+')) return digits;
  const d = digits.replace(/^0+/, '');
  return d.length === 10 ? `+91${d}` : `+${d}`;
}

function splitName(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  return { firstName: parts[0] || 'Customer', lastName: parts.slice(1).join(' ') || '' };
}

const need = (cond, message) => {
  if (!cond) throw new ShopifyError(message, { status: 400, code: 'bad_request' });
};

// ------------------------------------------------------------------ GraphQL

const ORDER_FIELDS = `
  id name createdAt cancelledAt displayFinancialStatus displayFulfillmentStatus tags note sourceName phone
  totalPriceSet { shopMoney { amount } }
  customer { id displayName numberOfOrders defaultPhoneNumber { phoneNumber } }
  shippingAddress { name address1 address2 city province zip phone }
  lineItems(first: 20) { nodes {
    title variantTitle quantity vendor
    customAttributes { key value }
    product { id tags }
    originalUnitPriceSet { shopMoney { amount } }
    image { url(transform: { maxWidth: 160 }) }
    variant { id inventoryItem { unitCost { amount } } }
  } }
`;

export async function fetchOrders(gql, { query = null, max = 250 } = {}) {
  const out = [];
  let after = null;
  while (out.length < max) {
    const data = await gql(
      `query AdminOrders($after: String, $query: String) {
        orders(first: 50, after: $after, query: $query, sortKey: CREATED_AT, reverse: true) {
          nodes { ${ORDER_FIELDS} }
          pageInfo { hasNextPage endCursor }
        }
      }`,
      { after, query }
    );
    out.push(...data.orders.nodes.map(normalizeOrder));
    if (!data.orders.pageInfo.hasNextPage) break;
    after = data.orders.pageInfo.endCursor;
  }
  return out.slice(0, max);
}

async function primaryLocationId(gql) {
  const data = await gql(`query AdminLocations { locations(first: 1) { nodes { id name } } }`);
  const id = data.locations.nodes[0]?.id;
  if (!id) throw new ShopifyError('No store location found in Shopify. Add one in Shopify → Settings → Locations.', { status: 400 });
  return id;
}

async function ensureExpenseDefinition(gql) {
  const data = await gql(
    `query AdminExpenseDefinition($type: String!) { metaobjectDefinitionByType(type: $type) { id } }`,
    { type: EXPENSE_TYPE }
  );
  if (data.metaobjectDefinitionByType) return data.metaobjectDefinitionByType.id;
  const created = await gql(
    `mutation AdminCreateExpenseDefinition($definition: MetaobjectDefinitionCreateInput!) {
      metaobjectDefinitionCreate(definition: $definition) { metaobjectDefinition { id } userErrors { field message } }
    }`,
    {
      definition: {
        type: EXPENSE_TYPE,
        name: 'Business expense',
        description: 'Expenses added from the store admin (Kharcha).',
        displayNameKey: 'category',
        access: { storefront: 'NONE' },
        fieldDefinitions: [
          { key: 'date', name: 'Date', type: 'date', required: true },
          { key: 'category', name: 'Category', type: 'single_line_text_field', required: true },
          { key: 'amount', name: 'Amount (₹)', type: 'number_decimal', required: true },
          { key: 'note', name: 'Note', type: 'multi_line_text_field' },
        ],
      },
    }
  );
  return assertNoUserErrors(created.metaobjectDefinitionCreate, 'Could not set up expenses').metaobjectDefinition.id;
}

async function fetchExpenses(gql) {
  const out = [];
  let after = null;
  for (let page = 0; page < 8; page += 1) {
    const data = await gql(
      `query AdminExpenses($type: String!, $after: String) {
        metaobjects(type: $type, first: 250, after: $after) {
          nodes { id updatedAt fields { key value } }
          pageInfo { hasNextPage endCursor }
        }
      }`,
      { type: EXPENSE_TYPE, after }
    );
    out.push(...data.metaobjects.nodes.map(normalizeExpense));
    if (!data.metaobjects.pageInfo.hasNextPage) break;
    after = data.metaobjects.pageInfo.endCursor;
  }
  return out.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

function normalizeProduct(p) {
  const variants = p.variants.nodes.map((v) => ({
    id: v.id,
    title: v.title === 'Default Title' ? '' : v.title,
    price: Number(v.price),
    stock: v.inventoryQuantity ?? 0,
    tracked: Boolean(v.inventoryItem?.tracked),
    inventoryItemId: v.inventoryItem?.id || null,
    cost: v.inventoryItem?.unitCost ? Number(v.inventoryItem.unitCost.amount) : null,
    sku: v.sku || '',
  }));
  return {
    id: p.id,
    title: p.title,
    handle: p.handle,
    status: p.status,
    productType: p.productType,
    tags: p.tags,
    image: p.featuredMedia?.preview?.image?.url || null,
    totalStock: variants.reduce((a, v) => a + (v.tracked ? v.stock : 0), 0),
    tracked: variants.some((v) => v.tracked),
    variants,
  };
}

const PRODUCT_FIELDS = `
  id title handle status productType tags
  featuredMedia { preview { image { url(transform: { maxWidth: 200 }) } } }
  variants(first: 20) { nodes {
    id title price sku inventoryQuantity
    inventoryItem { id tracked unitCost { amount } }
  } }
`;

async function fetchProducts(gql, { query = null } = {}) {
  const out = [];
  let after = null;
  for (let page = 0; page < 12; page += 1) {
    const data = await gql(
      `query AdminProducts($after: String, $query: String) {
        products(first: 50, after: $after, query: $query, sortKey: TITLE) {
          nodes { ${PRODUCT_FIELDS} }
          pageInfo { hasNextPage endCursor }
        }
      }`,
      { after, query }
    );
    out.push(...data.products.nodes.map(normalizeProduct));
    if (!data.products.pageInfo.hasNextPage) break;
    after = data.products.pageInfo.endCursor;
  }
  return out;
}

// ------------------------------------------------------------------ actions

export function createActions({ env = process.env, fetchImpl = fetch, now = () => new Date() } = {}) {
  const gql = (query, variables) => adminGraphql(query, variables, { env, fetchImpl });

  const actions = {
    async setup() {
      const data = await gql(`query AdminSetup {
        shop { name currencyCode myshopifyDomain }
        currentAppInstallation { accessScopes { handle } }
      }`);
      const have = new Set(data.currentAppInstallation.accessScopes.map((s) => s.handle));
      // write_x includes read_x
      const missing = REQUIRED_SCOPES.filter((s) => !have.has(s) && !have.has(s.replace(/^read_/, 'write_')));
      return { shop: data.shop, missingScopes: missing };
    },

    async dashboard() {
      const since = new Date(now());
      since.setDate(1);
      since.setMonth(since.getMonth() - 1);
      const [orders, expenses, low] = await Promise.all([
        fetchOrders(gql, { query: `created_at:>=${since.toISOString().slice(0, 10)}`, max: 250 }),
        ensureExpenseDefinition(gql).then(() => fetchExpenses(gql)),
        gql(
          `query AdminLowStock($query: String) {
            products(first: 50, query: $query, sortKey: INVENTORY_TOTAL) { nodes { id title totalInventory tracksInventory
              featuredMedia { preview { image { url(transform: { maxWidth: 120 }) } } } } }
          }`,
          { query: `status:active AND inventory_total:<=${LOW_STOCK} AND -tag:hamper-item` }
        ),
      ]);
      const lowStock = low.products.nodes
        .filter((p) => p.tracksInventory)
        .map((p) => ({ id: p.id, title: p.title, stock: p.totalInventory, image: p.featuredMedia?.preview?.image?.url || null }));
      return {
        summary: summarize({ orders, expenses, now: now(), lowStock }),
        insights: insights({ orders, expenses, now: now() }),
        recentOrders: orders.slice(0, 6),
      };
    },

    async ordersList({ search = '' } = {}) {
      const q = String(search).trim();
      return { orders: await fetchOrders(gql, { query: q || null, max: 150 }) };
    },

    /** Coins of the customer with this mobile number (for the New order form). */
    async coinsLookup({ phone = '', subtotal = 0 } = {}) {
      const p = cleanPhone(phone);
      need(p.replace(/\D/g, '').length >= 10, 'Enter a 10-digit mobile number.');
      const found = await customerByPhone(gql, p);
      if (!found) return { found: false, balance: 0, maxUse: 0, rules: COINS };
      const ids = await linkedCustomerIds(gql, found.id);
      const ledger = coinLedger(await ordersOfCustomers(gql, ids, fetchOrders), { now: now() });
      return {
        found: true,
        name: found.displayName,
        balance: ledger.balance,
        expiringSoon: ledger.expiringSoon,
        maxUse: maxRedeemable(subtotal, ledger.balance),
        rules: COINS,
      };
    },

    /** The signed-in shopper's own coins (customer id comes from the server session). */
    async customerCoins({ customerId } = {}) {
      need(customerId, 'Please login again.');
      const ids = await linkedCustomerIds(gql, customerId);
      const ledger = coinLedger(await ordersOfCustomers(gql, ids, fetchOrders), { now: now() });
      return { ...ledger, history: ledger.history.slice(0, 30) };
    },

    async ordersCreate({ customer = {}, items = [], shipping = 0, paid = false, note = '', coins = 0 } = {}) {
      need(String(customer.name || '').trim(), 'Customer name is required.');
      need(String(customer.phone || '').replace(/\D/g, '').length >= 10, 'Enter a 10-digit mobile number.');
      const lines = items.filter((it) => it && Number(it.quantity) > 0);
      need(lines.length, 'Add at least one product.');
      const phone = cleanPhone(customer.phone);
      const { firstName, lastName } = splitName(customer.name);
      const subtotal = lines.reduce((a, it) => a + Number(it.price || 0) * Number(it.quantity), 0);
      let useCoins = 0;
      if (Number(coins) > 0) {
        const found = await customerByPhone(gql, phone);
        const balance = found
          ? coinLedger(await ordersOfCustomers(gql, await linkedCustomerIds(gql, found.id), fetchOrders), { now: now() }).balance
          : 0;
        useCoins = assertRedeem({ coins, subtotal, balance });
      }
      const total = subtotal - useCoins + Math.max(0, Number(shipping) || 0);
      const inr = (amount) => ({ shopMoney: { amount: String(Number(amount).toFixed(2)), currencyCode: 'INR' } });
      const order = {
        currency: 'INR',
        sourceName: 'whatsapp',
        tags: ['whatsapp-order', `${STATUS_PREFIX}new`, ...(useCoins ? [`${COINS_TAG}${useCoins}`] : [])],
        discountCode: useCoins ? { itemFixedDiscountCode: { code: `COINS-${useCoins}`, amountSet: inr(useCoins) } } : undefined,
        note: String(note || '').slice(0, 1000) || undefined,
        phone,
        financialStatus: paid ? 'PAID' : 'PENDING',
        customer: await orderCustomer(gql, { firstName, lastName, phone, email: customer.email ? String(customer.email).trim() : '', tags: ['whatsapp'] }),
        shippingAddress: {
          firstName,
          lastName,
          phone,
          address1: String(customer.address || '').trim() || undefined,
          city: String(customer.city || '').trim() || undefined,
          zip: String(customer.pincode || '').trim() || undefined,
          countryCode: 'IN',
        },
        lineItems: lines.map((it) =>
          it.variantId
            ? { variantId: it.variantId, quantity: Number(it.quantity), priceSet: inr(it.price) }
            : { title: String(it.title || 'Custom item'), quantity: Number(it.quantity), priceSet: inr(it.price), requiresShipping: true }
        ),
        shippingLines: Number(shipping) > 0 ? [{ title: 'Delivery', priceSet: inr(shipping) }] : undefined,
        transactions: paid ? [{ kind: 'SALE', status: 'SUCCESS', gateway: 'manual', amountSet: inr(total) }] : undefined,
      };
      const data = await gql(
        `mutation AdminOrderCreate($order: OrderCreateOrderInput!, $options: OrderCreateOptionsInput) {
          orderCreate(order: $order, options: $options) { order { ${ORDER_FIELDS} } userErrors { field message } }
        }`,
        { order, options: { inventoryBehaviour: 'DECREMENT_IGNORING_POLICY', sendReceipt: false, sendFulfillmentReceipt: false } }
      );
      const payload = assertNoUserErrors(data.orderCreate, 'Could not create the order');
      return { order: normalizeOrder(payload.order) };
    },

    async ordersSetStatus({ id, status } = {}) {
      need(id, 'Order id missing.');
      need([...ORDER_STATUSES, 'cancelled'].includes(status), 'Unknown status.');
      if (status === 'cancelled') {
        const data = await gql(
          `mutation AdminOrderCancel($orderId: ID!) {
            orderCancel(orderId: $orderId, reason: CUSTOMER, restock: true, notifyCustomer: false, staffNote: "Cancelled from store admin") {
              job { id } orderCancelUserErrors { field message }
            }
          }`,
          { orderId: id }
        );
        assertNoUserErrors(data.orderCancel, 'Could not cancel the order');
        return { ok: true, status };
      }
      const remove = ORDER_STATUSES.filter((s) => s !== status).map((s) => `${STATUS_PREFIX}${s}`);
      const data = await gql(
        `mutation AdminOrderStatus($id: ID!, $add: [String!]!, $remove: [String!]!) {
          tagsRemove(id: $id, tags: $remove) { userErrors { field message } }
          tagsAdd(id: $id, tags: $add) { userErrors { field message } }
        }`,
        { id, add: [`${STATUS_PREFIX}${status}`], remove }
      );
      assertNoUserErrors(data.tagsRemove, 'Could not update the order');
      assertNoUserErrors(data.tagsAdd, 'Could not update the order');
      return { ok: true, status };
    },

    async ordersMarkPaid({ id } = {}) {
      need(id, 'Order id missing.');
      const data = await gql(
        `mutation AdminOrderPaid($input: OrderMarkAsPaidInput!) {
          orderMarkAsPaid(input: $input) { order { id displayFinancialStatus } userErrors { field message } }
        }`,
        { input: { id } }
      );
      assertNoUserErrors(data.orderMarkAsPaid, 'Could not mark as paid');
      return { ok: true };
    },

    async customersList({ search = '' } = {}) {
      const data = await gql(
        `query AdminCustomers($query: String) {
          customers(first: 150, query: $query, sortKey: UPDATED_AT, reverse: true) { nodes {
            id displayName numberOfOrders createdAt note tags
            amountSpent { amount }
            defaultPhoneNumber { phoneNumber }
            defaultEmailAddress { emailAddress }
            defaultAddress { city }
            lastOrder { name createdAt }
          } }
        }`,
        { query: String(search).trim() || null }
      );
      return {
        customers: data.customers.nodes.map((c) => ({
          id: c.id,
          name: c.displayName,
          phone: c.defaultPhoneNumber?.phoneNumber || '',
          email: c.defaultEmailAddress?.emailAddress || '',
          city: c.defaultAddress?.city || '',
          orders: Number(c.numberOfOrders || 0),
          spent: Number(c.amountSpent?.amount || 0),
          lastOrder: c.lastOrder ? { name: c.lastOrder.name, date: c.lastOrder.createdAt } : null,
          since: c.createdAt,
          tags: c.tags,
        })),
      };
    },

    async productsList() {
      return { products: await fetchProducts(gql), lowStockLimit: LOW_STOCK };
    },

    async productsSave({ productId, status, variants = [], customise } = {}) {
      need(productId, 'Product id missing.');
      if (customise) {
        need(Array.isArray(customise.tags), 'Product tags missing.');
        const data = await gql(
          `mutation AdminProductTags($product: ProductUpdateInput!) {
            productUpdate(product: $product) { product { id tags } userErrors { field message } }
          }`,
          { product: { id: productId, tags: customiserTags(customise.tags.map(String), Boolean(customise.on)) } }
        );
        assertNoUserErrors(data.productUpdate, 'Could not turn the collage builder on or off');
        return { ok: true, tags: data.productUpdate.product?.tags || [] };
      }
      if (status) {
        need(['ACTIVE', 'DRAFT'].includes(status), 'Unknown product status.');
        const data = await gql(
          `mutation AdminProductStatus($product: ProductUpdateInput!) {
            productUpdate(product: $product) { product { id status } userErrors { field message } }
          }`,
          { product: { id: productId, status } }
        );
        assertNoUserErrors(data.productUpdate, 'Could not change the product status');
      }
      const updates = variants
        .filter((v) => v && v.id)
        .map((v) => {
          const out = { id: v.id };
          if (v.price != null && v.price !== '') {
            need(Number(v.price) >= 0, 'Price must be 0 or more.');
            out.price = String(Number(v.price));
          }
          if (v.cost != null && v.cost !== '') out.inventoryItem = { cost: String(Number(v.cost)) };
          return out;
        })
        .filter((v) => Object.keys(v).length > 1);
      if (updates.length) {
        const data = await gql(
          `mutation AdminVariantsUpdate($productId: ID!, $variants: [ProductVariantsBulkInput!]!) {
            productVariantsBulkUpdate(productId: $productId, variants: $variants) { productVariants { id price } userErrors { field message } }
          }`,
          { productId, variants: updates }
        );
        assertNoUserErrors(data.productVariantsBulkUpdate, 'Could not save the price');
      }
      return { ok: true };
    },

    async stockSet({ inventoryItemId, quantity, current = null, tracked = true } = {}) {
      need(inventoryItemId, 'Inventory item missing.');
      const qty = Math.round(Number(quantity));
      need(Number.isFinite(qty) && qty >= 0 && qty < 100000, 'Stock must be a number from 0 to 99999.');
      const locationId = await primaryLocationId(gql);
      if (!tracked) {
        const data = await gql(
          `mutation AdminTrackItem($id: ID!, $input: InventoryItemInput!) {
            inventoryItemUpdate(id: $id, input: $input) { inventoryItem { id tracked } userErrors { field message } }
          }`,
          { id: inventoryItemId, input: { tracked: true } }
        );
        assertNoUserErrors(data.inventoryItemUpdate, 'Could not turn on stock tracking');
      }
      const setQty = (changeFromQuantity) =>
        gql(
          `mutation AdminSetStock($input: InventorySetQuantitiesInput!, $key: String!) {
            inventorySetQuantities(input: $input) @idempotent(key: $key) { userErrors { field message code } }
          }`,
          {
            key: crypto.randomUUID(),
            input: {
              name: 'available',
              reason: 'correction',
              quantities: [{ inventoryItemId, locationId, quantity: qty, changeFromQuantity }],
            },
          }
        );
      let data = await setQty(tracked && current != null ? Number(current) : null);
      const errors = data.inventorySetQuantities.userErrors || [];
      if (errors.some((e) => /not stocked|isn't stocked|not active|location/i.test(e.message))) {
        const act = await gql(
          `mutation AdminActivateStock($inventoryItemId: ID!, $locationId: ID!, $available: Int, $key: String!) {
            inventoryActivate(inventoryItemId: $inventoryItemId, locationId: $locationId, available: $available) @idempotent(key: $key) {
              userErrors { field message }
            }
          }`,
          { inventoryItemId, locationId, available: qty, key: crypto.randomUUID() }
        );
        assertNoUserErrors(act.inventoryActivate, 'Could not set the stock');
        return { ok: true, quantity: qty };
      }
      if (errors.some((e) => /compare|changeFrom|changed/i.test(e.message))) {
        throw new ShopifyError('Stock was changed somewhere else (maybe a new order). Reload and try again.', { status: 409, code: 'conflict' });
      }
      assertNoUserErrors(data.inventorySetQuantities, 'Could not set the stock');
      return { ok: true, quantity: qty };
    },

    async expensesList() {
      await ensureExpenseDefinition(gql);
      return { expenses: await fetchExpenses(gql), categories: EXPENSE_CATEGORIES };
    },

    async expensesAdd({ date, category, amount, note = '' } = {}) {
      need(/^\d{4}-\d{2}-\d{2}$/.test(String(date || '')), 'Pick a date.');
      need(EXPENSE_CATEGORIES.includes(category), 'Pick a category.');
      const value = Number(amount);
      need(Number.isFinite(value) && value > 0 && value < 10_000_000, 'Enter an amount more than 0.');
      await ensureExpenseDefinition(gql);
      const fields = [
        { key: 'date', value: date },
        { key: 'category', value: category },
        { key: 'amount', value: value.toFixed(2) },
      ];
      if (String(note).trim()) fields.push({ key: 'note', value: String(note).trim().slice(0, 500) });
      const data = await gql(
        `mutation AdminExpenseAdd($metaobject: MetaobjectCreateInput!) {
          metaobjectCreate(metaobject: $metaobject) { metaobject { id updatedAt fields { key value } } userErrors { field message } }
        }`,
        { metaobject: { type: EXPENSE_TYPE, fields } }
      );
      const payload = assertNoUserErrors(data.metaobjectCreate, 'Could not save the expense');
      return { expense: normalizeExpense(payload.metaobject) };
    },

    async expensesDelete({ id } = {}) {
      need(id, 'Expense id missing.');
      const data = await gql(
        `mutation AdminExpenseDelete($id: ID!) { metaobjectDelete(id: $id) { deletedId userErrors { field message } } }`,
        { id }
      );
      assertNoUserErrors(data.metaobjectDelete, 'Could not delete the expense');
      return { ok: true };
    },
  };
  return actions;
}
