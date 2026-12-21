#!/usr/bin/env node
/**
 * Runs after `vite build`. Writes crawlable HTML for search engines and AI
 * assistants that do not run JavaScript:
 *   dist/index.html                    the home page, with real content
 *   dist/app.html                      neutral shell for every other app route (vercel.json)
 *   dist/products/<handle>/index.html  title, meta, Product + FAQ schema, readable content
 *   dist/<page>/index.html             shop, gift pages, guides, blog posts, info and policy pages
 *   dist/sitemap.xml                   every public URL
 *   dist/llms.txt, dist/llms-full.txt  plain-text store summary and full answers for AI assistants
 * Products come from the Shopify Storefront API; if it cannot be reached, the
 * local src/data/new-products.json is used instead so the build never fails.
 * Schema and store facts come from src/lib/structuredData.js, the same module
 * the React app uses, so both always agree.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LANDING_PAGES, PAGE_BY_PATH, PAGE_GROUPS, productsForLanding, occasionDateLine, pageFaqs, isGiftProduct } from '../src/data/landingPages.js';
import { GUIDES, GUIDE_AUTHOR } from '../src/data/guides.js';
import { categoryPagePath } from '../src/data/giftPages.js';
import { placeSchema, localDeliveryLine } from '../src/data/localPages.js';
import {
  SITE as STORE, STORE_ID, INDEX_ROBOTS, STORE_FAQS, absoluteUrl as abs, clipText as clip,
  breadcrumbSchema, faqSchema, itemListSchema, productSchema, productFaqs, webPageSchema, localServiceSchema,
  blogPostingSchema, blogListSchema, BLOG_DESCRIPTION, corporateServiceSchema,
} from '../src/lib/structuredData.js';
import { KITS_PAGE } from '../src/data/corporate.js';
import { createContentStore } from '../server/admin/content.js';
import { isShopifyAdminConfigured } from '../server/admin/shopify.js';
import { sanitizeHtml, htmlToText } from '../server/admin/sanitize.js';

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

// Always the real domain (see structuredData.js), never VITE_SITE_URL.
const SITE = STORE.url;
const DOMAIN = (process.env.VITE_SHOPIFY_STORE_DOMAIN || '').trim();
const TOKEN = (process.env.VITE_SHOPIFY_STOREFRONT_TOKEN || '').trim();
const VERSION = (process.env.VITE_SHOPIFY_API_VERSION || '2025-10').trim();
const PHONE = STORE.phone;

const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// Same rule as slugify() in src/lib/format.js, so category slugs match the app.
const slug = (v) => String(v || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const crumbs = (items) => breadcrumbSchema(items.map(([name, p]) => ({ name, path: p })));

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
    imageAlts: node.images.edges.map(({ node: img }) => img.altText || ''),
    sku: node.variants.edges[0]?.node.sku || node.handle,
    updatedAt: node.updatedAt,
  }));
}

/** Published blog posts from Shopify (written in Admin > Blog). Empty when the admin keys are not set. */
async function blogPosts() {
  if (!isShopifyAdminConfigured(process.env)) return { posts: [], note: 'admin keys not set' };
  const store = createContentStore({ env: process.env });
  const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('timed out')), 20_000));
  const posts = await Promise.race([store.publicPosts(), timeout]);
  return { posts, note: 'shopify' };
}

function localProducts() {
  const data = JSON.parse(fs.readFileSync(path.join(root, 'src/data/new-products.json'), 'utf8'));
  return data.products.map((p) => ({
    tags: p.tags || [],
    handle: p.handle,
    title: p.title,
    description: p.description,
    productType: p.type,
    price: p.price,
    currency: 'INR',
    available: true,
    images: (p.src || []).map((_, i) => `/images/products/new/${p.handle}-${i + 1}.jpg`),
    imageAlts: [],
    sku: p.sku,
  }));
}

const FAQS = [
  ...STORE_FAQS,
  ['Can I cancel my order?', `You can cancel an order before it is customised or shipped. Message us on WhatsApp (${PHONE}) with your order number.`],
];

/** Fills the template's head and #root for one URL. */
function page(template, { url, title, description, image, imageAlt, type = 'website', pageType, schema = [], body, product }) {
  const text = clip(description, 160);
  const img = abs(image || STORE.ogImage);
  const ld = [webPageSchema({ path: url, title, description: text, type: pageType, image }), ...schema].filter(Boolean);
  const head = [
    `<title data-static-seo>${esc(title)}</title>`,
    `<meta data-static-seo name="description" content="${esc(text)}" />`,
    `<meta data-static-seo name="robots" content="${INDEX_ROBOTS}" />`,
    `<link data-static-seo rel="canonical" href="${esc(abs(url))}" />`,
    `<meta data-static-seo property="og:type" content="${type}" />`,
    `<meta data-static-seo property="og:site_name" content="Preeti &amp; You" />`,
    `<meta data-static-seo property="og:locale" content="${STORE.locale}" />`,
    `<meta data-static-seo property="og:title" content="${esc(title)}" />`,
    `<meta data-static-seo property="og:description" content="${esc(text)}" />`,
    `<meta data-static-seo property="og:url" content="${esc(abs(url))}" />`,
    `<meta data-static-seo property="og:image" content="${esc(img)}" />`,
    `<meta data-static-seo property="og:image:alt" content="${esc(imageAlt || title)}" />`,
    ...(product ? [
      `<meta data-static-seo property="product:price:amount" content="${Number(product.price).toFixed(2)}" />`,
      `<meta data-static-seo property="product:price:currency" content="${esc(product.currency || 'INR')}" />`,
      `<meta data-static-seo property="product:availability" content="${product.available === false ? 'out of stock' : 'in stock'}" />`,
    ] : []),
    `<meta data-static-seo name="twitter:title" content="${esc(title)}" />`,
    `<meta data-static-seo name="twitter:description" content="${esc(text)}" />`,
    `<meta data-static-seo name="twitter:image" content="${esc(img)}" />`,
    `<meta data-static-seo name="twitter:card" content="summary_large_image" />`,
    ...ld.map((s) => `<script data-static-seo type="application/ld+json">${JSON.stringify(s).replace(/</g, '\\u003c')}</script>`),
  ].join('\n    ');
  const html = template.replace(/<!-- Default tags[\s\S]*?<meta data-static-seo name="twitter:card"[^>]*>/, head);
  // Readable content inside #root; React replaces it as soon as the app starts.
  return html.replace('<div id="root"></div>', `<div id="root"><div class="prerender">${body}</div></div>`);
}

