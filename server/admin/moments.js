// Digital gifts ("moments"): the sender fills in names, photos and a letter, sees the whole
// gift free, pays online (momentPay.js) and it is switched on by itself; the owner can also do it
// from the admin. Then the link works for the person it is for, for 90 days (wedding invitations: until a month after the wedding).
// Each gift is one metaobject (type digital_gift, handle moment-<code>) holding the gift as
// JSON plus a status (preview | live | off). Storefront access is off; only this server reads it.
// The sender gets a private key with the link: with it they can preview and edit.
import crypto from 'node:crypto';
import { adminGraphql, assertNoUserErrors, ShopifyError } from './shopify.js';
import { cleanMobile } from '../../src/lib/checkoutAddress.js';
import { orderCustomer } from './orderCustomer.js';
import { FOODS, guestPhone, inviteExpiry, INVITE_LANGS, isCardTheme, MAX_GUESTS, traditionOf, TRADITION_BY_ID } from '../../src/lib/wedding.js';
import { BACKGROUNDS, EFFECTS, FONTS, MOMENT_VIDEO_BY_ID, ROYAL_BY_ID, ROYAL_SHADES, MAP_URL, SONG_MAX_BYTES, MOMENT_BY_KEY, MOMENT_LIVE_DAYS, MOMENT_MAX_PHOTOS, MOMENT_PRICE, MUSIC, SECTION_LIMITS } from '../../src/data/moments.js';

export const MOMENT_TYPE = 'digital_gift';
export const MOMENT_STATUSES = ['preview', 'live', 'off'];
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I/L
const DAY = 24 * 3600_000;

const bad = (message, status = 400, code = 'bad_request') => new ShopifyError(message, { status, code });
// eslint-disable-next-line no-control-regex -- drop control characters from form text
const text = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').replace(/[ \t]+/g, ' ').trim().slice(0, max);
const oneLine = (v, max) => text(v, max).replace(/\s+/g, ' ');

export function newMomentCode() {
  let out = '';
  for (let i = 0; i < 8; i += 1) out += CODE_CHARS[crypto.randomInt(CODE_CHARS.length)];
  return out;
}

export function cleanMomentCode(value) {
  const code = String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return new RegExp(`^[${CODE_CHARS}]{8}$`).test(code) ? code : '';
}

