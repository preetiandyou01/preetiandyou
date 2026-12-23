// Browser side of online payment: POST /api/pay?action=order | verify, and Razorpay's
// Standard Checkout modal (https://checkout.razorpay.com/v1/checkout.js).
// Only the public key id reaches the browser (sent by the server); the secret never does.

const SCRIPT = 'https://checkout.razorpay.com/v1/checkout.js';
let loading = null;

/** Loads Razorpay's checkout script once. */
export function loadRazorpay() {
  if (typeof window !== 'undefined' && window.Razorpay) return Promise.resolve(window.Razorpay);
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = SCRIPT;
      s.async = true;
      s.onload = () => (window.Razorpay ? resolve(window.Razorpay) : reject(new Error('Payment page did not load.')));
      s.onerror = () => { loading = null; reject(new Error('Could not open the payment page. Check your internet and try again.')); };
      document.head.appendChild(s);
    });
  }
  return loading;
}

export async function payApi(action, body = {}) {
  const res = await fetch(`/api/pay?action=${action}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.error || 'Something went wrong. Please try again.');
    error.status = res.status;
    error.code = data.code;
    throw error;
  }
  return data;
}

/**
 * Opens the Razorpay modal for an order from payApi('order').
 * Resolves with { razorpay_payment_id, razorpay_order_id, razorpay_signature };
 * rejects with code 'cancelled' when the shopper closes it. A failed try calls onFailed with
 * Razorpay's reason and leaves the modal open, so they can try again with another method.
 */
export async function openRazorpay({ keyId, orderId, amount, prefill = {}, description = 'Your gifts', onFailed }) {
  const Razorpay = await loadRazorpay();
  return new Promise((resolve, reject) => {
    const fail = (code, message) => { const e = new Error(message); e.code = code; reject(e); };
    const rzp = new Razorpay({
      key: keyId,
      order_id: orderId,
      amount,
      currency: 'INR',
      name: 'Preeti & You',
      description,
      image: `${window.location.origin}/images/brand/logo.png`,
      prefill,
      theme: { color: '#d6246a' },
      handler: (response) => resolve(response),
      modal: { ondismiss: () => fail('cancelled', 'Payment cancelled. Your bag is saved; you can pay when you are ready.'), confirm_close: true },
    });
    rzp.on('payment.failed', (r) => onFailed?.(r?.error?.description || 'The payment failed. No money was taken; please try again.'));
    rzp.open();
  });
}
