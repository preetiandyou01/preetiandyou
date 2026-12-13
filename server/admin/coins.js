// Preeti & You coins (loyalty). Server only.
// Rules:
//   - 25 coins for every paid, non-cancelled order.
//   - After an order: 20 coins every month for the next 3 months. A new order restarts the 3 months.
//   - 1 coin = ₹1. Coins expire 6 months after they are given.
//   - Coins are used by the admin when creating a WhatsApp order: at most 20% of the items total.
// Nothing is stored separately: the balance is worked out from the customer's orders. Coins used
// on an order are saved on that order (tag coins-used:<n> + a discount), so cancelling an order
// automatically gives back the coins it used and removes the coins it earned.
import { ShopifyError } from './shopify.js';

export const COINS = {
  perOrder: 25,
  monthly: 20,
  months: 3,
  expiryMonths: 6,
  maxRedeemPercent: 20,
  start: '2026-12-13T00:00:00.000Z', // orders before the program started earn nothing
};
export const COINS_TAG = 'coins-used:';

export function addMonths(date, n) {
  const d = new Date(date);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + n);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d;
}

export function coinsUsed(order) {
  const tag = (order.tags || []).find((t) => t.startsWith(COINS_TAG));
  const n = tag ? Number(tag.slice(COINS_TAG.length)) : 0;
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

/** Most coins usable on an order with this items subtotal. */
export function maxRedeemable(subtotal, balance, rules = COINS) {
  return Math.max(0, Math.min(Math.floor(balance), Math.floor((Number(subtotal) || 0) * rules.maxRedeemPercent / 100)));
}

/**
 * Work out a customer's coins from their orders (normalized orders from actions.js).
 * Returns { balance, expiringSoon, nextMonthly, history }.
 */
export function coinLedger(orders, { now = new Date(), rules = COINS } = {}) {
  const nowMs = new Date(now).getTime();
  const startMs = new Date(rules.start).getTime();
  const live = orders.filter((o) => o.status !== 'cancelled');
  const earning = live
    .filter((o) => o.paid && new Date(o.createdAt).getTime() >= startMs)
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

  const events = [];
  earning.forEach((o, i) => {
    const at = new Date(o.createdAt);
    events.push({ type: 'order', amount: rules.perOrder, at, order: o.name });
    const nextOrder = earning[i + 1] ? new Date(earning[i + 1].createdAt) : null;
    for (let k = 1; k <= rules.months; k += 1) {
      const t = addMonths(at, k);
      if (nextOrder && t >= nextOrder) break; // the next order restarts the monthly coins
      if (t.getTime() > nowMs) break;
      events.push({ type: 'monthly', amount: rules.monthly, at: t, order: o.name });
    }
  });
  for (const o of live) {
    const used = coinsUsed(o);
    if (used) events.push({ type: 'used', amount: -used, at: new Date(o.createdAt), order: o.name });
  }
  // Same moment: use coins before earning the order's own coins.
  events.sort((a, b) => a.at - b.at || (a.type === 'used' ? -1 : 0) - (b.type === 'used' ? -1 : 0));

  const lots = []; // { left, expiresAt }
  let debt = 0;
  const history = [];
  const expireUntil = (t) => {
    for (const lot of lots) {
      if (lot.left > 0 && lot.expiresAt <= t) {
        history.push({ type: 'expired', amount: -lot.left, at: lot.expiresAt.toISOString(), order: lot.order });
        lot.left = 0;
      }
    }
  };
  for (const e of events) {
    expireUntil(e.at);
    if (e.amount > 0) {
      let left = e.amount;
      const pay = Math.min(debt, left);
      debt -= pay;
      left -= pay;
      lots.push({ left, expiresAt: addMonths(e.at, rules.expiryMonths), order: e.order });
      history.push({ type: e.type, amount: e.amount, at: e.at.toISOString(), order: e.order, expiresAt: addMonths(e.at, rules.expiryMonths).toISOString() });
    } else {
      let need = -e.amount;
      for (const lot of lots) {
        const take = Math.min(lot.left, need);
        lot.left -= take;
        need -= take;
        if (!need) break;
      }
      debt += need;
      history.push({ type: 'used', amount: e.amount, at: e.at.toISOString(), order: e.order });
    }
  }
  expireUntil(new Date(nowMs));

  const balance = Math.max(0, lots.reduce((a, l) => a + l.left, 0) - debt);
  const soon = nowMs + 30 * 86400_000;
  const expiringSoon = lots.filter((l) => l.left > 0 && l.expiresAt.getTime() <= soon).reduce((a, l) => a + l.left, 0);

  // Next monthly coins, if the last order's 3 months are still running.
  let nextMonthly = null;
  const last = earning[earning.length - 1];
  if (last) {
    for (let k = 1; k <= rules.months; k += 1) {
      const t = addMonths(last.createdAt, k);
      if (t.getTime() > nowMs) {
        nextMonthly = t.toISOString();
        break;
      }
    }
  }
  history.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
  return { balance, expiringSoon: Math.min(expiringSoon, balance), nextMonthly, history, rules };
}

const numericId = (gid) => String(gid || '').split('/').pop();

/** Shopify customers that are the same person: the account itself plus any with the same phone/email. */
export async function linkedCustomerIds(gql, customerId) {
  const data = await gql(
    `query CoinsCustomerById($id: ID!) { customer(id: $id) { id defaultPhoneNumber { phoneNumber } defaultEmailAddress { emailAddress } } }`,
    { id: customerId }
  );
  const me = data.customer;
  const ids = new Set([customerId]);
  const phone = me?.defaultPhoneNumber?.phoneNumber;
  const email = me?.defaultEmailAddress?.emailAddress;
  const parts = [phone && `phone:${phone}`, email && `email:${email}`].filter(Boolean);
  if (parts.length) {
    const found = await gql(`query CoinsCustomers($query: String) { customers(first: 10, query: $query) { nodes { id } } }`, { query: parts.join(' OR ') });
    for (const n of found.customers.nodes) ids.add(n.id);
  }
  return [...ids];
}

/** Find a customer by mobile number (WhatsApp orders save it as +91XXXXXXXXXX). */
export async function customerByPhone(gql, phone) {
  if (!phone) return null;
  const data = await gql(
    `query CoinsCustomers($query: String) { customers(first: 10, query: $query) { nodes { id displayName } } }`,
    { query: `phone:${phone}` }
  );
  return data.customers.nodes[0] || null;
}

/** All orders of these customers (deduplicated). fetchOrders comes from actions.js. */
export async function ordersOfCustomers(gql, ids, fetchOrders) {
  const seen = new Map();
  for (const id of ids) {
    const list = await fetchOrders(gql, { query: `customer_id:${numericId(id)}`, max: 250 });
    for (const o of list) if (!o.customer?.id || ids.includes(o.customer.id)) seen.set(o.id, o);
  }
  return [...seen.values()];
}

export function assertRedeem({ coins, subtotal, balance }) {
  const n = Math.floor(Number(coins) || 0);
  if (n < 0) throw new ShopifyError('Coins sahi daalo.', { status: 400, code: 'bad_request' });
  const max = maxRedeemable(subtotal, balance);
  if (n > max) {
    throw new ShopifyError(`Is order par max ${max} coins use ho sakte hain (balance ${balance}, bill ka ${COINS.maxRedeemPercent}%).`, { status: 400, code: 'bad_request' });
  }
  return n;
}
