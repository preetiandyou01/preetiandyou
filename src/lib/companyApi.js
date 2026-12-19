// Browser side of the company portal: POST /api/enquiry?action=... with the
// HttpOnly login cookie (set by the server, never readable here).

export const ACCOUNT_PATH = '/corporate/account';

export async function companyApi(action, body = {}) {
  const res = await fetch(`/api/enquiry${action ? `?action=${action}` : ''}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.error || 'Something went wrong. Please try again.');
    error.status = res.status;
    throw error;
  }
  return data;
}
