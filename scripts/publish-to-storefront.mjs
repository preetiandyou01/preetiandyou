#!/usr/bin/env node
/**
 * Publish all products to the Headless storefront channel so the Storefront API
 * can see them. SERVER-SIDE ONLY: reads .admin.env (gitignored).
 *
 * Run after scripts/import-to-shopify.mjs.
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
const domain = (env.SHOPIFY_STORE_DOMAIN || '').replace(/^https?:\/\//, '').replace(/\/+$/, '');
const version = env.SHOPIFY_ADMIN_API_VERSION || '2025-10';
if (!domain) throw new Error('SHOPIFY_STORE_DOMAIN is required in .admin.env');

async function getToken() {
  if (env.SHOPIFY_CLIENT_ID && env.SHOPIFY_CLIENT_SECRET) {
    const response = await fetch(`https://${domain}/admin/oauth/access_token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: env.SHOPIFY_CLIENT_ID,
        client_secret: env.SHOPIFY_CLIENT_SECRET,
      }),
    });
    const data = await response.json();
    if (!response.ok || !data.access_token) throw new Error(`Token exchange failed: ${JSON.stringify(data)}`);
    return data.access_token;
  }
  if (env.SHOPIFY_ADMIN_TOKEN) return env.SHOPIFY_ADMIN_TOKEN;
  throw new Error('Add client credentials or SHOPIFY_ADMIN_TOKEN to .admin.env');
}
const token = await getToken();

async function graphql(query, variables = {}) {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    try {
      const response = await fetch(`https://${domain}/admin/api/${version}/graphql.json`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': token },
        body: JSON.stringify({ query, variables }),
      });
      const data = await response.json();
      if (data.errors?.length) throw new Error(data.errors[0].message);
      return data.data;
    } catch (error) {
      if (attempt === 7 || /Field |Access denied|syntax/i.test(error.message)) throw error;
      const wait = (attempt + 1) * 1500;
      console.log(`  retrying in ${wait / 1000}s (${error.cause?.code || error.message})…`);
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
  }
}

const publications = await graphql('{ publications(first: 50) { edges { node { id name } } } }');
const list = publications.publications.edges.map((e) => e.node);
const publication = list.find((p) => p.id === env.SHOPIFY_PUBLICATION_ID)
  || list.find((p) => /headless|storefront/i.test(p.name));
if (!publication) throw new Error(`No Headless publication found. Available: ${list.map((p) => `${p.name}=${p.id}`).join(', ')}`);
console.log(`Publishing to ${publication.name} (${publication.id})`);

const ids = [];
let cursor = null;
do {
  const data = await graphql(
    `query Products($after: String) { products(first: 100, after: $after) { edges { node { id } } pageInfo { hasNextPage endCursor } } }`,
    { after: cursor }
  );
  ids.push(...data.products.edges.map((e) => e.node.id));
  cursor = data.products.pageInfo.hasNextPage ? data.products.endCursor : null;
} while (cursor);

console.log(`Publishing ${ids.length} products…`);
let done = 0;
let failed = 0;
for (const [index, id] of ids.entries()) {
  const data = await graphql(
    `mutation Publish($id: ID!, $input: [PublicationInput!]!) {
      publishablePublish(id: $id, input: $input) { userErrors { field message } }
    }`,
    { id, input: [{ publicationId: publication.id }] }
  );
  const errors = data.publishablePublish?.userErrors || [];
  if (errors.length) {
    failed += 1;
    console.error(`[${index + 1}/${ids.length}] FAILED ${id}: ${errors[0].message}`);
  } else {
    done += 1;
  }
}
console.log(`\nDone: ${done} published, ${failed} failed`);