function write(url, html) {
  const dir = path.join(dist, url.replace(/^\//, ''));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), html);
}

async function main() {
  const templatePath = path.join(dist, 'index.html');
  if (!fs.existsSync(templatePath)) throw new Error('Run vite build first: dist/index.html is missing');
  const template = fs.readFileSync(templatePath, 'utf8');
  if (!/<!-- Default tags[\s\S]*?data-static-seo name="twitter:card"/.test(template)) {
    throw new Error('index.html default SEO block not found; prerendered pages would keep the home page tags');
  }

  // Every route without its own file (cart, account, a product added after this build …)
  // gets this shell: same app, no canonical, so it never claims to be the home page.
  fs.writeFileSync(
    path.join(dist, 'app.html'),
    template.replace(/\s*<link data-static-seo rel="canonical"[^>]*>/, '').replace(/\s*<meta data-static-seo property="og:url"[^>]*>/, ''),
  );

  let products;
  let source = 'shopify';
  try {
    products = await shopifyProducts();
  } catch (error) {
    console.warn(`prerender-seo: using local product data (${error.message})`);
    products = localProducts();
    source = 'local';
  }

  let posts = [];
  try {
    const result = await blogPosts();
    posts = result.posts;
    if (!posts.length) console.log(`prerender-seo: no blog posts (${result.note})`);
  } catch (error) {
    console.warn(`prerender-seo: blog posts skipped (${error.message})`);
  }

  const rupees = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`;
  const card = (p) => `<li><a href="/products/${esc(p.handle)}">${esc(p.title)}</a> — ${rupees(p.price)}${p.productType ? ` · ${esc(p.productType)}` : ''}</li>`;
  const faqHtml = (faqs, heading = 'Frequently asked questions') => `<h2>${esc(heading)}</h2>${faqs.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join('')}`;
  const nameOf = (u) => PAGE_BY_PATH[u]?.name || GUIDES.find((g) => `/guides/${g.slug}` === u)?.title || (u === '/build-your-hamper' ? 'Build your own hamper' : u);
  const linkList = (paths) => `<ul>${paths.map((u) => `<li><a href="${esc(u)}">${esc(nameOf(u))}</a></li>`).join('')}</ul>`;
  const categoryPath = (p) => {
    const c = slug(p.productType);
    return c ? (categoryPagePath(c) || `/shop?category=${c}`) : '/shop';
  };
  const keyFacts = `<ul>
        <li>Free delivery across India on orders of ₹500+, usually in 4–7 business days.</li>
        <li>Prices include all taxes. Secure checkout by Shopify.</li>
        <li>Personalised gifts: send photos or names on WhatsApp ${PHONE}; 2 design options before printing.</li>
        <li>Returns within 14 days on items that are not personalised.</li>
      </ul>`;

  // Single items for Build Your Hamper are sold inside a hamper, not on /shop.
  const isItem = (p) => (p.tags || []).includes('hamper-item');
  const shopList = products.filter((p) => !isItem(p));
  const hamperItems = products.filter(isItem);
  const giftList = products.filter(isGiftProduct);
  const liveGifts = giftList.filter((p) => p.available !== false && p.price > 0);

  /* ---- Products ---- */
  for (const p of products) {
    const catPath = categoryPath(p);
    const price = rupees(p.price);
    const faqs = productFaqs(p, price);
    const related = giftList.filter((o) => o.handle !== p.handle && o.productType === p.productType && o.available !== false).slice(0, 6);
    const description = clip(`${p.title} at ${price} with free delivery across India. ${p.description || ''}`);
    write(`/products/${p.handle}`, page(template, {
      url: `/products/${p.handle}`,
      title: `${p.title} – ${price} | Preeti & You`,
      description,
      image: p.images[0],
      imageAlt: p.imageAlts?.[0] || p.title,
      type: 'product',
      pageType: 'ItemPage',
      product: p,
      schema: [
        productSchema(p),
        crumbs([['Home', '/'], ['Shop', '/shop'], ...(p.productType ? [[p.productType, catPath]] : []), [p.title, `/products/${p.handle}`]]),
        faqSchema(faqs),
      ],
      body: `<nav aria-label="Breadcrumb"><a href="/">Home</a> › <a href="/shop">Shop</a>${p.productType ? ` › <a href="${esc(catPath)}">${esc(p.productType)}</a>` : ''}</nav>
        <h1>${esc(p.title)}</h1>
        ${p.images.slice(0, 3).map((src, i) => `<img src="${esc(src)}" alt="${esc(p.imageAlts?.[i] || `${p.title}${i ? ` – photo ${i + 1}` : ''}`)}" width="600" loading="lazy" />`).join('')}
        <dl>
          <dt>Price</dt><dd>${price} (inclusive of all taxes)</dd>
          <dt>Delivery</dt><dd>Free across India, usually 4–7 business days</dd>
          <dt>Availability</dt><dd>${p.available === false ? 'Out of stock' : 'In stock'}</dd>
          ${p.productType ? `<dt>Category</dt><dd><a href="${esc(catPath)}">${esc(p.productType)}</a></dd>` : ''}
          <dt>Sold by</dt><dd>Preeti &amp; You, Delhi NCR</dd>
        </dl>
        <h2>About this gift</h2>
        ${String(p.description || '').split(/\n{2,}/).map((t) => `<p>${esc(t.trim())}</p>`).join('')}
        ${faqHtml(faqs, 'Questions about this gift')}
        ${related.length ? `<h2>You may also like</h2><ul>${related.map(card).join('')}</ul>` : ''}
        <p>Ask a question or personalise on WhatsApp: ${PHONE}.</p>`,
    }));
  }

  /* ---- Home ---- */
  const collections = LANDING_PAGES.filter((lp) => lp.kind === 'collection');
  write('/', page(template, {
    url: '/',
    title: 'Preeti & You — Personalised Gifts, Photo Frames, Hampers & Jewellery',
    description: 'Shop personalised gifts online at Preeti & You: custom photo frames, polaroids, gift hampers and jewellery with free delivery across India on orders of ₹500+.',
    pageType: 'WebPage',
    schema: [faqSchema(STORE_FAQS.slice(0, 6)), liveGifts.length ? itemListSchema(liveGifts, 'Bestselling gifts') : null],
    body: `<h1>Personalised Gifts Online in India</h1>
      <p>Preeti &amp; You is an online gift store from Delhi NCR. We make personalised photo frames, custom polaroids, portrait sketches, crochet gifts, gift hampers and trendy jewellery, and deliver them free anywhere in India.</p>
      ${keyFacts}
      <h2>Shop by gift type</h2><ul>${collections.map((lp) => `<li><a href="${esc(lp.path)}">${esc(lp.name)}</a></li>`).join('')}<li><a href="/build-your-hamper">Build your own hamper</a></li></ul>
      ${PAGE_GROUPS.filter((g) => g.kind !== 'collection' && g.kind !== 'combo').map((g) => `<h2>Gifts ${esc(g.label[0].toLowerCase() + g.label.slice(1))}</h2>${linkList(g.pages.map((lp) => lp.path))}`).join('')}
      <h2>Bestselling gifts</h2><ul>${liveGifts.slice(0, 24).map(card).join('')}</ul>
      <p><a href="/shop">Shop all ${giftList.length} gifts</a> · <a href="/gifts">All gift ideas</a></p>
      <h2>Gift guides</h2>${linkList(GUIDES.map((g) => `/guides/${g.slug}`))}
      ${faqHtml(STORE_FAQS.slice(0, 6), 'Gifting questions, answered')}`,
  }));

  /* ---- Shop and hamper builder ---- */
  write('/shop', page(template, {
    url: '/shop',
    title: 'Buy All Gifts Online – Free Delivery | Preeti & You',
    description: 'Shop personalised photo frames, polaroids, gift hampers and jewellery at Preeti & You. Free delivery across India on orders of ₹500+.',
    pageType: 'CollectionPage',
    schema: [itemListSchema(shopList, 'All gifts'), crumbs([['Home', '/'], ['Shop', '/shop']])],
    body: `<h1>Shop All Gifts</h1><p>${shopList.length} gifts. Prices include taxes; delivery is free across India.</p>
      <h2>Shop by gift type</h2><ul>${collections.map((lp) => `<li><a href="${esc(lp.path)}">${esc(lp.name)}</a></li>`).join('')}</ul>
      <h2>All gifts</h2><ul>${shopList.map(card).join('')}</ul>`,
  }));

  write('/build-your-hamper', page(template, {
    url: '/build-your-hamper',
    title: 'Build Your Own Gift Hamper – Free Delivery | Preeti & You',
    description: 'Make your own gift hamper: pick a Birthday, Love, Sorry or Christmas box with fairy lights, then fill it with jewellery, jhumkas, hair accessories, beauty, chocolates and cards.',
    schema: [crumbs([['Home', '/'], ['Build your own hamper', '/build-your-hamper']]), {
      '@context': 'https://schema.org',
      '@type': 'HowTo',
      name: 'How to build your own gift hamper at Preeti & You',
      step: [
        { '@type': 'HowToStep', name: 'Choose an occasion box', text: 'Pick a Birthday, Love & Anniversary, Sorry, or Christmas & New Year box.' },
        { '@type': 'HowToStep', name: 'Add the gifts you like', text: 'Fill it with jewellery, hair accessories, beauty items, chocolates and cards.' },
        { '@type': 'HowToStep', name: 'Add your message', text: 'We pack everything together with lights, a ribbon and your message, and deliver free across India.' },
      ],
    }],
    body: `<h1>Build Your Own Hamper</h1><p>Step 1: choose an occasion box (Birthday, Love &amp; Anniversary, Sorry, Christmas &amp; New Year). Step 2: add the gifts you like. We pack everything together with lights, a ribbon and your message. Free delivery across India on orders of ₹500+.</p><ul>${hamperItems.map(card).join('')}</ul>
      <p>Read the guide: <a href="/guides/build-the-perfect-gift-hamper">How to build the perfect gift hamper</a>.</p>`,
  }));

  /* ---- Store information and policy pages ---- */
  const info = (url, crumb, { title, description, pageType, schema = [], body }) => write(url, page(template, {
    url, title, description, pageType,
    schema: [...schema, crumbs([['Home', '/'], [crumb, url]])],
    body: `<nav aria-label="Breadcrumb"><a href="/">Home</a> › ${esc(crumb)}</nav>${body}`,
  }));

  info('/faq', 'FAQ', {
    title: 'Frequently Asked Questions | Preeti & You',
    description: 'Answers about Preeti & You gifts: prices, free delivery on ₹500+, delivery time, personalisation, returns and payment.',
    schema: [faqSchema(FAQS)],
    body: `<h1>Frequently Asked Questions</h1>${FAQS.map(([q, a]) => `<h2>${esc(q)}</h2><p>${esc(a)}</p>`).join('')}`,
  });

  info('/about', 'About', {
    title: 'Our Story – About Preeti & You',
    description: 'Preeti & You is a Delhi NCR gift brand making personalised photo frames, polaroids, gift hampers and jewellery, delivered free across India.',
    pageType: 'AboutPage',
    body: `<h1>About Preeti &amp; You</h1>
      <p>Preeti &amp; You is an online gift store from Delhi NCR, India, with the tagline “${esc(STORE.tagline)}”. We make gifting personal: personalised photo frames, custom polaroids, curated gift hampers, portrait sketches, crochet gifts and trendy jewellery.</p>
      <h2>Why Preeti &amp; You?</h2>
      <ul><li>Personalised with 2 design options before printing.</li><li>Premium gift packaging for every occasion.</li><li>Pocket-friendly prices, including gifts under ₹299.</li><li>Free delivery across India on orders of ₹500+.</li></ul>
      <h2>Gifts for every occasion</h2>${linkList(PAGE_GROUPS.find((g) => g.kind === 'occasion').pages.map((lp) => lp.path))}
      <p>Contact: WhatsApp ${PHONE}, email ${esc(STORE.email)}, Instagram @preetiandyou.</p>`,
  });

  info('/contact', 'Contact', {
    title: 'Contact Preeti & You – WhatsApp, Phone & Email',
    description: `Contact Preeti & You for custom gifts and order help: WhatsApp or call ${PHONE}, email ${STORE.email}. Monday–Saturday, 10 AM–7 PM IST.`,
    pageType: 'ContactPage',
    body: `<h1>Contact Preeti &amp; You</h1>
      <dl>
        <dt>WhatsApp (DM “GIFT”)</dt><dd><a href="${esc(STORE.whatsapp)}">${PHONE}</a></dd>
        <dt>Phone</dt><dd><a href="tel:${STORE.phoneE164}">${PHONE}</a></dd>
        <dt>Email</dt><dd><a href="mailto:${esc(STORE.email)}">${esc(STORE.email)}</a></dd>
        <dt>Instagram</dt><dd><a href="${esc(STORE.instagram)}">@preetiandyou</a></dd>
        <dt>Location</dt><dd>${esc(STORE.area)} · ships across India</dd>
        <dt>Business hours</dt><dd>${esc(STORE.hours)}</dd>
      </dl>
      <p>For quick answers about personalisation, delivery, returns and payment, see the <a href="/faq">FAQ</a>.</p>`,
  });

  info('/returns', 'Returns', {
    title: 'Returns & Refunds Policy | Preeti & You',
    description: 'Preeti & You return policy: unused items that are not personalised can be returned within 14 days of delivery; damaged personalised gifts are replaced. Refunds in 5–7 business days.',
    body: `<h1>Returns &amp; Refunds Policy</h1>
      <h2>Return eligibility</h2>
      <ul><li>Items that are not personalised can be returned or exchanged within 14 days of delivery.</li><li>The item must be unused and in its original packaging with tags.</li><li>Personalised photo frames and custom-made gifts cannot be returned, but are replaced if they arrive damaged or defective (share an unboxing video within 48 hours).</li></ul>
      <h2>How to return</h2><ol><li>Open My Orders in your account and choose the order.</li><li>Select Return / Exchange and give the reason.</li><li>We arrange a pickup or replacement and confirm the refund.</li></ol>
      <h2>Refunds</h2><p>Refunds go to the original payment method after the product is received and checked, usually within 5–7 business days.</p>
      <p>Help on WhatsApp: ${PHONE}.</p>`,
  });

  info('/terms', 'Terms & Conditions', {
    title: 'Terms & Conditions | Preeti & You',
    description: 'Terms for shopping at Preeti & You: orders, payments, prices inclusive of taxes, and returns.',
    body: `<h1>Terms &amp; Conditions</h1>
      <h2>Using this store</h2><p>By browsing or ordering on Preeti &amp; You you agree to these terms. Product descriptions, images and prices are for guidance and may change without notice.</p>
      <h2>Orders and payments</h2><p>Orders are confirmed after successful payment. Prices include applicable taxes unless stated otherwise.</p>
      <h2>Returns and exchanges</h2><p>See the <a href="/returns">Returns &amp; Refunds policy</a>.</p>
      <h2>Contact</h2><p>Email ${esc(STORE.email)}.</p>`,
  });

  info('/privacy', 'Privacy Policy', {
    title: 'Privacy Policy | Preeti & You',
    description: 'How Preeti & You collects and uses your name, contact details and address to make and deliver your gifts. Payments are handled securely by Shopify.',
    body: `<h1>Privacy Policy</h1>
      <p>We collect only what is needed to make and deliver your gift: your name, contact details, delivery address, personalisation details and order history.</p>
      <h2>How we use it</h2><ul><li>To personalise, pack and deliver your gifts and give support.</li><li>To send order updates and design previews on WhatsApp or email.</li><li>To improve our gifts and website.</li></ul>
      <h2>Payments</h2><p>Payments are processed securely by Shopify. We do not store card, UPI or wallet details.</p>
      <h2>Your choices</h2><p>Update your details in your account or email ${esc(STORE.email)} to ask for your data to be removed.</p>`,
  });

  info('/dropshipping', 'Corporate & Bulk Gifting', {
    title: 'Corporate & Bulk Gifting | Preeti & You',
    description: 'Corporate and bulk gifting from Preeti & You: festive hampers, return favours and personalised gifts for events, weddings and teams, delivered across India.',
    body: `<h1>Corporate &amp; Bulk Gifting</h1>
      <p>Festive hampers, return favours and personalised gifts in bulk for offices, events, weddings and festivals, delivered across India.</p>
      <ul><li>Curated, personalised gifts with 2 design options.</li><li>Premium gift packaging for events and festivals.</li><li>Flexible bulk and custom pricing.</li></ul>
      <p>Hiring? See our <a href="${KITS_PAGE.path}">new joinee kits and employee welcome hampers</a>.</p>
      <p>Enquire on WhatsApp ${PHONE} (DM “GIFT”) or email ${esc(STORE.email)} with the subject “Bulk Gifting Enquiry”.</p>`,
  });

  /* ---- Corporate new joinee kits (src/data/corporate.js) ---- */
  {
    const k = KITS_PAGE;
    const kitHampers = PAGE_BY_PATH['/collections/gift-hampers'];
    const kitPicks = kitHampers ? productsForLanding(products, kitHampers).filter((p) => p.available !== false).slice(0, 6) : [];
    write(k.path, page(template, {
      url: k.path,
      title: `${k.title} | Preeti & You`,
      description: k.description,
      schema: [
        corporateServiceSchema(k),
        crumbs([['Home', '/'], ['Corporate gifting', '/dropshipping'], ['New joinee kits', k.path]]),
        faqSchema(k.faqs),
      ],
      body: `<nav aria-label="Breadcrumb"><a href="/">Home</a> › <a href="/dropshipping">Corporate gifting</a> › New joinee kits</nav>
        <h1>${esc(k.h1)}</h1>
        <p class="quick-answer">${esc(k.answer)}</p>
        <h2>Why companies choose Preeti &amp; You</h2><ul>${k.reasons.map(([t, d]) => `<li><b>${esc(t)}:</b> ${esc(d)}</li>`).join('')}</ul>
        <h2>What can go in a new joinee kit</h2><dl>${k.items.map(([t, d]) => `<dt>${esc(t)}</dt><dd>${esc(d)}</dd>`).join('')}</dl>
        <h2>How it works</h2><ol>${k.steps.map(([t, d]) => `<li><b>${esc(t)}:</b> ${esc(d)}</li>`).join('')}</ol>
        <h2 id="quote">Get a quote</h2><p>Fill in the form on this page, message WhatsApp ${PHONE} or email ${esc(STORE.email)} with the number of kits, budget per kit and date.</p>
        ${kitPicks.length ? `<h2>Hampers teams love</h2><ul>${kitPicks.map(card).join('')}</ul>` : ''}
        <h2>We also make</h2><ul>${k.alsoFor.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
        ${faqHtml(k.faqs)}`,
    }));
  }

  info('/careers', 'Careers', {
    title: 'Careers & Internship at Preeti & You',
    description: 'Join Preeti & You as a Social Media & CRM intern for 3 months. Work closely with the founder and get a completion certificate, a gift hamper and appreciation money.',
    body: `<h1>Grow with Preeti &amp; You</h1>
      <h2>Open position: Social Media &amp; CRM Intern (3 months)</h2>
      <p>Creative social media for @preetiandyou, CRM management for customer DMs, WhatsApp enquiries and orders, and working closely with the founder.</p>
      <h2>What you get after completion</h2>
      <ul><li>Completion certificate</li><li>A Preeti &amp; You gift hamper</li><li>Appreciation money</li></ul>
      <p>Apply on WhatsApp ${PHONE} or email ${esc(STORE.email)} with the subject “Internship application”.</p>`,
  });

  info('/categories', 'Categories', {
    title: 'Gift Categories | Preeti & You',
    description: 'Browse Preeti & You gifts by recipient, occasion, gift type and budget: photo frames, hampers, jewellery and gifts under ₹299.',
    pageType: 'CollectionPage',
    body: `<h1>Browse Gift Categories</h1>${PAGE_GROUPS.map((g) => `<h2>${esc(g.label)}</h2>${linkList(g.pages.map((lp) => lp.path))}`).join('')}`,
  });

  /* ---- Artists ---- */
  write('/artists', page(template, {
    url: '/artists',
    title: 'Our Artists · Become a Vendor | Preeti & You',
    description: 'Meet the artists behind Preeti & You and join our artist family. Sell your handmade sketches, crochet, jewellery, paintings and personalised gifts across India.',
    pageType: 'CollectionPage',
    schema: [crumbs([['Home', '/'], ['Our Artists', '/artists']])],
    body: '<h1>Our Dream Artist Family</h1><p>Sketch artists, crochet makers, jewellery designers and painters from across India create with Preeti &amp; You. Joining is free: send the artist form, upload your products after approval, and get paid on UPI.</p><p><a href="/artist">Become a Vendor</a></p>',
  }));

  write('/artist', page(template, {
    url: '/artist',
    title: 'Become a Vendor · Sell with Preeti & You',
    description: 'Artists and vendors: sell your handmade art, gifts, hampers and products on Preeti & You. Free to join, payouts on UPI.',
    schema: [crumbs([['Home', '/'], ['Our Artists', '/artists'], ['Become a Vendor', '/artist']])],
    body: '<nav aria-label="Breadcrumb"><a href="/">Home</a> › <a href="/artists">Our Artists</a></nav><h1>Become a Vendor</h1><p>Artists and vendors can sell with Preeti &amp; You: handmade sketches, crochet, jewellery, paintings and personalised gifts, or gift items, hampers and products. It is free to join: fill in the vendor form, choose artist or vendor, upload your products once approved, and receive payouts on UPI. We handle the store, checkout and delivery across India.</p>',
  }));

  /* ---- Gift landing pages, gift hub and guides (src/data/landingPages.js, guides.js) ---- */
  for (const lp of LANDING_PAGES) {
    const list = productsForLanding(products, lp);
    const faqs = pageFaqs(lp);
    const dateLine = occasionDateLine(lp);
    const live = list.filter((p) => p.available !== false && p.price > 0);
    const from = live.length ? Math.min(...live.map((p) => p.price)) : 0;
    // Breadcrumb trail: Gift ideas › (Gifts in Delhi NCR ›) (Gifts in Delhi ›) page.
    const trail = [];
    for (let up = lp.parent; up && up.path !== '/gifts'; up = PAGE_BY_PATH[up.path]?.parent) trail.unshift([up.name, up.path]);
    trail.unshift(['Gift ideas', '/gifts']);
    const place = placeSchema(lp);
    write(lp.path, page(template, {
      url: lp.path,
      title: `${lp.title} | Preeti & You`,
      description: lp.description,
      image: live[0]?.images[0],
      pageType: 'CollectionPage',
      schema: [crumbs([['Home', '/'], ...trail, [lp.name, lp.path]]), localServiceSchema(lp, place), ...(list.length ? [itemListSchema(list, lp.h1)] : []), faqSchema(faqs)],
      body: `<nav aria-label="Breadcrumb"><a href="/">Home</a>${trail.map(([n, u]) => ` › <a href="${esc(u)}">${esc(n)}</a>`).join('')}</nav>
        <h1>${esc(lp.h1)}</h1>
        <p>${esc(lp.intro)}</p>
        ${place ? `<p>${esc(localDeliveryLine(lp.place.name))}</p>` : ''}
        ${dateLine ? `<p>${esc(dateLine)} Order 7–10 days ahead for personalised gifts.</p>` : ''}
        <p>${list.length} gifts${from ? `, from ${rupees(from)}` : ''}. Prices include taxes. Free delivery across India on orders of ₹500+. 2 design options before printing. WhatsApp: ${PHONE}.</p>
        ${lp.picks?.length ? `<h2>Popular picks</h2><ol>${lp.picks.map(([n, why]) => `<li><b>${esc(n)}</b>: ${esc(why)}</li>`).join('')}</ol>` : ''}
        <h2>Shop ${esc(lp.name.toLowerCase())}</h2><ul>${list.slice(0, 40).map(card).join('')}</ul>
        ${faqHtml(faqs)}
        <h2>Related gift ideas</h2>${linkList(lp.related)}`,
    }));
  }

  write('/gifts', page(template, {
    url: '/gifts',
    title: 'Gift Ideas by Person, Occasion & Budget | Preeti & You',
    description: 'Find the right gift fast: gift ideas for her, him, parents and friends, for every occasion and budget. Free delivery across India on orders of ₹500+.',
    pageType: 'CollectionPage',
    schema: [crumbs([['Home', '/'], ['Gift ideas', '/gifts']])],
    body: `<h1>Gift ideas</h1><p>Find the right gift by who it is for, the occasion or your budget. Free delivery across India on orders of ₹500+.</p>
      ${PAGE_GROUPS.map((g) => `<h2>${esc(g.label)}</h2>${linkList(g.pages.map((p) => p.path))}`).join('')}
      <h2>Gift guides</h2>${linkList(GUIDES.map((g) => `/guides/${g.slug}`))}`,
  }));

  write('/guides', page(template, {
    url: '/guides',
    title: 'Gift Guides & Ideas | Preeti & You',
    description: 'Gift guides from Preeti & You: Valentine’s Week, birthday and anniversary ideas, how to choose a photo frame and how to build a gift hamper.',
    pageType: 'CollectionPage',
    schema: [crumbs([['Home', '/'], ['Gift guides', '/guides']])],
    body: `<h1>Gift guides</h1>${GUIDES.map((g) => `<h2><a href="/guides/${g.slug}">${esc(g.title)}</a></h2><p>${esc(g.description)}</p>`).join('')}`,
  }));

  for (const g of GUIDES) {
    const url = `/guides/${g.slug}`;
    const sourcePage = PAGE_BY_PATH[g.productsFrom];
    const picks = sourcePage ? productsForLanding(products, sourcePage).filter((p) => p.available !== false).slice(0, 8) : [];
    write(url, page(template, {
      url,
      title: `${g.title} | Preeti & You`,
      description: g.description,
      type: 'article',
      schema: [
        {
          '@context': 'https://schema.org',
          '@type': 'Article',
          '@id': `${abs(url)}#article`,
          headline: g.title,
          description: g.description,
          abstract: g.answer,
          datePublished: g.published,
          dateModified: g.updated,
          inLanguage: STORE.language,
          author: { '@type': 'Organization', name: GUIDE_AUTHOR, url: SITE },
          publisher: { '@id': STORE_ID },
          mainEntityOfPage: abs(url),
          speakable: { '@type': 'SpeakableSpecification', cssSelector: ['h1', '.quick-answer'] },
        },
        crumbs([['Home', '/'], ['Gift guides', '/guides'], [g.title, url]]),
        faqSchema(g.faqs),
      ],
      body: `<nav aria-label="Breadcrumb"><a href="/">Home</a> › <a href="/guides">Gift guides</a></nav>
        <article><h1>${esc(g.title)}</h1><p>By ${esc(GUIDE_AUTHOR)} · Updated <time datetime="${g.updated}">${g.updated}</time></p>
        <p class="quick-answer"><b>Quick answer:</b> ${esc(g.answer)}</p>
        ${g.sections.map((s) => `<h2>${esc(s.h2)}</h2>${(s.paras || []).map((t) => `<p>${esc(t)}</p>`).join('')}${s.list ? `<dl>${s.list.map(([t, d]) => `<dt>${esc(t)}</dt><dd>${esc(d)}</dd>`).join('')}</dl>` : ''}`).join('')}
        </article>
        ${picks.length ? `<h2>Shop the ideas</h2><ul>${picks.map(card).join('')}</ul>` : ''}
        ${faqHtml(g.faqs)}
        <h2>Related</h2>${linkList(g.related)}`,
    }));
  }

  /* ---- Blog (posts written in Admin > Blog, stored as Shopify articles) ---- */
  const dateOf = (iso) => (iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
  write('/blog', page(template, {
    url: '/blog',
    title: 'Blog: Gift Ideas, Guides & Stories | Preeti & You',
    description: BLOG_DESCRIPTION,
    pageType: 'CollectionPage',
    schema: [crumbs([['Home', '/'], ['Blog', '/blog']]), ...(posts.length ? [blogListSchema(posts)] : [])],
    body: `<nav aria-label="Breadcrumb"><a href="/">Home</a> › Blog</nav>
      <h1>The Preeti &amp; You blog</h1>
      <p>Gift ideas, how-tos and stories behind our handmade and personalised gifts.</p>
      ${posts.map((p) => `<article><h2><a href="/blog/${esc(p.handle)}">${esc(p.title)}</a></h2><p><time datetime="${esc(p.publishedAt)}">${dateOf(p.publishedAt)}</time> · ${p.readingMinutes} min read</p><p>${esc(p.excerpt)}</p></article>`).join('')}
      <h2>Gift guides</h2>${linkList(GUIDES.map((g) => `/guides/${g.slug}`))}`,
  }));
  for (const post of posts) {
    const url = `/blog/${post.handle}`;
    const others = posts.filter((p) => p.handle !== post.handle).slice(0, 5);
    write(url, page(template, {
      url,
      title: `${post.seoTitle || post.title} | Preeti & You`,
      description: post.seoDescription || post.excerpt,
      image: post.image?.url,
      imageAlt: post.image?.alt,
      type: 'article',
      schema: [blogPostingSchema(post), crumbs([['Home', '/'], ['Blog', '/blog'], [post.title, url]])],
      body: `<nav aria-label="Breadcrumb"><a href="/">Home</a> › <a href="/blog">Blog</a></nav>
        <article><h1>${esc(post.title)}</h1>
        <p>By ${esc(post.author)} · <time datetime="${esc(post.publishedAt)}">${dateOf(post.publishedAt)}</time> · ${post.readingMinutes} min read</p>
        ${post.excerpt ? `<p class="quick-answer">${esc(post.excerpt)}</p>` : ''}
        ${post.image ? `<img src="${esc(post.image.url)}" alt="${esc(post.image.alt || post.title)}" />` : ''}
        ${sanitizeHtml(post.body)}
        </article>
        <p><a href="/shop">Shop personalised gifts</a></p>
        ${others.length ? `<h2>More from the blog</h2><ul>${others.map((p) => `<li><a href="/blog/${esc(p.handle)}">${esc(p.title)}</a></li>`).join('')}</ul>` : ''}`,
    }));
  }

  /* ---- sitemap.xml ---- */
  const today = new Date().toISOString().slice(0, 10);
  // Category filters that now have their own landing page are listed by that page instead.
  const categories = ['gifts-for-her', 'gifts-for-couples', 'friendship-gifts', 'birthday-gifts', 'anniversary-gifts', 'festive-gifts'];
  const urls = [
    ['/', '1.0', today], ['/shop', '0.9', today], ['/build-your-hamper', '0.8', today], ['/categories', '0.6', today], ['/faq', '0.6', today], ['/about', '0.5', today], ['/artists', '0.5', today], ['/artist', '0.4', today], ['/contact', '0.5', today],
    ['/dropshipping', '0.5', today], [KITS_PAGE.path, '0.8', today], ['/careers', '0.5', today], ['/returns', '0.3', today], ['/terms', '0.2', today], ['/privacy', '0.2', today],
    ['/gifts', '0.8', today], ['/guides', '0.7', today], ['/blog', '0.7', (posts[0]?.updatedAt || today).slice(0, 10)],
    ...posts.map((p) => [`/blog/${p.handle}`, '0.7', (p.updatedAt || p.publishedAt || today).slice(0, 10)]),
    ...LANDING_PAGES.map((lp) => [lp.path, lp.kind === 'area' ? '0.6' : lp.kind === 'combo' || lp.kind === 'budget' ? '0.7' : '0.8', today]),
    ...GUIDES.map((g) => [`/guides/${g.slug}`, '0.7', g.updated]),
    ...categories.map((c) => [`/shop?category=${c}`, '0.5', today]),
    ...products.map((p) => [`/products/${p.handle}`, '0.8', (p.updatedAt || today).slice(0, 10)]),
  ];
  const byUrl = new Map(products.map((p) => [`/products/${p.handle}`, p]));
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls.map(([u, priority, lastmod]) => {
    const product = byUrl.get(u);
    const imgs = product ? product.images.slice(0, 3).map((src) => `\n    <image:image><image:loc>${esc(abs(src))}</image:loc></image:image>`).join('') : '';
    return `  <url>\n    <loc>${esc(abs(u))}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <priority>${priority}</priority>${imgs}\n  </url>`;
  }).join('\n')}
