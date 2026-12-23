// Razorpay REST API (Standard Checkout). Server-only: RAZORPAY_KEY_SECRET never reaches the browser.
// Docs: https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/
import crypto from 'node:crypto';
import { ShopifyError } from './shopify.js';

const API = 'https://api.razorpay.com/v1';

export const isRazorpayConfigured = (env = process.env) => Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET);

/** HMAC-SHA256(order_id + "|" + payment_id, secret), compared in constant time. */
export function signatureMatches({ orderId, paymentId, signature, secret }) {
  if (!orderId || !paymentId || !signature || !secret) return false;
  const expected = crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(String(signature), 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function createRazorpay({ env = process.env, fetchImpl = fetch } = {}) {
  const auth = `Basic ${Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString('base64')}`;

  async function call(method, path, body) {
    let res;
    try {
      res = await fetchImpl(`${API}${path}`, {
        method,
        headers: { Authorization: auth, 'Content-Type': 'application/json' },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
    } catch {
      throw new ShopifyError('The payment service is not reachable. Please try again.', { status: 502, code: 'razorpay_down' });
    }
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) throw new ShopifyError('Online payment is not set up correctly. Please message us on WhatsApp.', { status: 401, code: 'razorpay_auth' });
    if (!res.ok) {
      throw new ShopifyError(data?.error?.description || 'The payment service had a problem. Please try again.', { status: 500, code: 'razorpay_error' });
    }
    return data;
  }

  return {
    keyId: env.RAZORPAY_KEY_ID,
    /** amount in paise (at least 100). */
    createOrder: ({ amount, receipt, notes }) => call('POST', '/orders', { amount, currency: 'INR', receipt, notes }),
    fetchOrder: (id) => call('GET', `/orders/${encodeURIComponent(id)}`),
    orderPayments: (id) => call('GET', `/orders/${encodeURIComponent(id)}/payments`),
    fetchPayment: (id) => call('GET', `/payments/${encodeURIComponent(id)}`),
    capture: (id, amount) => call('POST', `/payments/${encodeURIComponent(id)}/capture`, { amount, currency: 'INR' }),
    signatureMatches: (orderId, paymentId, signature) => signatureMatches({ orderId, paymentId, signature, secret: env.RAZORPAY_KEY_SECRET }),
  };
}
