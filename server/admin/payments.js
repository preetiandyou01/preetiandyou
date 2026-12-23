// Online payment for the bag (Razorpay Standard Checkout), then the Shopify order.
//
// 1. order:  the shopper's cart id -> we read the cart from Shopify ourselves (never trust a total
//            sent by the browser), add delivery, and make a Razorpay order for that amount.
// 2. verify: Razorpay's three values + the address -> check the signature, check the order and
//            payment with Razorpay, then create the Shopify order marked PAID. Works once per
//            payment: a second call returns the same order.
import { orderCustomer } from './orderCustomer.js';
import { adminGraphql, assertNoUserErrors, ShopifyError, storeDomain } from './shopify.js';
import { createRazorpay } from './razorpay.js';
import { validateAddress, tidyAddress, toCartAddress, cleanMobile } from '../../src/lib/checkoutAddress.js';
import { deliveryFee } from '../../src/lib/delivery.js';

const MIN_PAISE = 100;
const bad = (message, status = 400, code = 'bad_request') => new ShopifyError(message, { status, code });
const paise = (rupees) => Math.round(Number(rupees) * 100);
const inr = (amount) => ({ shopMoney: { amount: Number(amount).toFixed(2), currencyCode: 'INR' } });

const CART_QUERY = `query PayCart($id: ID!) {
  cart(id: $id) {
    id
    discountCodes { code applicable }
    cost { subtotalAmount { amount } totalAmount { amount } }
    lines(first: 100) { nodes {
      quantity
      attributes { key value }
      cost { subtotalAmount { amount } totalAmount { amount } }
      merchandise { ... on ProductVariant { id title product { title } } }
    } }
  }
}`;