// Photos, voice notes and videos must be ones we uploaded to the store's own Shopify Files.
export const MEDIA_URL = /^https:\/\/(cdn\.shopify\.com|[a-z0-9-]+\.myshopify\.com\/cdn|cdn\.mock)\/[^\s"'<>]+$/;
const FILE_ID = /^gid:\/\/shopify\/(Video|GenericFile|MediaImage)\/\d+$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const list = (v) => (Array.isArray(v) ? v : String(v || '').split('\n'));

/** One section the sender filled in, checked against its type. Empty sections come back empty. */
export function cleanSection(type, value) {
  if (type === 'list') {
    const L = SECTION_LIMITS.list;
    return list(value).map((x) => oneLine(x, L.len)).filter(Boolean).slice(0, L.max);
  }
  if (type === 'timeline') {
    const L = SECTION_LIMITS.timeline;
    return (Array.isArray(value) ? value : [])
      .map((x) => ({ when: oneLine(x?.when, L.when), title: oneLine(x?.title, L.title), text: text(x?.text, L.text) }))
      .filter((x) => x.title || x.text)
      .map((x) => ({ ...x, title: x.title || x.when || 'A memory' }))
      .slice(0, L.max);
  }
  if (type === 'events') {
    const L = SECTION_LIMITS.events;
    const used = new Set();
    return (Array.isArray(value) ? value : [])
      .map((x) => ({
        id: /^[a-z0-9]{1,8}$/.test(String(x?.id || '')) ? String(x.id) : '',
        title: oneLine(x?.title, L.title),
        date: /^\d{4}-\d{2}-\d{2}$/.test(String(x?.date || '')) ? String(x.date) : '',
        time: TIME.test(String(x?.time || '')) ? String(x.time) : '',
        when: oneLine(x?.when, L.when), // free words, on invitations made before dates were split
        text: text(x?.text, L.text),
        map: MAP_URL.test(String(x?.map || '').trim()) ? String(x.map).trim() : '',
      }))
      .filter((x) => x.title && (x.date || x.when || x.text))
      .slice(0, L.max)
      // Guests and replies point at a function by its id, so each one needs its own.
      .map((x) => {
        let id = x.id;
        for (let n = 1; !id || used.has(id); n += 1) id = `e${n}`;
        used.add(id);
        return { ...x, id };
      });
  }
  if (type === 'quiz') {
    const L = SECTION_LIMITS.quiz;
    return (Array.isArray(value) ? value : [])
      .map((x) => {
        const options = (Array.isArray(x?.options) ? x.options : []).map((o) => oneLine(o, L.option));
        const answerText = options[Number(x?.answer)] || '';
        const kept = options.filter(Boolean).slice(0, 4);
        return { q: oneLine(x?.q, L.q), options: kept, answer: Math.max(0, kept.indexOf(answerText)), reveal: oneLine(x?.reveal, L.reveal), ok: Boolean(answerText) };
      })
      .filter((x) => x.q && x.options.length >= 2 && x.ok)
      .map(({ ok: _ok, ...x }) => x)
      .slice(0, L.max);
  }
  return text(value, SECTION_LIMITS.text.len).replace(/\n{3,}/g, '\n\n');
}

function cleanStyle(style = {}, def) {
  const pick = (v, options, fallback) => (options.some((o) => o.id === v) ? v : fallback);
  const palette = Number(style.palette);
  return {
    palette: Number.isInteger(palette) && palette >= 0 && palette < def.palettes.length ? palette : 0,
    font: pick(style.font, FONTS, FONTS[0].id),
    accent: /^#[0-9a-f]{6}$/i.test(String(style.accent || '')) ? String(style.accent).toLowerCase() : '',
    music: pick(style.music, MUSIC, def.music),
    fx: pick(style.fx, EFFECTS, def.fx),
    bg: pick(style.bg, BACKGROUNDS, 'theme'),
    sfx: style.sfx !== false,
    theme: ROYAL_BY_ID[style.theme] || (def.invite && isCardTheme(style.theme)) ? String(style.theme) : '',
    video: MOMENT_VIDEO_BY_ID[style.video] ? String(style.video) : 'auto',
    art: style.art !== false,
    shade: ROYAL_BY_ID[style.theme] && Number.isInteger(Number(style.shade)) && Number(style.shade) >= 0 && Number(style.shade) < ROYAL_SHADES ? Number(style.shade) : null,
  };
}

/** Hash a gift password (scrypt). Stored as salt:hash. */
export function hashPassword(password) {
  const salt = crypto.randomBytes(12).toString('hex');
  return `${salt}:${crypto.scryptSync(String(password), salt, 32).toString('hex')}`;
}
export function checkPassword(password, stored) {
  const [salt, hash] = String(stored || '').split(':');
  if (!salt || !hash || !password) return false;
  const got = crypto.scryptSync(String(password).trim(), salt, 32);
  const want = Buffer.from(hash, 'hex');
  return got.length === want.length && crypto.timingSafeEqual(got, want);
}

/** Check the builder form. Throws a friendly 400 on bad input. */
export function cleanMomentInput(input = {}, now = new Date()) {
  const def = MOMENT_BY_KEY[input.occasion];
  if (!def) throw bad('Please pick a gift.');
  const photos = (Array.isArray(input.photos) ? input.photos : [])
    .map((p) => (typeof p === 'string' ? { url: p, caption: '' } : { url: String(p?.url || ''), caption: oneLine(p?.caption, 80) }))
    .map((p) => ({ ...p, url: p.url.trim() }))
    .filter((p) => MEDIA_URL.test(p.url))
    .slice(0, MOMENT_MAX_PHOTOS);
  const sections = {};
  for (const sec of def.sections) {
    const v = cleanSection(sec.type, input.sections?.[sec.key]);
    if (Array.isArray(v) ? v.length : v) sections[sec.key] = v;
  }
  const voiceUrl = String(input.voice?.url || '').trim();
  const video = input.video || {};
  const m = {
    occasion: def.key,
    toName: oneLine(input.toName, 40),
    fromName: oneLine(input.fromName, 40),
    letter: text(input.letter, 2000).replace(/\n{3,}/g, '\n\n'),
    photos,
    sections,
    question: def.question ? oneLine(input.question, 80) || def.question.default : '',
    date: def.date && /^\d{4}-\d{2}-\d{2}$/.test(String(input.date || '')) ? String(input.date) : '',
    age: def.age && Number(input.age) >= 1 && Number(input.age) <= 120 ? Math.round(Number(input.age)) : null,
    opensAt: '',
    voice: MEDIA_URL.test(voiceUrl) ? { url: voiceUrl } : null,
    video: FILE_ID.test(String(video.id || '')) ? { id: String(video.id), url: MEDIA_URL.test(String(video.url || '')) ? String(video.url) : '' } : null,
    style: cleanStyle(input.style, def),
    finalLine: oneLine(input.finalLine, 160),
    song: MEDIA_URL.test(String(input.song?.url || '').trim()) ? { url: String(input.song.url).trim(), name: oneLine(input.song.name, 80) } : null,
    invite: def.invite ? {
      time: TIME.test(String(input.invite?.time || '')) ? String(input.invite.time) : '',
      venue: oneLine(input.invite?.venue, 100),
      address: text(input.invite?.address, 200),
      map: MAP_URL.test(String(input.invite?.map || '').trim()) ? String(input.invite.map).trim() : '',
      hashtag: /^#?[\p{L}\p{N}_]{2,40}$/u.test(String(input.invite?.hashtag || '').trim()) ? `#${String(input.invite.hashtag).trim().replace(/^#/, '')}` : '',
      ganesh: input.invite?.ganesh === true, // show the blessing of their tradition
      tradition: TRADITION_BY_ID[input.invite?.tradition] ? String(input.invite.tradition) : traditionOf(null).id,
      lang: INVITE_LANGS.some((l) => l.id === input.invite?.lang) ? String(input.invite.lang) : 'en',
      askFood: input.invite?.askFood === true,
      contacts: (Array.isArray(input.invite?.contacts) ? input.invite.contacts : [])
        .map((c) => ({ name: oneLine(c?.name, 40), phone: guestPhone(c?.phone) }))
        .filter((c) => c.name && c.phone)
        .slice(0, 2),
    } : null,
    sender: { name: oneLine(input.senderName || input.fromName, 60), phone: cleanMobile(input.senderPhone) },
  };
  if (input.opensAt) {
    const t = new Date(input.opensAt);
    if (!Number.isNaN(t.getTime()) && t > now && t - now < 400 * DAY) m.opensAt = t.toISOString();
  }
  if (m.style.music === 'custom' && !m.song) m.style.music = def.music;
  const password = String(input.password || '').trim();
  if (password && (password.length < 3 || password.length > 40)) throw bad('The password should be 3 to 40 characters.');
  if (m.toName.length < 1) throw bad(def.names ? `Please enter the ${def.names.to.toLowerCase()}.` : 'Please enter who the gift is for.');
  if (m.fromName.length < 1) throw bad(def.names ? `Please enter the ${def.names.from.toLowerCase()}.` : 'Please enter your name, as they know you.');
  if (m.letter.length < 10) throw bad('Please write your letter (at least a line).');
  if (m.photos.length < (def.minPhotos || 0)) throw bad(def.minPhotos === 1 ? 'Please add at least one photo.' : `Please add at least ${def.minPhotos} photos.`);
  if (def.date?.required && !m.date) throw bad(`Please fill in "${def.date.label}".`);
  if (m.date && def.date?.future) {
    const t = new Date(`${m.date}T00:00:00Z`);
    if (t < new Date(now.getTime() - 2 * DAY) || t - now > 800 * DAY) throw bad(`Please check the ${def.date.label.toLowerCase()}.`);
  } else if (m.date && new Date(`${m.date}T00:00:00Z`) > now) throw bad('That date is in the future. Please check it.');
  if (def.invite && !m.invite.venue) throw bad('Please enter the venue.');
  if (!/^[6-9]\d{9}$/.test(m.sender.phone)) throw bad('Please enter your 10-digit mobile number, so we can confirm your payment.');
  return { ...m, password };
}

const parse = (node) => {
  if (!node) return null;
  const f = Object.fromEntries((node.fields || []).map((x) => [x.key, x.value]));
  let data = {};
  try { data = JSON.parse(f.data || '{}'); } catch { data = {}; }
  return { id: node.id, handle: node.handle, ...data, status: MOMENT_STATUSES.includes(f.status) ? f.status : 'preview', updatedAt: node.updatedAt };
};

const safeEqual = (a, b) => {
  const x = Buffer.from(String(a || ''));
  const y = Buffer.from(String(b || ''));
  return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y);
};

