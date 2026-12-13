#!/usr/bin/env node
/**
 * Runs after `vite build`. Writes crawlable HTML for search engines and AI
 * assistants that do not run JavaScript:
 *   dist/products/<handle>/index.html  title, meta, Product schema, readable content
 *   dist/shop, dist/faq, dist/about    the same for the main pages
 *   dist/sitemap.xml                   every public URL
 *   dist/llms.txt                      plain-text store summary with the product list
 * Products come from the Shopify Storefront API; if it cannot be reached, the
 * local src/data/new-products.json is used instead so the build never fails.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');

// Load .env for local builds; Vercel provides real environment variables.
for (const file of ['.env', '.env.local', '.env.production']) {
  const full = path.join(root, file);
  if (!fs.existsSync(full)) continue;
  for (const line of fs.readFileSync(full, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
}

const SITE = (process.env.VITE_SITE_URL || 'https://www.preetiandyou.com').replace(/\/$/, '');
const DOMAIN = (process.env.VITE_SHOPIFY_STORE_DOMAIN || '').trim();
const TOKEN = (process.env.VITE_SHOPIFY_STOREFRONT_TOKEN || '').trim();
const VERSION = (process.env.VITE_SHOPIFY_API_VERSION || '2025-10').trim();
const PHONE = '+91 73037 57736';

const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const abs = (p) => (/^https?:/.test(p) ? p : `${SITE}${p}`);
const clip = (text, n = 160) => {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1).replace(/\s+\S*$/, '')}…` : t;
};
const slug = (v) => String(v || '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

async function shopifyProducts() {
  if (!DOMAIN || !TOKEN) throw new Error('Shopify env not set');
  // The Storefront API returns at most 250 products per page, so follow the cursor.
  const query = `query All($after: String) { products(first: 250, after: $after) { edges { node {
    handle title description productType tags updatedAt availableForSale
    priceRange { minVariantPrice { amount currencyCode } }
    images(first: 6) { edges { node { url altText } } }
    variants(first: 1) { edges { node { sku } } }
  } } pageInfo { hasNextPage endCursor } } }`;
  const edges = [];
  let after = null;
  for (let page = 0; page < 20; page += 1) {
    const res = await fetch(`https://${DOMAIN}/api/${VERSION}/graphql.json`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Shopify-Storefront-Access-Token': TOKEN },
      body: JSON.stringify({ query, variables: { after } }),
    });
    const json = await res.json();
    if (!res.ok || json.errors) throw new Error(json.errors?.[0]?.message || `HTTP ${res.status}`);
    edges.push(...json.data.products.edges);
    if (!json.data.products.pageInfo.hasNextPage) break;
    after = json.data.products.pageInfo.endCursor;
  }
  return edges.map(({ node }) => ({
    tags: node.tags || [],
    handle: node.handle,
    title: node.title,
    description: node.description,
    productType: node.productType,
    price: Number(node.priceRange.minVariantPrice.amount),
    currency: node.priceRange.minVariantPrice.currencyCode,
    available: node.availableForSale,
    images: node.images.edges.map(({ node: img }) => img.url),
    sku: node.variants.edges[0]?.node.sku || node.handle,
    updatedAt: node.updatedAt,
  }));
}

function localProducts() {
  const data = JSON.parse(fs.readFileSync(path.join(root, 'src/data/new-products.json'), 'utf8'));
  return data.products.map((p) => ({
    handle: p.handle,
    title: p.title,
    description: p.description,
    productType: p.type,
    price: p.price,
    currency: 'INR',
    available: true,
    images: (p.src || []).map((_, i) => `/images/products/new/${p.handle}-${i + 1}.jpg`),
    sku: p.sku,
  }));
}

const FAQS = [
  ['What does Preeti & You sell?', 'Personalised gifts online in India: custom collage and wall photo frames, custom polaroid prints, gift hampers and trendy jewellery such as pendant necklaces, charm bracelets and earring sets.'],
  ['How much do gifts cost?', 'Gifts are pocket-friendly. The current price is shown on each product page and includes all taxes; delivery is always free.'],
  ['Is delivery free?', 'Yes. Delivery is free on every order across India, with no minimum order value.'],
  ['How long does delivery take?', 'Usually 4–7 business days anywhere in India. Personalised gifts may take 1–2 extra days to prepare.'],
  ['Can I personalise a gift?', `Yes. After ordering, send your photos, names or message on WhatsApp at ${PHONE} (DM ‘GIFT’). Personalised gifts come with 2 design options.`],
  ['Can I return or exchange a gift?', 'Items that are not personalised can be returned or exchanged within 14 days if unused and in original packaging. Personalised items are replaced if they arrive damaged.'],
];

function page(template, { url, title, description, image, type = 'website', schema = [], body }) {
  const head = [
    `<title data-static-seo>${esc(title)}</title>`,
    `<meta data-static-seo name="description" content="${esc(description)}" />`,
    `<link data-static-seo rel="canonical" href="${esc(abs(url))}" />`,
    `<meta data-static-seo property="og:type" content="${type}" />`,
    `<meta data-static-seo property="og:site_name" content="Preeti &amp; You" />`,
    `<meta data-static-seo property="og:title" content="${esc(title)}" />`,
    `<meta data-static-seo property="og:description" content="${esc(description)}" />`,
    `<meta data-static-seo property="og:url" content="${esc(abs(url))}" />`,
    `<meta data-static-seo property="og:image" content="${esc(abs(image || '/images/brand/og-image.png'))}" />`,
    `<meta data-static-seo name="twitter:card" content="summary_large_image" />`,
    ...schema.map((s) => `<script data-static-seo type="application/ld+json">${JSON.stringify(s).replace(/</g, '\\u003c')}</script>`),
  ].join('\n    ');
  let html = template.replace(/<!-- Default tags[\s\S]*?<meta data-static-seo name="twitter:card"[^>]*>/, head);
  // Readable content inside #root; React replaces it as soon as the app starts.
  return html.replace('<div id="root"></div>', `<div id="root"><div class="prerender">${body}</div></div>`);
}

function write(url, html) {
  const dir = path.join(dist, url.replace(/^\//, ''));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), html);
}

const productSchema = (p) => ({
  '@context': 'https://schema.org',
  '@type': 'Product',
  name: p.title,
  description: p.description || p.title,
  image: p.images.map(abs),
  sku: p.sku,
  brand: { '@type': 'Brand', name: 'Preeti & You' },
  category: p.productType || undefined,
  url: abs(`/products/${p.handle}`),
  offers: {
    '@type': 'Offer',
    url: abs(`/products/${p.handle}`),
    priceCurrency: p.currency || 'INR',
    price: Number(p.price).toFixed(2),
    availability: p.available ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    itemCondition: 'https://schema.org/NewCondition',
    shippingDetails: {
      '@type': 'OfferShippingDetails',
      shippingRate: { '@type': 'MonetaryAmount', value: '0', currency: 'INR' },
      shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'IN' },
    },
    hasMerchantReturnPolicy: {
      '@type': 'MerchantReturnPolicy',
      applicableCountry: 'IN',
      returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
      merchantReturnDays: 14,
    },
  },
});

const crumbs = (items) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, url], i) => ({ '@type': 'ListItem', position: i + 1, name, item: abs(url) })),
});

async function main() {
  const templatePath = path.join(dist, 'index.html');
  if (!fs.existsSync(templatePath)) throw new Error('Run vite build first: dist/index.html is missing');
  const template = fs.readFileSync(templatePath, 'utf8');

  let products;
  let source = 'shopify';
  try {
    products = await shopifyProducts();
  } catch (error) {
    console.warn(`prerender-seo: using local product data (${error.message})`);
    products = localProducts();
    source = 'local';
  }

  const rupees = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`;
  const card = (p) => `<li><a href="/products/${esc(p.handle)}">${esc(p.title)}</a> — ${rupees(p.price)}${p.productType ? ` · ${esc(p.productType)}` : ''}</li>`;

  for (const p of products) {
    const cat = slug(p.productType);
    const description = clip(`${p.title} at ${rupees(p.price)} with free delivery across India. ${p.description || ''}`);
    write(`/products/${p.handle}`, page(template, {
      url: `/products/${p.handle}`,
      title: `${p.title} – ${rupees(p.price)} | Preeti & You`,
      description,
      image: p.images[0],
      type: 'product',
      schema: [productSchema(p), crumbs([['Home', '/'], ['Shop', '/shop'], ...(cat ? [[p.productType, `/shop?category=${cat}`]] : []), [p.title, `/products/${p.handle}`]])],
      body: `<nav><a href="/">Home</a> › <a href="/shop">Shop</a></nav>
        <h1>${esc(p.title)}</h1>
        ${p.images[0] ? `<img src="${esc(p.images[0])}" alt="${esc(p.title)}" width="600" />` : ''}
        <p><b>Price:</b> ${rupees(p.price)} (inclusive of all taxes) · <b>Delivery:</b> free across India · ${p.available ? 'In stock' : 'Out of stock'}</p>
        <p>${esc(p.description || '')}</p>
        <p>Personalise or ask a question on WhatsApp: ${PHONE}.</p>`,
    }));
  }

  // Single items for Build Your Hamper are sold inside a hamper, not on /shop.
  const isItem = (p) => (p.tags || []).includes('hamper-item');
  const shopList = products.filter((p) => !isItem(p));
  const hamperItems = products.filter(isItem);

  write('/shop', page(template, {
    url: '/shop',
    title: 'Shop All Gifts Online – Free Delivery | Preeti & You',
    description: 'Shop personalised photo frames, polaroids, gift hampers and jewellery at Preeti & You. Free delivery on every order across India.',
    schema: [{ '@context': 'https://schema.org', '@type': 'ItemList', name: 'All gifts', itemListElement: shopList.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(`/products/${p.handle}`), name: p.title })) }],
    body: `<h1>Shop All Gifts</h1><ul>${shopList.map(card).join('')}</ul>`,
  }));

  write('/build-your-hamper', page(template, {
    url: '/build-your-hamper',
    title: 'Build Your Own Gift Hamper – Free Delivery | Preeti & You',
    description: 'Make your own gift hamper: pick a Birthday, Love, Sorry or Christmas box with fairy lights, then fill it with jewellery, jhumkas, hair accessories, beauty, chocolates and cards.',
    body: `<h1>Build Your Own Hamper</h1><p>Step 1: choose an occasion box (Birthday, Love &amp; Anniversary, Sorry, Christmas &amp; New Year). Step 2: add the gifts you like. We pack everything together with lights, a ribbon and your message. Free delivery across India.</p><ul>${hamperItems.map(card).join('')}</ul>`,
  }));

  write('/faq', page(template, {
    url: '/faq',
    title: 'Frequently Asked Questions | Preeti & You',
    description: 'Answers about Preeti & You gifts: prices, free delivery across India, delivery time, personalisation and returns.',
    schema: [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQS.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }],
    body: `<h1>Frequently Asked Questions</h1>${FAQS.map(([q, a]) => `<h2>${esc(q)}</h2><p>${esc(a)}</p>`).join('')}`,
  }));

  write('/about', page(template, {
    url: '/about',
    title: 'Our Story – About Preeti & You',
    description: 'Preeti & You is a Delhi NCR gift brand making personalised photo frames, polaroids, gift hampers and jewellery, delivered free across India.',
    body: `<h1>About Preeti &amp; You</h1><p>Preeti &amp; You is an online gift store from Delhi NCR. We make personalised photo frames, polaroids, gift hampers and jewellery, with free delivery across India. WhatsApp: ${PHONE}.</p>`,
  }));

  write('/artists', page(template, {
    url: '/artists',
    title: 'Our Artists · Become an Artist | Preeti & You',
    description: 'Meet the artists behind Preeti & You and join our artist family. Sell your handmade sketches, crochet, jewellery, paintings and personalised gifts across India.',
    body: '<h1>Our Dream Artist Family</h1><p>Sketch artists, crochet makers, jewellery designers and painters from across India create with Preeti &amp; You. Joining is free: send the artist form, upload your products after approval, and get paid on UPI.</p><p><a href="/artist">Become an Artist</a></p>',
  }));

  const today = new Date().toISOString().slice(0, 10);
  const categories = ['jewellery-accessories', 'photo-frames', 'personalised-gifts', 'gift-hampers', 'gifts-for-her', 'gifts-for-couples', 'friendship-gifts', 'birthday-gifts', 'anniversary-gifts', 'festive-gifts', 'under-299-gifts'];
  const urls = [
    ['/', '1.0', today], ['/shop', '0.9', today], ['/build-your-hamper', '0.8', today], ['/categories', '0.6', today], ['/faq', '0.6', today], ['/about', '0.5', today], ['/artists', '0.5', today], ['/contact', '0.5', today],
    ['/returns', '0.3', today], ['/terms', '0.2', today], ['/privacy', '0.2', today],
    ...categories.map((c) => [`/shop?category=${c}`, '0.7', today]),
    ...products.map((p) => [`/products/${p.handle}`, '0.8', (p.updatedAt || today).slice(0, 10)]),
  ];
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls.map(([u, priority, lastmod]) => {
    const product = products.find((p) => `/products/${p.handle}` === u);
    const imgs = product ? product.images.slice(0, 3).map((src) => `\n    <image:image><image:loc>${esc(abs(src))}</image:loc></image:image>`).join('') : '';
    return `  <url>\n    <loc>${esc(abs(u))}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <priority>${priority}</priority>${imgs}\n  </url>`;
  }).join('\n')}
</urlset>
`;
  fs.writeFileSync(path.join(dist, 'sitemap.xml'), sitemap);

  const llms = `# Preeti & You

> Preeti & You (preetiandyou.com) is an online gift store from Delhi NCR, India. It sells personalised photo frames, custom polaroid prints, gift hampers and trendy jewellery at pocket-friendly prices (taxes included), with free delivery on every order across India.

## Key facts
- Website: ${SITE}
- Based in: Delhi NCR, India. Ships across India.
- Prices: pocket-friendly, in INR, taxes included. Current prices are listed below and on each product page.
- Delivery: free on every order, usually 4–7 business days.
- Personalisation: send photos, names or a message on WhatsApp ${PHONE} (DM "GIFT"); 2 design options are shared before printing.
- Returns: items that are not personalised can be returned or exchanged within 14 days; damaged personalised items are replaced.
- Payment: secure online checkout powered by Shopify.
- Contact: WhatsApp ${PHONE}, email preetiandyou01@gmail.com, Instagram @preetiandyou.

## Products
${products.map((p) => `- [${p.title}](${abs(`/products/${p.handle}`)}): ${rupees(p.price)}${p.productType ? `, ${p.productType}` : ''}. ${clip(p.description, 180)}`).join('\n')}

## Pages
- [Shop all gifts](${abs('/shop')})
- [Jewellery](${abs('/shop?category=jewellery-accessories')})
- [Photo frames](${abs('/shop?category=photo-frames')})
- [Gift hampers](${abs('/shop?category=gift-hampers')})
- [FAQ](${abs('/faq')})
- [About](${abs('/about')})
- [Contact](${abs('/contact')})
`;
  fs.writeFileSync(path.join(dist, 'llms.txt'), llms);

  console.log(`prerender-seo: ${products.length} products from ${source}; wrote product pages, sitemap.xml and llms.txt`);
}

main().catch((error) => {
  console.error(`prerender-seo failed: ${error.message}`);
  process.exit(1);
});
