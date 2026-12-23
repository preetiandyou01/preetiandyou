// Browser side of digital gifts: POST /api/moment?action=upload | voice | videoTarget | videoDone | create | update | view | answer.
import { fileToImageDataUrl } from './imageFile';

export const STORE_WHATSAPP = '917303757736';
const MINE_KEY = 'preetiandyou.moments';

export const momentUrl = (code) => `${window.location.origin}/m/${code}`;
/** A wedding guest's own link. */
export const guestUrl = (code, id) => `${momentUrl(code)}?g=${id}`;
/** The couple's guest list (private). */
export const deskPath = (code, key) => `/m/${code}/guests?k=${key}`;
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

/** Turn a recording into a small 16 kHz mono WAV (plays on every phone, iPhone included). */
export async function toWav(blob) {
  const AC = window.AudioContext || window.webkitAudioContext;
  const ac = new AC();
  try {
    const decoded = await ac.decodeAudioData(await blob.arrayBuffer());
    const rate = 16000;
    const length = Math.min(Math.ceil(decoded.duration * rate), rate * 60);
    const off = new OfflineAudioContext(1, length, rate);
    const src = off.createBufferSource();
    src.buffer = decoded;
    src.connect(off.destination);
    src.start();
    const pcm = (await off.startRendering()).getChannelData(0);
    const buf = new ArrayBuffer(44 + pcm.length * 2);
    const v = new DataView(buf);
    const str = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
    str(0, 'RIFF'); v.setUint32(4, 36 + pcm.length * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true);
    v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, pcm.length * 2, true);
    // Normalise quiet recordings a little.
    let peak = 0;
    for (const x of pcm) peak = Math.max(peak, Math.abs(x));
    const gain = peak > 0 && peak < 0.5 ? 0.9 / peak : 1;
    for (let i = 0; i < pcm.length; i += 1) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, pcm[i] * gain)) * 0x7fff, true);
    return { blob: new Blob([buf], { type: 'audio/wav' }), seconds: length / rate };
  } finally {
    ac.close();
  }
}

const blobToDataUrl = (blob) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(r.result);
  r.onerror = () => reject(new Error('Could not read the recording.'));
  r.readAsDataURL(blob);
});

export async function uploadMomentVoice(blob) {
  const { url } = await momentApi('voice', { dataUrl: await blobToDataUrl(blob) });
  return url;
}

/** Videos go straight from the phone to Shopify's storage (too big to pass through our server). */
export async function uploadMomentVideo(file, onProgress = () => {}) {
  const mimeType = file.type || (/\.mov$/i.test(file.name) ? 'video/quicktime' : 'video/mp4');
  const target = await momentApi('videoTarget', { size: file.size, mimeType });
  const form = new FormData();
  for (const p of target.parameters) form.append(p.name, p.value);
  form.append('file', file);
  await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', target.url);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error('The video upload failed. Please try again.')));
    xhr.onerror = () => reject(new Error('The video could not be uploaded from this browser. Send it to us on WhatsApp and we will add it.'));
    xhr.send(form);
  });
  return momentApi('videoDone', { resourceUrl: target.resourceUrl });
}

/** A song for the background music. Small songs go through our server; bigger ones straight to Shopify. */
export async function uploadMomentSong(file, onProgress = () => {}) {
  const type = (file.type || '').toLowerCase() || ({ mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', ogg: 'audio/ogg', aac: 'audio/aac' }[file.name.split('.').pop().toLowerCase()] || '');
  if (!type.startsWith('audio/')) throw new Error('Please pick a song file (MP3, M4A, WAV or OGG).');
  if (file.size <= 2_900_000) {
    onProgress(0.3);
    const blob = file.type ? file : new Blob([file], { type });
    const { url } = await momentApi('song', { dataUrl: await blobToDataUrl(blob) });
    onProgress(1);
    return url;
  }
  const target = await momentApi('songTarget', { size: file.size, mimeType: type });
  const form = new FormData();
  for (const p of target.parameters) form.append(p.name, p.value);
  form.append('file', file);
  await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', target.url);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error('The song upload failed. Please try again.')));
    xhr.onerror = () => reject(new Error('This song is too big to upload from this browser. Please pick one under 3 MB.'));
    xhr.send(form);
  });
  const { url } = await momentApi('songDone', { resourceUrl: target.resourceUrl });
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

export function shareOnWhatsApp({ code, toName, fromName, intro }) {
  const text = intro
    ? `${intro}\nOpen your invitation: ${momentUrl(code)}`
    : `${toName}, I made something for you 💝 Open it here: ${momentUrl(code)}\n— ${fromName}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
