// Small Shopify Admin GraphQL client for the business manager (server only).
// Credentials come from environment variables, never from code:
//   SHOPIFY_CLIENT_ID + SHOPIFY_CLIENT_SECRET  (Dev Dashboard app, recommended)
//   or SHOPIFY_ADMIN_TOKEN                     (older custom app token)
// Store domain: SHOPIFY_STORE_DOMAIN (falls back to VITE_SHOPIFY_STORE_DOMAIN).

export const ADMIN_API_VERSION_DEFAULT = '2026-10';

export class ShopifyError extends Error {
  constructor(message, { status = 502, code = 'shopify_error' } = {}) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function storeDomain(env = process.env) {
  return String(env.SHOPIFY_STORE_DOMAIN || env.VITE_SHOPIFY_STORE_DOMAIN || '')
    .replace(/^https?:\/\//, '')
    .replace(/\/+$/, '');
}

export function isShopifyAdminConfigured(env = process.env) {
  return Boolean(storeDomain(env) && (env.SHOPIFY_ADMIN_TOKEN || (env.SHOPIFY_CLIENT_ID && env.SHOPIFY_CLIENT_SECRET)));
}

let cachedToken = null; // { token, expiresAt, key }

async function accessToken(env, fetchImpl) {
  if (env.SHOPIFY_ADMIN_TOKEN) return env.SHOPIFY_ADMIN_TOKEN;
  const domain = storeDomain(env);
  const key = `${domain}:${env.SHOPIFY_CLIENT_ID}`;
  if (cachedToken && cachedToken.key === key && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.token;
  const response = await fetchImpl(`https://${domain}/admin/oauth/access_token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: env.SHOPIFY_CLIENT_ID,
      client_secret: env.SHOPIFY_CLIENT_SECRET,
    }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.access_token) {
    throw new ShopifyError(
      'Shopify did not accept the app keys. Check SHOPIFY_CLIENT_ID / SHOPIFY_CLIENT_SECRET in Vercel and that the app is installed on the store.',
      { code: 'shopify_auth' }
    );
  }
  cachedToken = { token: data.access_token, expiresAt: Date.now() + (Number(data.expires_in) || 3600) * 1000, key };
  return data.access_token;
}

export function resetTokenCache() {
  cachedToken = null;
}

/** Run one Admin GraphQL operation. Throws ShopifyError on HTTP or GraphQL errors. */
export async function adminGraphql(query, variables = {}, { env = process.env, fetchImpl = fetch } = {}) {
  if (!isShopifyAdminConfigured(env)) {
    throw new ShopifyError('Shopify is not connected yet. Add the Shopify app keys in Vercel (see the setup guide).', {
      status: 503,
      code: 'setup_required',
    });
  }
  const domain = storeDomain(env);
  const version = env.SHOPIFY_ADMIN_API_VERSION || ADMIN_API_VERSION_DEFAULT;
  const token = await accessToken(env, fetchImpl);
  const response = await fetchImpl(`https://${domain}/admin/api/${version}/graphql.json`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': token },
    body: JSON.stringify({ query, variables }),
  });
  if (response.status === 401 || response.status === 403) {
    resetTokenCache();
    throw new ShopifyError('Shopify refused access. Check the app permissions (scopes) in the setup guide.', { code: 'shopify_auth' });
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new ShopifyError(`Shopify request failed (${response.status}). Try again.`);
  if (data.errors?.length) {
    const msg = data.errors.map((e) => e.message).join('; ');
    const denied = /access denied|scope|not approved/i.test(msg);
    throw new ShopifyError(denied ? `Missing Shopify permission: ${msg}` : msg, { code: denied ? 'missing_scope' : 'shopify_error' });
  }
  return data.data;
}

/** Throw if a mutation payload has userErrors. */
export function assertNoUserErrors(payload, label) {
  const errors = payload?.userErrors || payload?.orderCancelUserErrors || [];
  if (errors.length) throw new ShopifyError(`${label}: ${errors.map((e) => e.message).join('; ')}`, { status: 400, code: 'user_error' });
  return payload;
}
