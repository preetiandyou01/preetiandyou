// Company logins for the corporate portal (/corporate/account).
// A company sets a password when it sends the new joinee kits form. Each login is a
// Shopify metaobject (type company_account, handle from the email) holding the
// company details and a scrypt password hash. Storefront access is off.
// Sessions are a signed, HttpOnly cookie scoped to /api/enquiry.
import crypto from 'node:crypto';
import { adminGraphql, assertNoUserErrors, ShopifyError } from './shopify.js';

export const ACCOUNT_TYPE = 'company_account';
export const COMPANY_COOKIE = 'pay_company';
const SESSION_DAYS = 30;
const RESET_DAYS = 7;
export const MIN_PASSWORD = 8;

const bad = (message, status = 400, code = 'bad_request') => new ShopifyError(message, { status, code });
const b64 = (s) => Buffer.from(s).toString('base64url');
const hmac = (secret, data) => crypto.createHmac('sha256', secret).update(data).digest('base64url');
const safeEqual = (a, b) => {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y);
};

export const normalEmail = (email) => String(email || '').trim().toLowerCase();
export const accountHandle = (email) => `co-${crypto.createHash('sha256').update(normalEmail(email)).digest('hex').slice(0, 32)}`;

export function companySecret(env = process.env) {
  const base = env.ADMIN_SESSION_SECRET || env.SHOPIFY_CLIENT_SECRET || env.SHOPIFY_ADMIN_TOKEN || '';
  return base ? `company:${base}` : '';
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(String(password), salt, 32, { N: 16384, r: 8, p: 1 });
  return `s1$${salt.toString('base64url')}$${hash.toString('base64url')}`;
}

export function checkPassword(password, stored) {
  const [v, salt, hash] = String(stored || '').split('$');
  if (v !== 's1' || !salt || !hash) return false;
  const got = crypto.scryptSync(String(password || ''), Buffer.from(salt, 'base64url'), 32, { N: 16384, r: 8, p: 1 });
  return safeEqual(got.toString('base64url'), hash);
}

export function checkNewPassword(password) {
  const p = String(password || '');
  if (p.length < MIN_PASSWORD) throw bad(`Password must be at least ${MIN_PASSWORD} characters.`);
  if (p.length > 200) throw bad('Password is too long.');
  return p;
}

// The session and reset tokens carry a short fingerprint of the password hash, so
// changing the password signs out every other device and spends old reset links.
const pwTag = (passwordHash) => crypto.createHash('sha256').update(String(passwordHash)).digest('base64url').slice(0, 12);

export function createSession(account, secret, now = Date.now()) {
  const payload = b64(JSON.stringify({ v: 1, h: account.handle, t: pwTag(account.passwordHash), exp: now + SESSION_DAYS * 86400_000 }));
  return `${payload}.${hmac(secret, payload)}`;
}

export function readSession(token, secret, now = Date.now()) {
  if (!token || !secret) return null;
  const [payload, sig] = String(token).split('.');
  if (!payload || !sig || !safeEqual(sig, hmac(secret, payload))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return data.exp > now && data.h ? data : null;
  } catch {
    return null;
  }
}

export function resetToken(account, secret, now = Date.now()) {
  const exp = now + RESET_DAYS * 86400_000;
  const body = `${account.handle}.${exp}`;
  return `${body}.${hmac(secret, `reset:${body}:${pwTag(account.passwordHash)}`)}`;
}

export function sessionCookie(token, { secure }) {
  return [`${COMPANY_COOKIE}=${encodeURIComponent(token)}`, 'Path=/api/enquiry', 'HttpOnly', 'SameSite=Lax', `Max-Age=${SESSION_DAYS * 86400}`, ...(secure ? ['Secure'] : [])].join('; ');
}
export const clearSessionCookie = ({ secure }) => `${COMPANY_COOKIE}=; Path=/api/enquiry; HttpOnly; SameSite=Lax; Max-Age=0${secure ? '; Secure' : ''}`;

const parse = (node) => {
  if (!node) return null;
  const f = Object.fromEntries((node.fields || []).map((x) => [x.key, x.value]));
  let data = {};
  try { data = JSON.parse(f.data || '{}'); } catch { data = {}; }
  return { id: node.id, handle: node.handle, ...data };
};

/** What the browser may see about an account (never the hash). */
export const publicAccount = (a) => ({ email: a.email, company: a.company, name: a.name, phone: a.phone, createdAt: a.createdAt });

