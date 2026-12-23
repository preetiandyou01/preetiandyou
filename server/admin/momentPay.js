// Paying online for a digital gift (Razorpay Standard Checkout).
//
// order: the gift's code and private key -> a Razorpay order for the fixed price. The gift remembers it.
// paid:  after the payment -> check it with Razorpay itself, then switch the gift on.
//        Works with the three values Razorpay's window returns, and also without them: if the phone
//        lost the page after a UPI payment, opening the preview again finds the payment and finishes.
import { MOMENT_PRICE } from '../../src/data/moments.js';
import { createRazorpay, isRazorpayConfigured } from './razorpay.js';
import { ShopifyError } from './shopify.js';

const bad = (message, status = 400, code = 'bad_request') => new ShopifyError(message, { status, code });

/** 'on', or 'off' when there are no keys. Test keys never switch a gift on for free on the real website. */
export function giftPayState(env = process.env) {
  if (!isRazorpayConfigured(env)) return 'off';
  return String(env.RAZORPAY_KEY_ID).startsWith('rzp_test_') && (env.VERCEL || env.VERCEL_ENV || env.NODE_ENV === 'production') ? 'off' : 'on';
}

export function createMomentPay({ store, env = process.env, fetchImpl = fetch }) {
  const rzp = createRazorpay({ env, fetchImpl });
  const test = String(env.RAZORPAY_KEY_ID).startsWith('rzp_test_');
  const ready = () => {
    if (giftPayState(env) !== 'on') throw bad('Online payment opens soon. Your gift is saved, so please come back to this page.', 409, 'pay_off');
  };

  /** Checks one Razorpay payment for this gift, and takes the money if it is only authorised. */
  async function settle(m, payment, order) {
    if (payment.order_id !== order.id || payment.amount !== order.amount || payment.currency !== 'INR' || order.notes?.gift !== m.code) {
      throw bad('This payment is for a different gift.', 400, 'mismatch');
    }
    if (payment.status === 'authorized') await rzp.capture(payment.id, payment.amount);
    else if (payment.status !== 'captured') throw bad('The payment did not go through. Please try again.', 400, 'not_paid');
    await store.activatePaid({ code: m.code, paymentId: payment.id, amount: payment.amount / 100, test });
    return { ok: true, paid: true };
  }

  return {
    async order({ code, key } = {}) {
      ready();
      const m = await store.owned({ code, key });
      if (m.status !== 'preview') throw bad(m.status === 'live' ? 'This gift is already paid for.' : 'This gift was switched off. Please contact us.', 409, m.status);
      const made = await rzp.createOrder({ amount: MOMENT_PRICE * 100, receipt: `gift-${m.code}-${Date.now().toString(36)}`, notes: { gift: m.code } });
      await store.rememberOrder({ code: m.code, orderId: made.id });
      return { keyId: rzp.keyId, orderId: made.id, amount: made.amount, phone: m.sender?.phone || '' };
    },

    async paid({ code, key, razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = {}) {
      ready();
      const m = await store.owned({ code, key });
      if (paymentId || signature) {
        if (!rzp.signatureMatches(orderId, paymentId, signature)) throw bad('We could not confirm this payment. If money was taken, please contact us.', 400, 'bad_signature');
        if (m.payments?.includes(paymentId)) return { ok: true, paid: true };
        const [order, payment] = await Promise.all([rzp.fetchOrder(orderId), rzp.fetchPayment(paymentId)]);
        return settle(m, payment, order);
      }
      if (m.status !== 'preview') return { ok: true, paid: m.status === 'live' };
      for (const id of [...(m.payOrders || [])].reverse()) {
        const payment = ((await rzp.orderPayments(id)).items || [])
          .find((p) => ['captured', 'authorized'].includes(p.status) && !m.payments?.includes(p.id));
        if (payment) return settle(m, payment, await rzp.fetchOrder(id));
      }
      return { ok: true, paid: false };
    },
  };
}
