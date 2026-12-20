// Browser side of digital gifts: POST /api/moment?action=upload | create | update | view | answer.
import { fileToImageDataUrl } from './imageFile';

export const STORE_WHATSAPP = '917303757736';
const MINE_KEY = 'preetiandyou.moments';

export const momentUrl = (code) => `${window.location.origin}/m/${code}`;
export const previewUrl = (code, key) => `${window.location.origin}/m/${code}?k=${key}`;

export async function momentApi(action, body = {}) {
  let res;
  try {
    res = await fetch(`/api/moment?action=${action}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw Object.assign(new Error('Could not reach the server. Check your internet and try again.'), { code: 'offline' });
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.error || 'Something went wrong. Please try again.');
    error.status = res.status;
    error.code = data.code;
    throw error;
  }
  return data;
}

/** Shrink a photo on the phone first (fast on mobile data), then store it in Shopify Files. */
export async function uploadMomentPhoto(file) {
  if (file.type === 'image/svg+xml') throw new Error('Please pick a photo (JPG, PNG or WebP).');
  const dataUrl = await fileToImageDataUrl(file, { maxSize: 1400, quality: 0.82 });
  const { url } = await momentApi('upload', { dataUrl });
  return url;
}

// Gifts this browser made, so the sender can find their preview and edit links again.
export function myMoments() {
  try {
    const list = JSON.parse(localStorage.getItem(MINE_KEY) || '[]');
    return Array.isArray(list) ? list.filter((x) => x && x.code && x.key) : [];
  } catch {
    return [];
  }
}

export function rememberMoment(entry) {
  try {
    const list = [entry, ...myMoments().filter((x) => x.code !== entry.code)].slice(0, 20);
    localStorage.setItem(MINE_KEY, JSON.stringify(list));
  } catch { /* private mode */ }
}

export function payOnWhatsApp({ code, name, toName }) {
  const text = `Hi Preeti & You! I made a ${name} digital gift for ${toName}. Gift code: ${code}. I want to pay ₹199 to send it. Please share the UPI details.`;
  return `https://wa.me/${STORE_WHATSAPP}?text=${encodeURIComponent(text)}`;
}

export function shareOnWhatsApp({ code, toName, fromName }) {
  const text = `${toName}, I made something for you 💝 Open it here: ${momentUrl(code)}\n— ${fromName}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
