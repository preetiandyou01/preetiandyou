// Browser side of the artist API (/api/artist). The session lives in an HttpOnly cookie that
// the server sets after checking the shopper's normal customer login.
import { read, KEYS } from './storage';
import { AdminApiError } from './adminApi';

async function post(action, body) {
  let response;
  try {
    response = await fetch(`/api/artist?action=${encodeURIComponent(action)}`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-Artist-Request': '1' },
      body: JSON.stringify(body || {}),
    });
  } catch {
    throw new AdminApiError('Internet connection check karo aur dobara try karo.', { code: 'offline' });
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    throw new AdminApiError(data?.error || `Request failed (${response.status}).`, { status: response.status, code: data?.code });
  }
  return data;
}

/** Connect the stored customer login to an artist session (once), then retry on expiry. */
export async function connectArtist() {
  const token = read(KEYS.token, null);
  if (!token) throw new AdminApiError('Please login first.', { status: 401, code: 'signed_out' });
  return post('connect', { token });
}

/** Approved artists for the public /artists page (no login needed). */
export async function publicArtists() {
  return (await post('public.artists')).artists || [];
}

export async function artistApi(action, body) {
  try {
    return await post(action, body);
  } catch (error) {
    if (error.code !== 'signed_out') throw error;
    await connectArtist();
    return post(action, body);
  }
}

export const logoutArtist = () => post('logout').catch(() => {});
