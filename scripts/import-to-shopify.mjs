#!/usr/bin/env node
/**
 * Import the migrated Greyoca catalogue into Shopify using the Admin REST API.
 *
 * SERVER-SIDE ONLY. Reads .admin.env (gitignored). Never import this file from src/.
 *
 * Required Admin API scopes on the app:
 *   read_products, write_products
 *
 * The app in the Dev Dashboard has no copyable shpat_ token. When
 * SHOPIFY_CLIENT_ID / SHOPIFY_CLIENT_SECRET are present, the script exchanges
 * them for a short-lived token via the client credentials grant (app and store
 * must be in the same Shopify organisation and the app must be installed).
 * A static SHOPIFY_ADMIN_TOKEN is used as a fallback.
 *
 * Usage:  node scripts/import-to-shopify.mjs [--file src/data/new-products.json] [--limit 5] [--skip-images]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function readEnv(file) {
  const full = path.join(root, file);
  if (!fs.existsSync(full)) throw new Error(`Missing ${file}`);
  const out = {};
  for (const line of fs.readFileSync(full, 'utf8').split('\n')) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (match) out[match[1]] = match[2].replace(/^['"]|['"]$/g, '');
  }
  return out;
}

const env = readEnv('.admin.env');
const version = env.SHOPIFY_ADMIN_API_VERSION || '2025-10';
const domain = (env.SHOPIFY_STORE_DOMAIN || '').replace(/^https?:\/\//, '').replace(/\/+$/, '');
if (!domain) throw new Error('SHOPIFY_STORE_DOMAIN is required in .admin.env');

async function getAdminToken() {
  const { SHOPIFY_CLIENT_ID: clientId, SHOPIFY_CLIENT_SECRET: clientSecret } = env;
  if (clientId && clientSecret) {
    const response = await fetch(`https://${domain}/admin/oauth/access_token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: clientId,
        client_secret: clientSecret,
      }),
    });
    const text = await response.text();
    let data;
    try { data = JSON.parse(text); } catch { data = { raw: text.slice(0, 300) }; }
    if (!response.ok || !data.access_token) {
      throw new Error(`Token exchange failed (${response.status}): ${JSON.stringify(data).slice(0, 400)}`);
    }
    const scopes = String(data.scope || '').split(/[,\s]+/).filter(Boolean);
    const required = ['read_products', 'write_products'].filter((s) => scopes.includes(s));
    console.log(
      `Token acquired via client credentials (${scopes.length} scopes, ` +
      `product scopes: ${required.join(', ') || 'none'})`
    );
    return data.access_token;
  }
  if (env.SHOPIFY_ADMIN_TOKEN) return env.SHOPIFY_ADMIN_TOKEN;
  throw new Error('Add SHOPIFY_CLIENT_ID + SHOPIFY_CLIENT_SECRET (or SHOPIFY_ADMIN_TOKEN) to .admin.env');
}

const token = await getAdminToken();

const args = process.argv.slice(2);
const limitArg = args.indexOf('--limit');
const limit = limitArg >= 0 ? Number(args[limitArg + 1]) : Infinity;
const skipImages = args.includes('--skip-images');

const fileArg = args.indexOf('--file');
const dataFile = fileArg >= 0 ? args[fileArg + 1] : 'src/data/seed.json';
const seed = JSON.parse(fs.readFileSync(path.join(root, dataFile), 'utf8'));
// Products with a "src" list use the resized photos in public/images/products/new/.
for (const product of seed.products) {
  if (!product.images && product.src) {
    product.images = product.src.map((_, i) => `/images/products/new/${product.handle}-${i + 1}.jpg`);
  }
}

const api = async (resource, options = {}) => {
  const url = `https://${domain}/admin/api/${version}/${resource}`;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    let response;
    let text;
    try {
      response = await fetch(url, {
        method: options.method || 'GET',
        headers: {
          'X-Shopify-Access-Token': token,
          'Content-Type': 'application/json',
        },
        body: options.body ? JSON.stringify(options.body) : undefined,
      });
      text = await response.text();
    } catch (error) {
      if (attempt === 7) throw error;
      const wait = (attempt + 1) * 1500;
      console.log(`  network error (${error.cause?.code || error.message}), retrying in ${wait / 1000}s…`);
      await new Promise((resolve) => setTimeout(resolve, wait));
      continue;
    }
    let data;
    try { data = JSON.parse(text); } catch { data = { raw: text.slice(0, 300) }; }

    if (response.status === 429) {
      const wait = Number(response.headers.get('retry-after') || 2) * 1000 + 250;
      console.log(`  rate limited, waiting ${wait / 1000}s…`);
      await new Promise((resolve) => setTimeout(resolve, wait));
      continue;
    }
    return { ok: response.ok, status: response.status, data };
  }
  throw new Error(`Rate limit retries exhausted for ${resource}`);
};

const imagePayload = (image) => {
  const file = path.join(root, 'public', image.replace(/^\/+/, ''));
  if (!fs.existsSync(file)) return null;
  const base64 = fs.readFileSync(file).toString('base64');
  const name = path.basename(file).replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
  return { attachment: base64, alt: name };
};

const products = seed.products.slice(0, limit);
let created = 0;
let skipped = 0;
let failed = 0;

console.log(`Importing ${products.length} products into ${domain} (images: ${skipImages ? 'off' : 'on'})`);

for (const [index, product] of products.entries()) {
  const existing = await api(`products.json?handle=${encodeURIComponent(product.handle)}&fields=id,handle`);
  if (existing.ok && existing.data.products?.length) {
    skipped += 1;
    console.log(`[${index + 1}/${products.length}] skip ${product.handle} (already exists)`);
    continue;
  }

  const sizes = product.sizes?.length ? product.sizes : ['Free'];
  const tags = [
    product.gender, product.type, product.design, product.fit,
    ...(product.homepageSection || '').split(',').map((s) => s.trim()),
    ...(product.categoryIds || [product.categoryId]).filter(Boolean)
      .map((id) => `cat-${seed.categories.find((c) => c.id === id)?.slug || id}`),
  ].filter(Boolean);

  const variants = sizes.map((size) => {
    const suffix = sizes.length > 1 ? `-${String(size).toLowerCase().replace(/[^a-z0-9]+/g, '-')}` : '';
    return {
      option1: size,
      price: product.price,
      compare_at_price: product.compareAtPrice || null,
      sku: `${product.sku || ''}${suffix}`,
      inventory_management: 'shopify',
      inventory_policy: 'deny',
      inventory_quantity: Math.max(0, Number(product.stock) || 0),
      fulfillment_service: 'manual',
      requires_shipping: true,
      taxable: true,
    };
  });

  const images = skipImages ? [] : (product.images || []).map(imagePayload).filter(Boolean);
  const payload = {
    product: {
      title: product.title,
      handle: product.handle,
      body_html: product.description || '',
      vendor: product.brand || 'Preeti & You',
      product_type: product.type || '',
      tags: [...new Set(tags)].join(', '),
      status: 'active',
      published: true,
      variants,
      images,
    },
  };

  const result = await api('products.json', { method: 'POST', body: payload });
  if (result.ok) {
    created += 1;
    console.log(`[${index + 1}/${products.length}] created ${product.handle} (${variants.length} variants, ${images.length} images)`);
  } else {
    failed += 1;
    console.error(`[${index + 1}/${products.length}] FAILED ${product.handle}: ${result.status} ${JSON.stringify(result.data).slice(0, 300)}`);
  }
}

console.log(`\nDone: ${created} created, ${skipped} skipped, ${failed} failed`);