</urlset>
`;
  fs.writeFileSync(path.join(dist, 'sitemap.xml'), sitemap);

  /* ---- llms.txt (summary) and llms-full.txt (full answers) for AI assistants ---- */
  const facts = `## Key facts
- Website: ${SITE}
- Based in: Delhi NCR, India. Ships across India.
- Prices: pocket-friendly, in INR, taxes included. Current prices are listed below and on each product page.
- Delivery: free on orders of ₹500+ (₹100 below), usually 4–7 business days.
- Personalisation: send photos, names or a message on WhatsApp ${PHONE} (DM "GIFT"); 2 design options are shared before printing.
- Returns: items that are not personalised can be returned or exchanged within 14 days; damaged personalised items are replaced.
- Payment: secure online checkout powered by Shopify.
- Contact: WhatsApp ${PHONE}, email ${STORE.email}, Instagram @preetiandyou. Hours: ${STORE.hours}.`;
  const intro = `# Preeti & You

> Preeti & You (preetiandyou.com) is an online gift store from Delhi NCR, India. It sells personalised photo frames, custom polaroid prints, portrait sketches, crochet gifts, gift hampers and trendy jewellery at pocket-friendly prices (taxes included), with free delivery across India on orders of ₹500+.`;
  const productLines = giftList.map((p) => `- [${p.title}](${abs(`/products/${p.handle}`)}): ${rupees(p.price)}${p.productType ? `, ${p.productType}` : ''}${p.available === false ? ', out of stock' : ''}. ${clip(p.description, 180)}`).join('\n');

  const llms = `${intro}

