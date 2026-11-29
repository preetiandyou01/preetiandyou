#!/usr/bin/env node
/**
 * Export the demo catalogue (src/data/seed.json) to Shopify Admin product CSV.
 *
 * Usage:
 *   node scripts/export-shopify-csv.mjs --base-url https://your-public-storefront.com
 *
 * The base URL is used to build absolute image URLs. Shopify downloads images
 * from these URLs at import time, so they must be publicly reachable. If you
 * have not deployed the React site yet, upload public/images/products to a CDN
 * or temporary public host first.
 *
 * Outputs:
 *   exports/shopify-products.csv   - import at Shopify admin > Products > Import
 *   exports/shopify-collections.csv - reference for creating tag-based smart collections
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const seed = JSON.parse(fs.readFileSync(path.join(root, 'src/data/seed.json'), 'utf8'));

const args = process.argv.slice(2);
const baseIndex = args.findIndex((a) => a === '--base-url' || a.startsWith('--base-url='));
let baseUrl = '';
if (baseIndex >= 0) {
  const arg = args[baseIndex];
  baseUrl = arg.includes('=') ? arg.split('=').slice(1).join('=') : (args[baseIndex + 1] || '');
}

if (!baseUrl) {
  const envPath = path.join(root, '.env');
  if (fs.existsSync(envPath)) {
    const match = fs.readFileSync(envPath, 'utf8').match(/^\s*VITE_SITE_URL\s*=\s*(.+)$/m);
    if (match) baseUrl = match[1].trim().replace(/^['"]|['"]$/g, '');
  }
}
baseUrl = (baseUrl || 'http://localhost:5173').replace(/\/+$/, '');

if (baseUrl.includes('localhost') || baseUrl.includes('127.0.0.1')) {
  console.warn('\n⚠️  Image URLs point at localhost. Shopify cannot fetch these. Re-run with --base-url https://… or upload the images first.\n');
}

const absoluteImage = (image) => {
  if (!image) return '';
  return /^https?:\/\//i.test(image) ? image : `${baseUrl}${image.startsWith('/') ? '' : '/'}${image}`;
};

/** Minimal RFC 4180 writer: quote everything, double embedded quotes. */
const cell = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;
const row = (values) => values.map(cell).join(',');

const categorySlugById = new Map(seed.categories.map((c) => [c.id, c.slug]));

const PRODUCT_HEADERS = [
  'Handle', 'Title', 'Body (HTML)', 'Vendor', 'Type', 'Tags', 'Published',
  'Option1 Name', 'Option1 Value', 'Option2 Name', 'Option2 Value',
  'Variant SKU', 'Variant Grams', 'Variant Inventory Tracker', 'Variant Inventory Qty',
  'Variant Inventory Policy', 'Variant Fulfillment Service', 'Variant Price',
  'Variant Compare At Price', 'Variant Requires Shipping', 'Variant Taxable',
  'Variant Barcode', 'Image Src', 'Image Position', 'Image Alt Text',
  'SEO Title', 'SEO Description', 'Status',
];

const lines = [row(PRODUCT_HEADERS)];
let variantCount = 0;
let imageRowCount = 0;

for (const product of seed.products) {
  const sizes = product.sizes?.length ? product.sizes : ['Free'];
  const tags = [
    product.gender, product.type, product.design, product.fit,
    ...(product.homepageSection || '').split(',').map((s) => s.trim()),
    ...(product.categoryIds || [product.categoryId]).filter(Boolean).map((id) => `cat-${categorySlugById.get(id) || id}`),
  ].filter(Boolean);
  // Shopify CSV tags are a single quoted, comma-separated field.
  const tagField = tags.join(', ');

  const body = (product.description || '').replace(/\r/g, '');

  sizes.forEach((size, index) => {
    const suffix = sizes.length > 1 ? `-${String(size).toLowerCase().replace(/[^a-z0-9]+/g, '-')}` : '';
    const values = [
      product.handle,
      product.title,
      body,
      product.brand || 'Greyoca',
      product.type || '',
      tagField,
      'TRUE',
      'Size', size,
      'Colour', product.color || '',
      `${product.sku || ''}${suffix}`,
      0,
      'shopify',
      Math.max(0, Number(product.stock) || 0),
      'deny',
      'manual',
      product.price,
      product.compareAtPrice || '',
      'TRUE',
      'TRUE',
      product.sku || '',
      index === 0 ? absoluteImage(product.images?.[0]) : '',
      index === 0 ? 1 : '',
      index === 0 ? product.title : '',
      product.title,
      (product.description || '').replace(/\s+/g, ' ').slice(0, 150),
      'active',
    ];
    lines.push(row(values));
    variantCount += 1;
  });

  // Additional images use rows with the same handle and no variant data.
  (product.images || []).slice(1).forEach((image, index) => {
    const values = Array(PRODUCT_HEADERS.length).fill('');
    values[0] = product.handle;
    values[22] = absoluteImage(image);
    values[23] = index + 2;
    values[24] = `${product.title} - view ${index + 2}`;
    lines.push(row(values));
    imageRowCount += 1;
  });
}

const exportsDir = path.join(root, 'exports');
fs.mkdirSync(exportsDir, { recursive: true });
const productsPath = path.join(exportsDir, 'shopify-products.csv');
fs.writeFileSync(productsPath, `${lines.join('\n')}\n`, 'utf8');

// Smart-collection reference. Create each in Shopify admin with rule:
// "Product tag is cat-<slug>" (or the section tag for merchandising collections).
const collectionRows = [row(['Handle', 'Title', 'Description', 'Smart Collection Rule', 'Sort Order'])];
for (const category of seed.categories) {
  const count = seed.products.filter((p) =>
    (p.categoryIds || [p.categoryId]).includes(category.id)
  ).length;
  if (!count) continue;
  collectionRows.push(row([
    category.slug,
    category.name,
    `${count} products migrated from Greyoca`,
    `Product tag is cat-${category.slug}`,
    'best-selling',
  ]));
}
const collectionsPath = path.join(exportsDir, 'shopify-collections.csv');
fs.writeFileSync(collectionsPath, `${collectionRows.join('\n')}\n`, 'utf8');

console.log(`Wrote ${productsPath}`);
console.log(`  ${seed.products.length} products, ${variantCount} variants, ${imageRowCount} extra image rows`);
console.log(`Wrote ${collectionsPath}`);
console.log(`  ${collectionRows.length - 1} suggested smart collections`);
console.log(`Image base URL: ${baseUrl}`);
