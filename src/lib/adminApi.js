// Browser side of the admin API (/api/admin). The session lives in an HttpOnly cookie.

export class AdminApiError extends Error {
  constructor(message, { status, code } = {}) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function adminApi(action, body = {}) {
  let response;
  try {
    response = await fetch(`/api/admin?action=${encodeURIComponent(action)}`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Request': '1' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new AdminApiError('No internet connection. Check your network and try again.', { code: 'offline' });
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    if (response.status === 404 && !data) {
      throw new AdminApiError('The admin server is not running here. It works on the live site (Vercel) or with npm run dev.', {
        status: 404,
        code: 'no_server',
      });
    }
    throw new AdminApiError(data?.error || `Request failed (${response.status}).`, { status: response.status, code: data?.code });
  }
  return data;
}

export const inr = (n) => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;

export function shortDate(value) {
  if (!value) return '';
  return new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function dateTime(value) {
  if (!value) return '';
  return new Date(value).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

/** wa.me link for an Indian mobile number, with an optional pre-filled message. */
export function whatsappLink(phone, text = '') {
  let digits = String(phone || '').replace(/\D/g, '');
  if (digits.length === 10) digits = `91${digits}`;
  if (!digits) return '';
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}

export const STATUS_LABELS = {
  new: 'New',
  packed: 'Packed',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

export function statusMessage(order, status) {
  const first = String(order.customer?.name || '').split(' ')[0] || 'there';
  const lines = {
    new: `Hi ${first}! Thank you for your order ${order.name} with Preeti & You 💖 We have received it and will start preparing it soon.`,
    packed: `Hi ${first}! Your order ${order.name} from Preeti & You is packed 🎁 and will be shipped soon.`,
    shipped: `Hi ${first}! Your order ${order.name} from Preeti & You has been shipped 🚚 It will reach you soon.`,
    delivered: `Hi ${first}! Your order ${order.name} has been delivered 💝 We hope you love it! Please share a photo or review with us.`,
    cancelled: `Hi ${first}, your order ${order.name} with Preeti & You has been cancelled. Message us if you have any questions.`,
  };
  const pay = !order.paid && status !== 'cancelled' ? ` Amount to pay: ${inr(order.total)}.` : '';
  return lines[status] + pay;
}