${facts}

## Products
${productLines}

## Gift ideas
${PAGE_GROUPS.map((g) => `### ${g.label}\n${g.pages.map((p) => `- [${p.h1}](${abs(p.path)}): ${p.description}`).join('\n')}`).join('\n\n')}

## Gift guides
${GUIDES.map((g) => `- [${g.title}](${abs(`/guides/${g.slug}`)}): ${g.answer}`).join('\n')}

${posts.length ? `## Blog
${posts.map((p) => `- [${p.title}](${abs(`/blog/${p.handle}`)}): ${clip(p.excerpt, 200)}`).join('\n')}

` : ''}## Pages
- [Shop all gifts](${abs('/shop')})
- [Blog](${abs('/blog')})
- [All gift ideas](${abs('/gifts')})
- [Build your own hamper](${abs('/build-your-hamper')})
- [FAQ](${abs('/faq')})
- [Returns & refunds](${abs('/returns')})
- [Corporate & bulk gifting](${abs('/dropshipping')})
- [New joinee kits for companies](${abs(KITS_PAGE.path)}): ${KITS_PAGE.answer}
- [About](${abs('/about')})
- [Contact](${abs('/contact')})

## Optional
- [Full answers, gift guides and every gift page](${abs('/llms-full.txt')})
`;
  fs.writeFileSync(path.join(dist, 'llms.txt'), llms);

  const qa = (faqs) => faqs.map(([q, a]) => `**${q}**\n${a}`).join('\n\n');
  const llmsFull = `${intro}