export function createAccountStore({ env = process.env, fetchImpl = fetch, now = () => new Date() } = {}) {
  const gql = (query, variables) => adminGraphql(query, variables, { env, fetchImpl });
  const secret = companySecret(env);
  let ensured = false;

  async function ensureDefinition() {
    if (ensured) return;
    const data = await gql(`query AccountDefinition($type: String!) { metaobjectDefinitionByType(type: $type) { id } }`, { type: ACCOUNT_TYPE });
    if (!data.metaobjectDefinitionByType) {
      const created = await gql(
        `mutation AccountCreateDefinition($definition: MetaobjectDefinitionCreateInput!) {
          metaobjectDefinitionCreate(definition: $definition) { metaobjectDefinition { id } userErrors { field message } }
        }`,
        {
          definition: {
            type: ACCOUNT_TYPE,
            name: 'Company login',
            description: 'Company logins for the corporate portal on the website.',
            access: { storefront: 'NONE' },
            fieldDefinitions: [{ key: 'data', name: 'Account', type: 'json', required: true }],
          },
        }
      );
      assertNoUserErrors(created.metaobjectDefinitionCreate, 'Could not set up company logins');
    }
    ensured = true;
  }

  async function byEmail(email) {
    await ensureDefinition();
    const data = await gql(
      `query AccountByHandle($handle: MetaobjectHandleInput!) { metaobjectByHandle(handle: $handle) { id handle updatedAt fields { key value } } }`,
      { handle: { type: ACCOUNT_TYPE, handle: accountHandle(email) } }
    );
    return parse(data.metaobjectByHandle);
  }

  async function byHandle(handle) {
    await ensureDefinition();
    const data = await gql(
      `query AccountByHandle($handle: MetaobjectHandleInput!) { metaobjectByHandle(handle: $handle) { id handle updatedAt fields { key value } } }`,
      { handle: { type: ACCOUNT_TYPE, handle } }
    );
    return parse(data.metaobjectByHandle);
  }

  async function save(account) {
    const { id, handle, ...data } = account;
    const res = await gql(
      `mutation AccountSave($id: ID!, $metaobject: MetaobjectUpdateInput!) {
        metaobjectUpdate(id: $id, metaobject: $metaobject) { metaobject { id handle updatedAt fields { key value } } userErrors { field message } }
      }`,
      { id, metaobject: { fields: [{ key: 'data', value: JSON.stringify(data) }] } }
    );
    return { ...parse(assertNoUserErrors(res.metaobjectUpdate, 'Could not save').metaobject), handle };
  }

  /** New login, made with the first enquiry. Fails if the email already has one. */
  async function create({ email, company, name, phone, password }) {
    const pw = checkNewPassword(password);
    if (await byEmail(email)) throw bad('This email already has a company login. Log in to see your enquiries.', 409, 'exists');
    const data = { email: normalEmail(email), company, name, phone, passwordHash: hashPassword(pw), disabled: false, createdAt: now().toISOString() };
    const res = await gql(
      `mutation AccountCreate($metaobject: MetaobjectCreateInput!) {
        metaobjectCreate(metaobject: $metaobject) { metaobject { id handle updatedAt fields { key value } } userErrors { field message } }
      }`,
      { metaobject: { type: ACCOUNT_TYPE, handle: accountHandle(email), fields: [{ key: 'data', value: JSON.stringify(data) }] } }
    );
    return parse(assertNoUserErrors(res.metaobjectCreate, 'Could not create your login').metaobject);
  }

  async function login({ email, password }) {
    const account = await byEmail(email);
    // Same message for unknown email and wrong password.
    if (!account || !checkPassword(password, account.passwordHash)) throw bad('Incorrect email or password.', 401, 'bad_login');
    if (account.disabled) throw bad('This login is turned off. Please message us on WhatsApp.', 403, 'disabled');
    return account;
  }

  /** The signed-in account for a session cookie, or null. */
  async function fromSession(token) {
    const s = readSession(token, secret, now().getTime());
    if (!s) return null;
    const account = await byHandle(s.h);
    if (!account || account.disabled || !safeEqual(s.t, pwTag(account.passwordHash))) return null;
    return account;
  }

  async function changePassword(account, { current, next }) {
    if (!checkPassword(current, account.passwordHash)) throw bad('Your current password is not right.', 401, 'bad_login');
    return save({ ...account, passwordHash: hashPassword(checkNewPassword(next)), passwordChangedAt: now().toISOString() });
  }

  async function resetWithToken({ token, password }) {
    const [handle, exp, sig] = String(token || '').split('.');
    const fail = () => bad('This link has expired or was already used. Ask us for a new one.', 400, 'bad_link');
    if (!handle || !exp || !sig || Number(exp) < now().getTime()) throw fail();
    const account = await byHandle(handle);
    if (!account || !safeEqual(sig, hmac(secret, `reset:${handle}.${exp}:${pwTag(account.passwordHash)}`))) throw fail();
    return save({ ...account, passwordHash: hashPassword(checkNewPassword(password)), disabled: false, passwordChangedAt: now().toISOString() });
  }

  async function list() {
    await ensureDefinition();
    const data = await gql(
      `query AccountList($type: String!) { metaobjects(type: $type, first: 250) { nodes { id handle updatedAt fields { key value } } } }`,
      { type: ACCOUNT_TYPE }
    );
    return data.metaobjects.nodes.map(parse);
  }

  /** Admin: a 7-day link the owner sends to a company that forgot its password. */
  async function adminResetLink({ email, origin }) {
    const account = await byEmail(email);
    if (!account) throw bad('This company has no login yet.', 404, 'not_found');
    const base = String(origin || env.VITE_SITE_URL || 'https://www.preetiandyou.com').replace(/\/+$/, '');
    return { url: `${base}/corporate/account?reset=${encodeURIComponent(resetToken(account, secret, now().getTime()))}`, days: RESET_DAYS };
  }

  async function adminSetDisabled({ email, disabled }) {
    const account = await byEmail(email);
    if (!account) throw bad('This company has no login yet.', 404, 'not_found');
    await save({ ...account, disabled: Boolean(disabled) });
    return { ok: true, disabled: Boolean(disabled) };
  }

  return { secret, create, login, fromSession, changePassword, resetWithToken, list, adminResetLink, adminSetDisabled, session: (a) => createSession(a, secret, now().getTime()) };
}
