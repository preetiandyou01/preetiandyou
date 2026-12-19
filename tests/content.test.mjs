import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { createAdminHandler } from '../server/admin/router.js';
import { createContentHandler } from '../server/admin/contentRouter.js';
import { createMockShopify } from '../server/admin/mockShopify.js';
import { resetTokenCache } from '../server/admin/shopify.js';
import { sanitizeHtml, htmlToText, safeUrl } from '../server/admin/sanitize.js';
import { cleanPostInput, cleanSiteContent, isLive, readingMinutes, slugify } from '../server/admin/content.js';

const ENV = {
  ADMIN_EMAIL: 'owner@example.com',
  ADMIN_PASSWORD: 'test-pass-123',
  SHOPIFY_CLIENT_ID: 'id',
  SHOPIFY_CLIENT_SECRET: 'secret',
  SHOPIFY_STORE_DOMAIN: 'mock.myshopify.com',
};
const IMG = `data:image/webp;base64,${Buffer.from('fake-webp-bytes').toString('base64')}`;
const BODY = '<h2>Why frames</h2><p>A personalised frame keeps your favourite memory on the wall for years.</p>';

function call(handler, { method = 'POST', url, body, cookie = '', headers = {} }) {
  const req = Readable.from(body === undefined ? [] : [Buffer.from(JSON.stringify(body))]);
  req.method = method;
  req.url = url;
  req.headers = { cookie, ...headers };
  req.socket = { remoteAddress: `ip-${Math.random()}` };
  return new Promise((resolve) => {
    const res = {
      headers: {},
      statusCode: 200,
      setHeader(k, v) { this.headers[k.toLowerCase()] = v; },
      end(text) { resolve({ status: this.statusCode, headers: this.headers, body: JSON.parse(text) }); },
    };
    handler(req, res);
  });
}

async function setup() {
  resetTokenCache();
  const mock = createMockShopify();
  const adminHandler = createAdminHandler({ env: ENV, fetchImpl: mock.fetch });
  const publicHandler = createContentHandler({ env: ENV, fetchImpl: mock.fetch });
  const h = { 'x-admin-request': '1' };
  const login = await call(adminHandler, { url: '/api/admin?action=login', body: { email: ENV.ADMIN_EMAIL, password: ENV.ADMIN_PASSWORD }, headers: h });
  const cookie = login.headers['set-cookie'].split(';')[0];
  const admin = (action, body = {}) => call(adminHandler, { url: `/api/admin?action=${action}`, body, cookie, headers: h });
  const pub = (query) => call(publicHandler, { method: 'GET', url: `/api/content?${query}` });
  return { mock, admin, pub, adminHandler };
}

/* ------------------------------------------------------------------ sanitizer */

test('sanitizeHtml keeps formatting and removes scripts, handlers and unsafe links', () => {
  const dirty = [
    '<h2 onclick="x()">Title</h2><p style="color:red">Hi <b>there</b> <script>alert(1)</script></p>',
    '<a href="javascript:alert(1)">bad</a> <a href="java&#x09;script:alert(1)">bad2</a> <a href="https://x.com" target="_blank">ok</a>',
    '<img src="x" onerror="alert(1)"><img src="https://cdn.shopify.com/a.jpg" alt="A">',
    '<iframe src="https://evil"></iframe><style>p{}</style><p>end<p>unclosed',
    '<div><span>kept text</span></div> 5 < 6 & 7 > 3',
  ].join('');
  const clean = sanitizeHtml(dirty);
  assert.doesNotMatch(clean, /script|onclick|onerror|style=|javascript|iframe|evil|<div|<span/i);
  assert.match(clean, /<h2>Title<\/h2>/);
  assert.match(clean, /<b>there<\/b>/);
  assert.match(clean, /<a>bad<\/a> <a>bad2<\/a> <a href="https:\/\/x.com" target="_blank" rel="noopener">ok<\/a>/);
  assert.match(clean, /<img src="https:\/\/cdn.shopify.com\/a.jpg" alt="A" loading="lazy">/);
  assert.doesNotMatch(clean, /<img src="x"/);
  assert.match(clean, /kept text 5 &lt; 6 &amp; 7 &gt; 3/);
  // every opened tag is closed
  for (const tag of ['p', 'h2', 'a', 'b']) {
    assert.equal((clean.match(new RegExp(`<${tag}[ >]`, 'g')) || []).length, (clean.match(new RegExp(`</${tag}>`, 'g')) || []).length, tag);
  }
});