export function createPayments({ env = process.env, fetchImpl = fetch } = {}) {
  const gql = (query, variables) => adminGraphql(query, variables, { env, fetchImpl });
  const rzp = createRazorpay({ env, fetchImpl });

  async function readCart(cartId) {
    if (!/^gid:\/\/shopify\/Cart\/[\w-]+(\?key=[\w-]+)?$/.test(String(cartId || ''))) throw bad('Your bag could not be found. Please add the gifts again.');
    // The shop's storefront domain (in local dev the admin side may be a mock).
    const domain = env.VITE_SHOPIFY_STORE_DOMAIN || storeDomain(env);
    const token = env.SHOPIFY_STOREFRONT_TOKEN || env.VITE_SHOPIFY_STOREFRONT_TOKEN;
    const version = env.SHOPIFY_STOREFRONT_API_VERSION || env.VITE_SHOPIFY_API_VERSION || '2025-10';
    if (!domain || !token) throw bad('Online payment is not set up yet. Please message us on WhatsApp.', 503, 'setup_required');
    const res = await fetchImpl(`https://${domain}/api/${version}/graphql.json`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Shopify-Storefront-Access-Token': token },
      body: JSON.stringify({ query: CART_QUERY, variables: { id: cartId } }),
    });
    const cart = (await res.json().catch(() => null))?.data?.cart;
    if (!cart || !cart.lines?.nodes?.length) throw bad('Your bag is empty. Please add the gifts again.');
    return cart;
  }

  /** What the bag costs now: Shopify's total after discounts, plus our delivery rule. */
  function quote(cart) {
    const lines = cart.lines.nodes.filter((l) => l.merchandise?.id && l.quantity > 0).map((l) => ({
      variantId: l.merchandise.id,
      title: l.merchandise.product?.title || 'Gift',
      quantity: l.quantity,
      unit: Number(l.cost.subtotalAmount.amount) / l.quantity,
      attributes: l.attributes || [],
    }));
    const subtotal = Number(cart.cost.subtotalAmount.amount);
    const items = Number(cart.cost.totalAmount.amount);
    const shipping = deliveryFee(items);
    const codes = (cart.discountCodes || []).filter((d) => d.applicable).map((d) => d.code);
    return { lines, subtotal, discount: Math.max(0, Math.round((subtotal - items) * 100) / 100), shipping, total: items + shipping, codes };
  }

  /** Step 1: a Razorpay order for what the bag costs. */
  async function order({ cartId, address } = {}) {
    // Check the address before any money is taken.
    const errors = validateAddress(address || {});
    if (Object.keys(errors).length) throw bad(Object.values(errors)[0]);
    const q = quote(await readCart(cartId));
    const amount = paise(q.total);
    if (amount < MIN_PAISE) throw bad('The order total must be at least ₹1.');
    const made = await rzp.createOrder({
      amount,
      receipt: `bag-${Date.now().toString(36)}`,
      notes: { cart: String(cartId).slice(0, 250), items: String(q.lines.length) },
    });
    return { keyId: rzp.keyId, orderId: made.id, amount: made.amount, currency: made.currency, total: q.total };
  }

  async function findOrder(paymentId) {
    const found = await gql(
      `query PayOrderFind($query: String) { orders(first: 1, query: $query) { nodes { id name } } }`,
      { query: `tag:'rzp-${paymentId}'` }
    );
    return found.orders?.nodes?.[0] || null;
  }

  /** Step 2: check the payment, then make the paid Shopify order. */
  async function verify(body = {}) {
    const orderId = String(body.razorpay_order_id || '');
    const paymentId = String(body.razorpay_payment_id || '');
    const signature = String(body.razorpay_signature || '');
    if (!orderId || !paymentId || !signature) throw bad('Payment details are missing.');
    if (!rzp.signatureMatches(orderId, paymentId, signature)) throw bad('We could not confirm this payment. If money was taken, message us on WhatsApp.', 400, 'bad_signature');

    const done = await findOrder(paymentId);
    if (done) return { ok: true, orderName: done.name, orderId: done.id };

    const errors = validateAddress(body.address || {});
    if (Object.keys(errors).length) throw bad(Object.values(errors)[0]);

    const [rzOrder, payment] = await Promise.all([rzp.fetchOrder(orderId), rzp.fetchPayment(paymentId)]);
    if (payment.order_id !== orderId || payment.amount !== rzOrder.amount) throw bad('This payment does not match the order.', 400, 'mismatch');
    if (rzOrder.notes?.cart !== String(body.cartId || '').slice(0, 250)) throw bad('This payment is for a different bag.', 400, 'mismatch');
    if (payment.status === 'authorized') await rzp.capture(paymentId, payment.amount);
    else if (payment.status !== 'captured') throw bad('The payment did not go through. No order was placed.', 400, 'not_paid');

    const paid = payment.amount / 100;
    const testMode = String(env.RAZORPAY_KEY_ID).startsWith('rzp_test_');
    const q = quote(await readCart(body.cartId));
    const a = tidyAddress(body.address);
    const ship = toCartAddress(a);
    const email = String(body.email || payment.email || '').trim().slice(0, 120);
    const note = [
      `💳 Paid online with Razorpay: ₹${paid.toFixed(2)} (payment ${paymentId}, order ${orderId})`,
      Math.abs(paise(q.total) - payment.amount) > 0 ? `⚠️ The bag now totals ₹${q.total.toFixed(2)}; check before packing.` : '',
      payment.method ? `Method: ${payment.method}` : '',
    ].filter(Boolean).join('\n');

    const data = await gql(
      `mutation PayOrderCreate($order: OrderCreateOrderInput!, $options: OrderCreateOptionsInput) {
        orderCreate(order: $order, options: $options) { order { id name } userErrors { field message } }
      }`,
      {
        order: {
          currency: 'INR',
          sourceName: 'web-razorpay',
          tags: ['razorpay', 'paid-online', 'status:new', `rzp-${paymentId}`],
          note,
          phone: ship.phone,
          ...(email ? { email } : {}),
          // A successful SALE transaction makes Shopify mark the order paid. Test-mode keys make test orders.
          ...(testMode ? { test: true } : {}),
          transactions: [{ kind: 'SALE', status: 'SUCCESS', gateway: 'Razorpay', authorizationCode: paymentId, amountSet: inr(paid), ...(testMode ? { test: true } : {}) }],
          customer: await orderCustomer(gql, { firstName: ship.firstName, lastName: ship.lastName, phone: ship.phone, email, tags: ['online-payment'] }),
          shippingAddress: ship,
          billingAddress: ship,
          customAttributes: [{ key: 'Razorpay payment', value: paymentId }],
          ...(q.shipping > 0 ? { shippingLines: [{ title: 'Standard Delivery', priceSet: inr(q.shipping) }] } : {}),
          ...(q.discount > 0 ? { discountCode: { itemFixedDiscountCode: { code: q.codes[0] || 'Discount', amountSet: inr(q.discount) } } } : {}),
          lineItems: q.lines.map((l) => ({
            variantId: l.variantId,
            quantity: l.quantity,
            priceSet: inr(l.unit),
            properties: l.attributes.map((x) => ({ name: x.key, value: x.value })),
          })),
        },
        options: { inventoryBehaviour: 'DECREMENT_IGNORING_POLICY', sendReceipt: Boolean(email), sendFulfillmentReceipt: Boolean(email) },
      }
    );
    const made = assertNoUserErrors(data.orderCreate, 'Your payment went through, but the order could not be saved. Please message us on WhatsApp').order;
    return { ok: true, orderName: made.name, orderId: made.id, paid, phone: cleanMobile(a.mobile) };
  }

  return { order, verify, quote };
}
