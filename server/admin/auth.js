// Admin sign-in for the business manager. Runs on the server (Vercel function).
// The password is never stored in code: it comes from environment variables
// (ADMIN_EMAIL + ADMIN_PASSWORD) set in Vercel. A signed, HttpOnly cookie keeps
// the owner signed in for 7 days.
import crypto from 'node:crypto';

export const COOKIE_NAME = 'pay_admin';
const SESSION_DAYS = 7;

// SHA-256 of "email::password" used by the old browser-only sign-in. Kept so the
// existing admin login keeps working until ADMIN_EMAIL / ADMIN_PASSWORD are set.
const LEGACY_CREDENTIAL_HASH = '0e791a2b4f5fdf7feb38ea4f99b1adc69b6e7cbf0f057bf4b8d20a0c20765cfa';

const sha256 = (text) => crypto.createHash('sha256').update(text).digest('hex');

function safeEqual(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

/** Secret used to sign the session cookie. Must be private (never a value shipped to the browser). */
export function sessionSecret(env = process.env) {
  return (
    env.ADMIN_SESSION_SECRET ||
    env.SHOPIFY_CLIENT_SECRET ||
    env.SHOPIFY_ADMIN_TOKEN ||
    (env.ADMIN_PASSWORD ? `pw:${env.ADMIN_PASSWORD}` : '')
  );
}

export function checkCredentials(email, password, env = process.env) {
  const e = String(email || '').trim().toLowerCase();
  const p = String(password || '');
  if (!e || !p) return false;
  if (env.ADMIN_PASSWORD) {
    const wantEmail = String(env.ADMIN_EMAIL || '').trim().toLowerCase();
    const emailOk = wantEmail ? safeEqual(e, wantEmail) : true;
    return emailOk && safeEqual(p, env.ADMIN_PASSWORD);
  }
  const want = env.ADMIN_CREDENTIAL_HASH || LEGACY_CREDENTIAL_HASH;
  return safeEqual(sha256(`${e}::${p}`), want);
}

const b64 = (s) => Buffer.from(s).toString('base64url');
const sign = (data, secret) => crypto.createHmac('sha256', secret).update(data).digest('base64url');

export function createSessionToken(secret, now = Date.now()) {
  const payload = b64(JSON.stringify({ v: 1, exp: now + SESSION_DAYS * 86400_000 }));
  return `${payload}.${sign(payload, secret)}`;
}

export function verifySessionToken(token, secret, now = Date.now()) {
  if (!token || !secret) return false;
  const [payload, sig] = String(token).split('.');
  if (!payload || !sig || !safeEqual(sig, sign(payload, secret))) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return typeof data.exp === 'number' && data.exp > now;
  } catch {
    return false;
  }
}

export function readCookie(header, name = COOKIE_NAME) {
  for (const part of String(header || '').split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) return decodeURIComponent(rest.join('='));
  }
  return '';
}

export function sessionCookie(token, { secure }) {
  const attrs = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/api/admin',
    'HttpOnly',
    'SameSite=Strict',
    `Max-Age=${SESSION_DAYS * 86400}`,
  ];
  if (secure) attrs.push('Secure');
  return attrs.join('; ');
}

export function clearCookie({ secure }) {
  return `${COOKIE_NAME}=; Path=/api/admin; HttpOnly; SameSite=Strict; Max-Age=0${secure ? '; Secure' : ''}`;
}
