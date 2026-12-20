// Browser side of gift links: POST /api/gift?action=create | view | claim.

export const giftUrl = (code) => `${window.location.origin}/gift/${code}`;

export async function giftApi(action, body = {}) {
  const res = await fetch(`/api/gift?action=${action}`, {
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

/** Same checks as the server, so mistakes show before anything is sent. */
export function giftFormErrors(g) {
  const errors = {};
  if (String(g.senderName || '').trim().length < 2) errors.senderName = 'Enter your name.';
  const phone = String(g.senderPhone || '').replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '');
  if (!/^[6-9]\d{9}$/.test(phone)) errors.senderPhone = 'Enter your 10-digit mobile number.';
  if (g.senderEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(g.senderEmail).trim())) errors.senderEmail = 'This email does not look right.';
  if (String(g.recipientName || '').trim().length < 2) errors.recipientName = 'Who is the gift for?';
  return errors;
}