test('safeUrl, htmlToText, slugify and reading time', () => {
  assert.equal(safeUrl('/gifts'), '/gifts');
  assert.equal(safeUrl('//evil.com'), '');
  assert.equal(safeUrl('http://x.com', { image: true }), '');
  assert.equal(safeUrl('https://x.com/a.png', { image: true }), 'https://x.com/a.png');
  assert.equal(htmlToText('<p>Hello&nbsp;<b>world</b></p>'), 'Hello world');
  assert.equal(slugify('Best Gifts for Her – 2027!'), 'best-gifts-for-her-2027');
  assert.equal(readingMinutes(`<p>${'word '.repeat(1000)}</p>`), 5);
});

test('cleanPostInput checks the title and body, and tidies tags, image and SEO', () => {
  assert.throws(() => cleanPostInput({ body: BODY }), /title/);
  assert.throws(() => cleanPostInput({ title: 'T', body: '<p>short</p>' }), /content/);
  const post = cleanPostInput({
    title: '  Best Anniversary Gifts  ', body: `${BODY}<script>x</script>`, tags: 'frames, anniversary,frames, ',
    image: { url: 'javascript:alert(1)' }, seoTitle: 'x'.repeat(100), published: 1,
  });
  assert.equal(post.title, 'Best Anniversary Gifts');
  assert.equal(post.handle, 'best-anniversary-gifts');
  assert.deepEqual(post.tags, ['frames', 'anniversary']);
  assert.equal(post.image, null);
  assert.equal(post.seoTitle.length, 70);
  assert.equal(post.published, true);
  assert.doesNotMatch(post.body, /script/);
});

test('cleanSiteContent keeps only safe, short values', () => {
  const c = cleanSiteContent({
    announcements: ['  Free delivery  ', '', 'x'.repeat(200), 5],
    hero: { title: 'Little gifts', bogus: 'x', text: '' },
    images: { 'brand.logo': 'https://cdn.shopify.com/logo.png', 'bad key!': 'https://x', 'page.faq': 'javascript:alert(1)' },
  });
  assert.deepEqual(c.announcements, ['Free delivery', 'x'.repeat(90), '5']);
  assert.deepEqual(c.hero, { title: 'Little gifts' });
  assert.deepEqual(c.images, { 'brand.logo': 'https://cdn.shopify.com/logo.png' });
});

test('isLive hides drafts and scheduled posts', () => {
  const at = new Date('2027-01-10T00:00:00Z');
  assert.equal(isLive({ published: false, publishedAt: null }, at), false);
  assert.equal(isLive({ published: true, publishedAt: '2027-01-09T00:00:00Z' }, at), true);
  assert.equal(isLive({ published: true, publishedAt: '2027-02-01T00:00:00Z' }, at), false);
});

/* ------------------------------------------------------------------ API flow */