/** The gift as the page shows it. Owners also get the state they need to pay or share. */
export function momentView(m, { owner = false, now = new Date(), unlocked = false, guestId = '' } = {}) {
  const expired = m.status === 'live' && m.expiresAt && new Date(m.expiresAt) < now;
  const state = expired ? 'expired' : m.status;
  const gift = {
    code: m.code,
    occasion: m.occasion,
    toName: m.toName,
    fromName: m.fromName,
    letter: m.letter,
    photos: (m.photos || []).map((p) => (typeof p === 'string' ? { url: p, caption: '' } : p)),
    sections: m.sections || {},
    voice: m.voice || null,
    video: m.video?.url ? { url: m.video.url } : null,
    style: m.style || {},
    finalLine: m.finalLine || '',
    song: m.song || null,
    invite: m.invite || null,
    question: m.question || '',
    date: m.date || '',
    age: m.age ?? null,
    opensAt: m.opensAt || '',
    answer: m.answer || null,
  };
  if (owner) {
    return {
      state, owner: true, gift: { ...gift, video: m.video || null }, price: MOMENT_PRICE, expiresAt: m.expiresAt || '', createdAt: m.createdAt,
      senderPhone: m.sender?.phone || '', hasPassword: Boolean(m.pass), videoPending: Boolean(m.video && !m.video.url),
      rsvps: m.rsvps || [], guests: m.guests || [],
      payStarted: m.status === 'preview' && Boolean(m.payOrders?.length),
    };
  }
  if (state !== 'live') return { state, owner: false, gift: { occasion: m.occasion, toName: m.toName, fromName: m.fromName } };
  // Before the unlock time they only see who it is for and when it opens.
  if (m.opensAt && new Date(m.opensAt) > now) {
    return { state: 'locked', owner: false, gift: { occasion: m.occasion, toName: m.toName, fromName: m.fromName, opensAt: m.opensAt, style: m.style || {} } };
  }
  // A password-locked gift shows only the names until the right password is given.
  if (m.pass && !unlocked) return { state: 'password', owner: false, gift: { occasion: m.occasion, toName: m.toName, fromName: m.fromName, style: m.style || {} } };
  const guest = guestId ? (m.guests || []).find((g) => g.id === guestId) : null;
  if (!guest) return { state, owner: false, gift: { ...gift, answer: null }, expiresAt: m.expiresAt };
  // A guest's own link: their name, only the functions they are invited to, and the reply they gave.
  // Their phone number and the rest of the list are never sent.
  const reply = (m.rsvps || []).find((r) => r.guest === guest.id);
  return {
    state, owner: false, expiresAt: m.expiresAt,
    gift: { ...gift, answer: null, sections: { ...gift.sections, ...(gift.sections.events ? { events: eventsFor(m, guest) } : {}) } },
    guest: {
      id: guest.id, name: guest.name,
      reply: reply ? { attending: reply.attending, guests: reply.guests, events: reply.events || [], food: reply.food || '', message: reply.message } : null,
    },
  };
}