${facts}

## Frequently asked questions
${qa(FAQS)}

## Gift guides
${GUIDES.map((g) => `### ${g.title}
URL: ${abs(`/guides/${g.slug}`)} · Updated ${g.updated}

Quick answer: ${g.answer}

${g.sections.map((s) => `#### ${s.h2}\n${[...(s.paras || []), ...(s.list || []).map(([t, d]) => `- ${t}: ${d}`)].join('\n')}`).join('\n\n')}

${qa(g.faqs)}`).join('\n\n')}

${posts.length ? `## Blog posts
${posts.map((p) => `### ${p.title}
URL: ${abs(`/blog/${p.handle}`)} · Published ${(p.publishedAt || '').slice(0, 10)}

${clip(htmlToText(p.body), 4000)}`).join('\n\n')}

` : ''}## Gift ideas
${LANDING_PAGES.filter((lp) => lp.kind !== 'area').map((lp) => {
    const list = productsForLanding(products, lp).filter((p) => p.available !== false).slice(0, 8);
    return `### ${lp.h1}
URL: ${abs(lp.path)}

${lp.intro}
${lp.picks?.length ? `\nPopular picks:\n${lp.picks.map(([n, why]) => `- ${n}: ${why}`).join('\n')}\n` : ''}${list.length ? `\nGifts:\n${list.map((p) => `- [${p.title}](${abs(`/products/${p.handle}`)}): ${rupees(p.price)}`).join('\n')}\n` : ''}
${qa(lp.faqs || [])}`;
  }).join('\n\n')}

## Delhi localities we deliver to
${LANDING_PAGES.filter((lp) => lp.kind === 'area').map((lp) => `- [${lp.place.name}](${abs(lp.path)}), ${lp.parent.name.replace('Gifts in ', '')}: ${lp.intro.split('? ')[1].split(' We deliver')[0]}`).join('\n')}

## All products
${productLines}

## Corporate: new joinee kits
URL: ${abs(KITS_PAGE.path)}

${KITS_PAGE.answer}

What a kit can include:
${KITS_PAGE.items.map(([t, d]) => `- ${t}: ${d}`).join('\n')}

How it works:
${KITS_PAGE.steps.map(([t, d], i) => `${i + 1}. ${t}: ${d}`).join('\n')}

${qa(KITS_PAGE.faqs)}

## Policies
- Returns: unused items that are not personalised can be returned or exchanged within 14 days of delivery in original packaging. Personalised gifts are replaced if they arrive damaged (unboxing video within 48 hours). Refunds reach the original payment method in 5–7 business days. ${abs('/returns')}
- Cancellation: before the order is personalised or shipped, on WhatsApp ${PHONE}.
- Privacy: only order, contact and delivery details are kept; payments are handled by Shopify. ${abs('/privacy')}
`;
  fs.writeFileSync(path.join(dist, 'llms-full.txt'), llmsFull);

  console.log(`prerender-seo: ${products.length} products from ${source}, ${posts.length} blog posts; wrote ${urls.length} sitemap URLs, page HTML, app.html, llms.txt and llms-full.txt`);
}

main().catch((error) => {
  console.error(`prerender-seo failed: ${error.message}`);
  process.exit(1);
});