test('blog posts: create draft, publish, edit, and only published posts are public', async () => {
  const { admin, pub, mock } = await setup();

  const empty = await admin('content.posts');
  assert.equal(empty.status, 200);
  assert.deepEqual(empty.body.posts, []);

  const draft = await admin('content.postSave', { title: 'How to Choose a Photo Frame', body: BODY, tags: 'frames', summary: 'Pick the right frame.' });
  assert.equal(draft.status, 200, JSON.stringify(draft.body));
  assert.equal(draft.body.post.published, false);
  assert.equal(draft.body.post.handle, 'how-to-choose-a-photo-frame');
  assert.equal(draft.body.rebuilding, false);
  assert.equal(mock.state.blogs.length, 1, 'the blog is created on first save');

  // the public API never shows drafts
  assert.deepEqual((await pub('type=posts')).body.posts, []);
  assert.equal((await pub('type=post&handle=how-to-choose-a-photo-frame')).status, 404);

  const live = await admin('content.postSave', { ...draft.body.post, published: true, seoTitle: 'Photo Frame Guide' });
  assert.equal(live.status, 200, JSON.stringify(live.body));
  assert.equal(live.body.post.published, true);
  assert.ok(live.body.post.publishedAt);
  assert.equal(mock.state.blogs.length, 1);

  const list = await pub('type=posts');
  assert.equal(list.status, 200);
  assert.equal(list.headers['cache-control'], 'public, no-cache');
  assert.match(list.headers['vercel-cdn-cache-control'], /max-age=60/);
  assert.equal(list.body.posts.length, 1);
  assert.equal(list.body.posts[0].id, undefined, 'no admin ids in public data');
  assert.equal(list.body.posts[0].body, undefined, 'list has no bodies');
  assert.equal(list.body.posts[0].excerpt, 'Pick the right frame.');

  const one = await pub('type=post&handle=how-to-choose-a-photo-frame');
  assert.equal(one.status, 200);
  assert.match(one.body.post.body, /<h2>Why frames<\/h2>/);
  assert.equal(one.body.post.seoTitle, 'Photo Frame Guide');

  // a second post with the same handle is refused by Shopify
  const dup = await admin('content.postSave', { title: 'How to Choose a Photo Frame', body: BODY });
  assert.equal(dup.status, 400);

  const del = await admin('content.postDelete', { id: draft.body.post.id });
  assert.equal(del.status, 200);
  assert.deepEqual((await pub('type=posts')).body.posts, []);
});

test('site content saves to Shopify and is public', async () => {
  const { admin, pub } = await setup();
  assert.deepEqual((await pub('type=site')).body.content.announcements, []);
  const saved = await admin('content.siteSave', { content: { announcements: ['Christmas sale'], hero: { title: 'Gifts that feel personal' }, images: { 'brand.logo': 'https://cdn.shopify.com/l.png' } } });
  assert.equal(saved.status, 200, JSON.stringify(saved.body));
  const site = await pub('type=site');
  assert.deepEqual(site.body.content.announcements, ['Christmas sale']);
  assert.equal(site.body.content.hero.title, 'Gifts that feel personal');
  assert.equal(site.body.content.images['brand.logo'], 'https://cdn.shopify.com/l.png');
  assert.equal((await admin('content.site')).body.content.hero.title, 'Gifts that feel personal');
  // saving only images keeps the announcements and hero
  await admin('content.siteSave', { content: { images: {} } });
  const after = (await pub('type=site')).body.content;
  assert.deepEqual(after.announcements, ['Christmas sale']);
  assert.deepEqual(after.images, {});
});

test('image upload returns a Shopify CDN URL; content actions need the admin session', async () => {
  const { admin, adminHandler } = await setup();
  const up = await admin('content.upload', { dataUrl: IMG, filename: 'cover.webp' });
  assert.equal(up.status, 200, JSON.stringify(up.body));
  assert.match(up.body.url, /^https:\/\/cdn\.mock\//);
  assert.equal((await admin('content.upload', { dataUrl: 'data:text/html;base64,PGI+' })).status, 400);
  const anon = await call(adminHandler, { url: '/api/admin?action=content.postSave', body: { title: 'x', body: BODY }, headers: { 'x-admin-request': '1' } });
  assert.equal(anon.status, 401);
});

test('public content API works without Shopify keys and rejects other methods', async () => {
  const handler = createContentHandler({ env: {}, fetchImpl: () => { throw new Error('no network'); } });
  assert.deepEqual((await call(handler, { method: 'GET', url: '/api/content?type=posts' })).body, { posts: [] });
  assert.deepEqual((await call(handler, { method: 'GET', url: '/api/content?type=site' })).body, { content: null });
  assert.equal((await call(handler, { method: 'POST', url: '/api/content?type=posts', body: {} })).status, 405);
});