/** The functions a guest is invited to: the picked ones that still exist, or all of them. */
function eventsFor(m, guest) {
  const events = m.sections?.events || [];
  const picked = events.filter((e) => guest?.events?.includes(e.id));
  return picked.length ? picked : events;
}

/** One line for the admin list. */
export function adminMoment(m, now = new Date()) {
  return {
    id: m.id,
    code: m.code,
    occasion: m.occasion,
    name: MOMENT_BY_KEY[m.occasion]?.name || m.occasion,
    toName: m.toName,
    fromName: m.fromName,
    sender: m.sender || {},
    photos: (m.photos || []).length,
    voice: Boolean(m.voice),
    song: Boolean(m.song),
    rsvps: (m.rsvps || []).length,
    video: Boolean(m.video),
    password: Boolean(m.pass),
    // Admin only: never part of momentView, so neither the receiver nor the edit link sees it.
    passcode: m.pass ? m.passText || '' : '',
    status: m.status === 'live' && m.expiresAt && new Date(m.expiresAt) < now ? 'expired' : m.status,
    createdAt: m.createdAt,
    paidAt: m.paidAt || '',
    expiresAt: m.expiresAt || '',
    opensAt: m.opensAt || '',
    orderName: m.orderName || '',
    answer: m.answer || null,
  };
}

export const MAX_VOICE_BYTES = 3_000_000; // also the most a song can be when it comes through our server
const AUDIO_TYPES = { 'audio/wav': 'wav', 'audio/webm': 'webm', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/aac': 'aac', 'audio/mpeg': 'mp3', 'audio/mp3': 'mp3', 'audio/ogg': 'ogg' };
export const MAX_RSVPS = 400;
const MAX_RECORD = 120_000; // characters of JSON in one record (Shopify allows 128 KB)
export const MAX_VIDEO_BYTES = 60_000_000;
const VIDEO_TYPES = ['video/mp4', 'video/quicktime', 'video/webm'];
// Shopify hands out staged upload targets on Google Cloud Storage.
const STAGED_URL = /^https:\/\/([a-z0-9-]+\.)*(storage\.googleapis\.com|staged\.mock)(\/|\?|$)/;

export function createMomentStore({ env = process.env, fetchImpl = fetch, now = () => new Date(), sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  const gql = (query, variables) => adminGraphql(query, variables, { env, fetchImpl });
  let ensured = false;

  async function ensureDefinition() {
    if (ensured) return;
    const data = await gql(`query MomentDefinition($type: String!) { metaobjectDefinitionByType(type: $type) { id } }`, { type: MOMENT_TYPE });
    if (!data.metaobjectDefinitionByType) {
      const created = await gql(
        `mutation MomentCreateDefinition($definition: MetaobjectDefinitionCreateInput!) {
          metaobjectDefinitionCreate(definition: $definition) { metaobjectDefinition { id } userErrors { field message } }
        }`,
        {
          definition: {
            type: MOMENT_TYPE,
            name: 'Digital gift',
            description: 'Digital gifts built on the website and sent as a link.',
            access: { storefront: 'NONE' },
            fieldDefinitions: [
              { key: 'data', name: 'Gift', type: 'json', required: true },
              { key: 'status', name: 'Status', type: 'single_line_text_field', required: false },
            ],
          },
        }
      );
      assertNoUserErrors(created.metaobjectDefinitionCreate, 'Could not set up digital gifts');
    }
    ensured = true;
  }

  async function find(code) {
    const clean = cleanMomentCode(code);
    if (!clean) throw bad('We could not find this gift. Please check the link.', 404, 'not_found');
    await ensureDefinition();
    const data = await gql(
      `query MomentByHandle($handle: MetaobjectHandleInput!) { metaobjectByHandle(handle: $handle) { id handle updatedAt fields { key value } } }`,
      { handle: { type: MOMENT_TYPE, handle: `moment-${clean.toLowerCase()}` } }
    );
    const m = parse(data.metaobjectByHandle);
    if (!m) throw bad('We could not find this gift. Please check the link.', 404, 'not_found');
    return m;
  }

  async function save(m, status = m.status) {
    const { id, handle: _h, status: _s, updatedAt: _u, ...data } = m;
    if (Buffer.byteLength(JSON.stringify(data)) > MAX_RECORD) throw bad('This invitation is full. Please message us on WhatsApp.', 409, 'full');
    const out = await gql(
      `mutation MomentSave($id: ID!, $metaobject: MetaobjectUpdateInput!) {
        metaobjectUpdate(id: $id, metaobject: $metaobject) { metaobject { id handle updatedAt fields { key value } } userErrors { field message } }
      }`,
      { id, metaobject: { fields: [{ key: 'data', value: JSON.stringify(data) }, { key: 'status', value: status }] } }
    );
    return parse(assertNoUserErrors(out.metaobjectUpdate, 'Could not save the gift').metaobject);
  }

  const owns = (m, key) => safeEqual(m.key, key);

  async function stage({ resource, filename, mimeType, fileSize }) {
    const out = await gql(
      `mutation MomentStagedUpload($input: [StagedUploadInput!]!) {
        stagedUploadsCreate(input: $input) { stagedTargets { url resourceUrl parameters { name value } } userErrors { field message } }
      }`,
      { input: [{ resource, filename, mimeType, httpMethod: 'POST', fileSize: String(fileSize) }] }
    );
    const target = assertNoUserErrors(out.stagedUploadsCreate, 'Could not start the upload').stagedTargets?.[0];
    if (!target) throw bad('Could not start the upload. Please try again.', 502, 'upload_failed');
    return target;
  }

  async function createFile(originalSource, contentType, alt) {
    const out = await gql(
      `mutation MomentFileCreate($files: [FileCreateInput!]!) {
        fileCreate(files: $files) { files { id } userErrors { field message } }
      }`,
      { files: [{ originalSource, contentType, alt }] }
    );
    const file = assertNoUserErrors(out.fileCreate, 'Could not save the file').files?.[0];
    if (!file?.id) throw bad('Could not save the file. Please try again.', 502, 'upload_failed');
    return file;
  }

  async function fileNode(id) {
    const data = await gql(
      `query MomentFileNodes($ids: [ID!]!) {
        nodes(ids: $ids) { id ... on GenericFile { url } ... on Video { sources { url mimeType height } } }
      }`,
      { ids: [id] }
    );
    return data.nodes?.[0] || null;
  }
  const fileUrl = async (id) => (await fileNode(id))?.url || '';
  async function waitForFile(id, what) {
    for (let i = 0; i < 15; i += 1) {
      const url = await fileUrl(id);
      if (url) return { url };
      await sleep(700);
    }
    throw bad(`${what} is still processing. Please try again in a few seconds.`, 504, 'upload_processing');
  }

  async function uploadAudio(dataUrl, kind) {
    const match = /^data:(audio\/[a-z0-9.+-]+)(;codecs=[^;,]+)?;base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
    const type = match ? (match[1] === 'audio/x-wav' ? 'audio/wav' : match[1]) : '';
    if (!AUDIO_TYPES[type]) throw bad(kind === 'voice' ? 'Please record your voice again.' : 'Please pick an MP3, M4A, WAV or OGG song.');
    const bytes = Buffer.from(match[3], 'base64');
    if (!bytes.length || bytes.length > MAX_VOICE_BYTES) {
      throw bad(kind === 'voice' ? 'The voice note is too long. Please keep it under a minute.' : 'That song is too big to send this way. Please try again.');
    }
    const filename = `digital-gift-${kind === 'voice' ? 'voice' : 'music'}-${crypto.randomBytes(4).toString('hex')}.${AUDIO_TYPES[type]}`;
    const target = await stage({ resource: 'FILE', filename, mimeType: type, fileSize: bytes.length });
    const form = new FormData();
    for (const p of target.parameters) form.append(p.name, p.value);
    form.append('file', new Blob([bytes], { type }), filename);
    const res = await fetchImpl(target.url, { method: 'POST', body: form });
    if (!res.ok && res.status !== 201 && res.status !== 204) throw bad('Could not upload the audio. Please try again.', 502, 'upload_failed');
    const file = await createFile(target.resourceUrl, 'FILE', kind === 'voice' ? 'Digital gift voice note' : 'Digital gift song');
    return waitForFile(file.id, kind === 'voice' ? 'The voice note' : 'The song');
  }

  async function videoUrl(id) {
    const sources = (await fileNode(id))?.sources || [];
    // An MP4 that plays everywhere, around 720p if there is one.
    const mp4 = sources.filter((s) => /mp4/.test(s.mimeType || '') && s.url);
    const best = mp4.sort((a, b) => Math.abs((a.height || 0) - 720) - Math.abs((b.height || 0) - 720))[0] || sources.find((s) => s.url);
    return best?.url && MEDIA_URL.test(best.url) ? best.url : '';
  }

  /** Records the sale as a paid order. Asking twice for one online payment gives the same order. */
  async function saleOrder(m, { paymentId = '', amount = MOMENT_PRICE, test = false } = {}) {
    const def = MOMENT_BY_KEY[m.occasion];
    if (paymentId) {
      const found = await gql(`query PayOrderFind($query: String) { orders(first: 1, query: $query) { nodes { id name } } }`, { query: `tag:'rzp-${paymentId}'` });
      if (found.orders?.nodes?.[0]) return found.orders.nodes[0].name;
    }
    const inr = (value) => ({ shopMoney: { amount: Number(value).toFixed(2), currencyCode: 'INR' } });
    const [firstName, ...rest] = String(m.sender?.name || m.fromName || 'Customer').split(/\s+/);
    const phone = m.sender?.phone ? `+91${m.sender.phone}` : undefined;
    const customer = await orderCustomer(gql, { firstName, lastName: rest.join(' '), phone, tags: ['digital-gift'] });
    const data = await gql(
      `mutation MomentOrderCreate($order: OrderCreateOrderInput!, $options: OrderCreateOptionsInput) {
        orderCreate(order: $order, options: $options) { order { id name } userErrors { field message } }
      }`,
      {
        order: {
          currency: 'INR',
          sourceName: 'digital-gift',
          tags: ['digital-gift', 'status:delivered', ...(paymentId ? ['razorpay', 'paid-online', `rzp-${paymentId}`] : []), ...(test ? ['test-payment'] : [])],
          ...(test ? { test: true } : {}),
          note: `Digital gift ${m.code} (${def.name}) for ${m.toName}, from ${m.fromName}.${paymentId ? ` Paid online with Razorpay (${paymentId}).` : ''}${test ? ' TEST PAYMENT: no money was received.' : ''}`,
          phone,
          financialStatus: 'PAID',
          customer,
          lineItems: [{ title: `Digital gift: ${def.name}`, quantity: 1, priceSet: inr(amount), requiresShipping: false, taxable: false }],
          customAttributes: [{ key: 'Digital gift', value: m.code }],
          transactions: [{ kind: 'SALE', status: 'SUCCESS', gateway: paymentId ? 'Razorpay' : 'manual', ...(paymentId ? { authorizationCode: paymentId } : {}), ...(test ? { test: true } : {}), amountSet: inr(amount) }],
        },
        options: { sendReceipt: false, sendFulfillmentReceipt: false },
      }
    );
    return assertNoUserErrors(data.orderCreate, 'Could not record the payment').order?.name || '';
  }

  async function switchOn(m, extra, orderName) {
    const paidAt = now();
    const expiresAt = m.invite ? inviteExpiry(paidAt, m.date, MOMENT_LIVE_DAYS) : new Date(paidAt.getTime() + MOMENT_LIVE_DAYS * DAY);
    return save({ ...m, ...extra, paidAt: paidAt.toISOString(), expiresAt: expiresAt.toISOString(), orderName }, 'live');
  }

  return {
    /** The gift, only for the person who made it. */
    async owned({ code, key } = {}) {
      const m = await find(code);
      if (!owns(m, key)) throw bad('This link is not right. Please use the private link you got when you made the gift.', 403, 'forbidden');
      return m;
    },

    /** A payment was started: remember it, so it can be found again if the page closes. */
    async rememberOrder({ code, orderId }) {
      const m = await find(code);
      await save({ ...m, payOrders: [...(m.payOrders || []), orderId].slice(-5) });
    },

    /** An online payment was checked with Razorpay: switch the gift on. Each payment works once. */
    async activatePaid({ code, paymentId, amount, test = false }) {
      const m = await find(code);
      if (m.payments?.includes(paymentId)) return;
      const orderName = await saleOrder(m, { paymentId, amount, test });
      const payments = [...(m.payments || []), paymentId];
      // Switched off by us, or already on (two payments): keep it as it is; the order shows the money.
      if (m.status !== 'preview') await save({ ...m, payments });
      else await switchOn(m, { payments }, orderName);
    },

    async create(input = {}) {
      const { password, ...clean } = cleanMomentInput(input, now());
      await ensureDefinition();
      // The hash unlocks the gift; the plain copy is only for the admin (to help if they forget).
      if (password) { clean.pass = hashPassword(password); clean.passText = password; }
      const record = { ...clean, key: crypto.randomBytes(12).toString('hex'), createdAt: now().toISOString() };
      for (let tries = 0; tries < 4; tries += 1) {
        const code = newMomentCode();
        const out = await gql(
          `mutation MomentCreate($metaobject: MetaobjectCreateInput!) {
            metaobjectCreate(metaobject: $metaobject) { metaobject { id handle } userErrors { field message code } }
          }`,
          {
            metaobject: {
              type: MOMENT_TYPE,
              handle: `moment-${code.toLowerCase()}`,
              fields: [{ key: 'data', value: JSON.stringify({ ...record, code }) }, { key: 'status', value: 'preview' }],
            },
          }
        );
        const errors = out.metaobjectCreate?.userErrors || [];
        if (errors.some((e) => e.code === 'TAKEN' || /taken|already/i.test(e.message))) continue;
        assertNoUserErrors(out.metaobjectCreate, 'Could not save your gift');
        return { code, key: record.key };
      }
      throw bad('Could not save your gift. Please try again.', 503, 'busy');
    },

    async update({ code, key, ...input } = {}) {
      const m = await find(code);
      if (!owns(m, key)) throw bad('This edit link is not right. Please use the link you got when you made the gift.', 403, 'forbidden');
      if (m.status === 'off') throw bad('This gift was switched off. Please message us on WhatsApp.', 410, 'off');
      const { password, ...clean } = cleanMomentInput({ ...input, occasion: m.occasion }, now());
      // An empty password keeps the old one, unless the sender asked to remove it.
      let pass = m.pass || '';
      let passText = m.passText || '';
      if (password) { pass = hashPassword(password); passText = password; } else if (input.removePassword) { pass = ''; passText = ''; }
      // Keep a video that is still processing if the form sent it back without its address.
      if (clean.video && !clean.video.url && m.video?.id === clean.video.id) clean.video.url = m.video.url || '';
      const next = { ...m, ...clean, pass, passText, sender: { ...clean.sender } };
      // A wedding moved to a later day keeps its link working until after the new day.
      if (m.invite && m.paidAt && m.expiresAt && new Date(m.expiresAt) > now()) {
        const until = inviteExpiry(m.paidAt, next.date, MOMENT_LIVE_DAYS);
        if (until > new Date(m.expiresAt)) next.expiresAt = until.toISOString();
      }
      await save(next);
      return { ok: true };
    },

    async view({ code, key, password, guest } = {}) {
      let m = await find(code);
      if (m.video?.id && !m.video.url) {
        const url = await videoUrl(m.video.id);
        if (url) m = await save({ ...m, video: { ...m.video, url } });
      }
      const owner = owns(m, key);
      if (password !== undefined && !owner && m.pass && !checkPassword(password, m.pass)) {
        throw bad('That password is not right. Ask the person who sent it.', 403, 'wrong_password');
      }
      return momentView(m, { owner, now: now(), guestId: String(guest || ''), unlocked: password !== undefined && checkPassword(password, m.pass) });
    },

    /** A voice note (WAV / WebM / MP4 audio as a data URL) -> Shopify Files -> its CDN address. */
    async uploadVoice({ dataUrl } = {}) {
      return uploadAudio(dataUrl, 'voice');
    },

    /** A song up to 3 MB, through us (bigger songs go straight from the browser: songTarget + songDone). */
    async uploadSong({ dataUrl } = {}) {
      return uploadAudio(dataUrl, 'song');
    },

    /** Step 1 of a big song: where the browser should upload it. */
    async songTarget({ size, mimeType } = {}) {
      const bytes = Number(size);
      const type = String(mimeType || '').toLowerCase();
      if (!AUDIO_TYPES[type]) throw bad('Please pick an MP3, M4A, WAV or OGG song.');
      if (!(bytes > 0) || bytes > SONG_MAX_BYTES) throw bad('Please pick a song under 15 MB.');
      const target = await stage({ resource: 'FILE', filename: `digital-gift-song-${crypto.randomBytes(4).toString('hex')}.${AUDIO_TYPES[type]}`, mimeType: type, fileSize: bytes });
      return { url: target.url, resourceUrl: target.resourceUrl, parameters: target.parameters };
    },

    /** Step 2 of a big song: the browser uploaded it; save it and return its address. */
    async songDone({ resourceUrl } = {}) {
      if (!STAGED_URL.test(String(resourceUrl || ''))) throw bad('Please upload the song again.');
      const file = await createFile(String(resourceUrl), 'FILE', 'Digital gift song');
      return waitForFile(file.id, 'The song');
    },

    /** Step 1 of a video: where the browser should upload it (videos are too big to pass through us). */
    async videoTarget({ size, mimeType } = {}) {
      const bytes = Number(size);
      const type = String(mimeType || '').toLowerCase();
      if (!VIDEO_TYPES.includes(type)) throw bad('Please pick an MP4 or MOV video.');
      if (!(bytes > 0) || bytes > MAX_VIDEO_BYTES) throw bad('Please pick a video under 60 MB (about a minute).');
      const ext = { 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm' }[type];
      const target = await stage({ resource: 'VIDEO', filename: `digital-gift-video-${crypto.randomBytes(4).toString('hex')}.${ext}`, mimeType: type, fileSize: bytes });
      return { url: target.url, resourceUrl: target.resourceUrl, parameters: target.parameters };
    },

    /** Step 2 of a video: the browser uploaded it; save it as a Shopify file. */
    async videoDone({ resourceUrl } = {}) {
      if (!STAGED_URL.test(String(resourceUrl || ''))) throw bad('Please upload the video again.');
      const file = await createFile(String(resourceUrl), 'VIDEO', 'Digital gift video');
      for (let i = 0; i < 4; i += 1) {
        const url = await videoUrl(file.id);
        if (url) return { id: file.id, url };
        await sleep(1000);
      }
      return { id: file.id, url: '' }; // still processing: the gift page fills it in later
    },

    /** The answer to a proposal or an apology. Only once the gift is live. */
    async answer({ code, value } = {}) {
      const m = await find(code);
      const def = MOMENT_BY_KEY[m.occasion];
      const allowed = (def.answers || []).map(([v]) => v);
      if (!allowed.includes(value)) throw bad('Unknown answer.');
      const view = momentView(m, { now: now() });
      if (view.state !== 'live') throw bad('This gift is not open yet.', 409, 'not_live');
      await save({ ...m, answer: { value, at: now().toISOString() } });
      return { ok: true };
    },

    /** A guest's reply to a wedding invitation. */
    async rsvp({ code, guest, name, attending, guests, events, food, message } = {}) {
      let m = await find(code);
      const def = MOMENT_BY_KEY[m.occasion];
      if (!def.invite) throw bad('This gift has no RSVP.');
      const invited = (m.guests || []).find((g) => g.id === String(guest || '')) || null;
      const open = eventsFor(m, invited).map((e) => e.id);
      const entry = {
        ...(invited ? { guest: invited.id } : {}),
        name: oneLine(name, 60) || invited?.name || '',
        attending: attending === 'yes' ? 'yes' : attending === 'no' ? 'no' : '',
        guests: attending === 'yes' ? Math.min(10, Math.max(1, Math.round(Number(guests) || 1))) : 0,
        events: attending === 'yes' && Array.isArray(events) ? open.filter((id) => events.includes(id)) : [],
        food: attending === 'yes' && FOODS.includes(food) ? food : '',
        message: text(message, 300),
        at: now().toISOString(),
      };
      if (!entry.name) throw bad('Please enter your name.');
      if (!entry.attending) throw bad('Please tell us if you will come.');
      if (momentView(m, { now: now(), unlocked: true }).state !== 'live') throw bad('This invitation is not open yet.', 409, 'not_live');
      // Their own link replaces their own reply; the shared link goes by name.
      const same = (r) => (invited ? r.guest === invited.id : !r.guest && r.name.toLowerCase() === entry.name.toLowerCase());
      // Two guests can reply at the same moment and one save would undo the other: check, and add it again if it went missing.
      for (let tries = 0; tries < 4; tries += 1) {
        const list = (m.rsvps || []).filter((r) => !same(r));
        if (list.length >= MAX_RSVPS) throw bad('This invitation has too many replies. Please message the family directly.', 409, 'full');
        await save({ ...m, rsvps: [...list, entry] });
        m = await find(code);
        if ((m.rsvps || []).some((r) => same(r) && r.at === entry.at)) return { ok: true };
        await sleep(150 + crypto.randomInt(400));
      }
      throw bad('Many guests are replying right now. Please try again in a moment.', 409, 'busy');
    },

    /** The couple's guest list: add, edit, remove, or mark invitations as sent. Needs the private key. */
    async guestList({ code, key, op, guests, id, name, phone, events } = {}) {
      const m = await find(code);
      if (!owns(m, key)) throw bad('This link is not right. Please use the private link you got when you made the invitation.', 403, 'forbidden');
      if (!MOMENT_BY_KEY[m.occasion]?.invite) throw bad('This gift has no guest list.');
      const known = new Set((m.sections?.events || []).map((e) => e.id));
      const pick = (ids) => {
        const kept = [...new Set(Array.isArray(ids) ? ids.map(String) : [])].filter((x) => known.has(x));
        return kept.length === known.size ? [] : kept; // [] means every function
      };
      let list = m.guests || [];
      const at = list.findIndex((g) => g.id === String(id || ''));
      if (op === 'add') {
        const fresh = (Array.isArray(guests) ? guests : [])
          .map((g) => ({ name: oneLine(g?.name, 60), phone: guestPhone(g?.phone), events: pick(g?.events) }))
          .filter((g) => g.name);
        if (!fresh.length) throw bad('Please enter at least one name.');
        const ids = new Set(list.map((g) => g.id));
        const has = (g) => list.some((x) => x.name.toLowerCase() === g.name.toLowerCase() && x.phone === g.phone);
        for (const g of fresh) {
          if (has(g)) continue;
          let gid = '';
          do gid = newMomentCode().slice(0, 6); while (ids.has(gid));
          ids.add(gid);
          list = [...list, { id: gid, ...g, sentAt: '' }];
        }
        if (list.length > MAX_GUESTS) throw bad(`The list can hold ${MAX_GUESTS} names. Use one line per family.`, 409, 'full');
      } else if (at < 0) {
        throw bad('That guest is not on the list any more. Please refresh.', 404, 'no_guest');
      } else if (op === 'edit') {
        const clean = oneLine(name, 60);
        if (!clean) throw bad('Please enter a name.');
        const number = String(phone || '').trim();
        const tidy = number ? guestPhone(number) : '';
        if (number && !tidy) throw bad('Please check the phone number. Add + and the country code for numbers outside India.');
        list = list.map((g, i) => (i === at ? { ...g, name: clean, phone: tidy, events: pick(events) } : g));
      } else if (op === 'remove') {
        list = list.filter((_, i) => i !== at);
      } else if (op === 'sent') {
        list = list.map((g, i) => (i === at ? { ...g, sentAt: now().toISOString() } : g));
      } else {
        throw bad('Unknown change.');
      }
      const saved = await save({ ...m, guests: list });
      return { guests: saved.guests || [], rsvps: saved.rsvps || [] };
    },

    // ---- admin ----
    async adminList() {
      await ensureDefinition();
      const out = [];
      let after = null;
      for (let page = 0; page < 10; page += 1) {
        const data = await gql(
          `query MomentList($type: String!, $after: String) {
            metaobjects(type: $type, first: 100, after: $after, sortKey: "updated_at", reverse: true) {
              nodes { id handle updatedAt fields { key value } } pageInfo { hasNextPage endCursor }
            }
          }`,
          { type: MOMENT_TYPE, after }
        );
        out.push(...(data.metaobjects?.nodes || []).map(parse));
        if (!data.metaobjects?.pageInfo?.hasNextPage) break;
        after = data.metaobjects.pageInfo.endCursor;
      }
      const t = now();
      const moments = out.map((m) => adminMoment(m, t)).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
      return { moments, waiting: moments.filter((m) => m.status === 'preview').length, price: MOMENT_PRICE };
    },

    /** Payment received: switch it on for 90 days and record the sale as a paid order. */
    async adminActivate({ code } = {}) {
      const m = await find(code);
      if (m.status === 'live' && m.expiresAt && new Date(m.expiresAt) > now()) return { moment: adminMoment(m, now()) };
      const saved = await switchOn(m, {}, m.orderName || await saleOrder(m));
      return { moment: adminMoment(saved, now()) };
    },

    /** Switch a gift off (refund, abuse) or back on. */
    async adminSetStatus({ code, status } = {}) {
      if (!['off', 'live', 'preview'].includes(status)) throw bad('Unknown status.');
      const m = await find(code);
      if (status === 'live' && !m.paidAt) throw bad('Use "Payment received" to switch on a new gift.');
      const saved = await save(m, status);
      return { moment: adminMoment(saved, now()) };
    },
  };
}
