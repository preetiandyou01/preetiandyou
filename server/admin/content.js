// Blog and site content, stored in Shopify so they are the same on every device:
//   Blog posts  -> Shopify blog "blog" (Online Store > Blog posts), one article per post.
//                  SEO title/description in the standard global.title_tag / description_tag metafields.
//   Site content -> one metaobject (type site_content, handle main) holding JSON:
//                  announcement bar, home hero text and site image overrides.
// Admin actions need a signed-in owner; the public* functions back /api/content
// and the build-time prerender, and only ever return published posts.
import crypto from 'node:crypto';
import { adminGraphql, assertNoUserErrors, ShopifyError } from './shopify.js';
import { sanitizeHtml, htmlToText, safeUrl } from './sanitize.js';

export const BLOG_HANDLE = 'blog';
export const BLOG_TITLE = 'Preeti & You Blog';
export const DEFAULT_AUTHOR = 'Team Preeti & You';
export const SITE_CONTENT_TYPE = 'site_content';
export const SITE_CONTENT_HANDLE = 'main';
export const MAX_UPLOAD_BYTES = 3_000_000;

const bad = (message, status = 400, code = 'bad_request') => new ShopifyError(message, { status, code });
const need = (ok, message) => { if (!ok) throw bad(message); };
const text = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const numericId = (gid) => String(gid || '').split('/').pop();

export const slugify = (v) => String(v || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);

/** Minutes to read, at 200 words a minute. */
export const readingMinutes = (html) => Math.max(1, Math.round(htmlToText(html).split(' ').filter(Boolean).length / 200));

const ARTICLE_FIELDS = `
  id handle title body summary tags isPublished publishedAt createdAt updatedAt
  author { name }
  image { url altText }
  seoTitle: metafield(namespace: "global", key: "title_tag") { value }
  seoDescription: metafield(namespace: "global", key: "description_tag") { value }
`;

/** Shopify article -> the post shape used by the admin, the site and the prerender. */
export function normalizePost(a) {
  if (!a) return null;
  const summary = htmlToText(a.summary || '');
  return {
    id: a.id,
    handle: a.handle,
    title: a.title,
    body: a.body || '',
    summary,
    excerpt: summary || htmlToText(a.body).slice(0, 200),
    tags: a.tags || [],
    published: Boolean(a.isPublished),
    publishedAt: a.publishedAt || null,
    createdAt: a.createdAt || null,
    updatedAt: a.updatedAt || a.publishedAt || a.createdAt || null,
    author: a.author?.name || DEFAULT_AUTHOR,
    image: a.image?.url ? { url: a.image.url, alt: a.image.altText || '' } : null,
    seoTitle: a.seoTitle?.value || '',
    seoDescription: a.seoDescription?.value || '',
    readingMinutes: readingMinutes(a.body),
  };
}

/** Is the post live for visitors right now? Scheduled posts wait for their date. */
export const isLive = (post, now = new Date()) => post.published && (!post.publishedAt || new Date(post.publishedAt) <= now);

/** Check and tidy a post sent from the admin editor. */
export function cleanPostInput(input = {}) {
  const title = text(input.title, 200);
  need(title, 'Post ka title likho.');
  const handle = slugify(input.handle || title);
  need(handle, 'Post ka URL (slug) sirf a–z, 0–9 aur - se banao.');
  const body = sanitizeHtml(input.body);
  need(htmlToText(body).length >= 20 || /<img /.test(body), 'Post mein thoda content likho.');
  const tags = [...new Set((Array.isArray(input.tags) ? input.tags : String(input.tags || '').split(','))
    .map((t) => text(t, 40)).filter(Boolean))].slice(0, 15);
  const imageUrl = safeUrl(input.image?.url, { image: true });
  let publishDate = null;
  if (input.publishDate) {
    const d = new Date(input.publishDate);
    need(!Number.isNaN(d.getTime()), 'Publish date sahi nahi hai.');
    publishDate = d.toISOString();
  }
  return {
    title,
    handle,
    body,
    summary: text(input.summary, 400),
    tags,
    author: text(input.author, 80) || DEFAULT_AUTHOR,
    image: imageUrl ? { url: imageUrl, alt: text(input.image?.alt, 200) || title } : null,
    published: Boolean(input.published),
    publishDate,
    seoTitle: text(input.seoTitle, 70),
    seoDescription: text(input.seoDescription, 170),
  };
}

const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/* ------------------------------------------------------------------ site content */

export const EMPTY_SITE_CONTENT = { announcements: [], hero: {}, images: {} };

/** Check and tidy site content (announcement bar, hero text, image overrides). */
export function cleanSiteContent(input = {}) {
  const announcements = (Array.isArray(input.announcements) ? input.announcements : [])
    .map((a) => text(a, 90)).filter(Boolean).slice(0, 8);
  const h = input.hero || {};
  const hero = Object.fromEntries(Object.entries({
    eyebrow: text(h.eyebrow, 90),
    title: text(h.title, 90),
    accent: text(h.accent, 60),
    text: text(h.text, 240),
  }).filter(([, v]) => v));
  const images = {};
  for (const [key, value] of Object.entries(input.images || {}).slice(0, 80)) {
    if (!/^[a-z0-9._-]{1,60}$/i.test(key)) continue;
    const url = safeUrl(value, { image: true });
    if (url && url.length <= 1000) images[key] = url;
  }
  return { announcements, hero, images };
}

/* ------------------------------------------------------------------ Shopify store */

export function createContentStore({ env = process.env, fetchImpl = fetch, now = () => new Date(), sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  const gql = (query, variables) => adminGraphql(query, variables, { env, fetchImpl });
  let blogId = null;

  async function findBlog() {
    if (blogId) return blogId;
    const data = await gql(
      `query ContentBlogs($query: String!) { blogs(first: 1, query: $query) { nodes { id handle } } }`,
      { query: `handle:${BLOG_HANDLE}` }
    );
    blogId = data.blogs.nodes.find((b) => b.handle === BLOG_HANDLE)?.id || null;
    return blogId;
  }

  async function ensureBlog() {
    if (await findBlog()) return blogId;
    const data = await gql(
      `mutation ContentBlogCreate($blog: BlogCreateInput!) { blogCreate(blog: $blog) { blog { id handle } userErrors { field message } } }`,
      { blog: { title: BLOG_TITLE, handle: BLOG_HANDLE, commentPolicy: 'CLOSED' } }
    );
    blogId = assertNoUserErrors(data.blogCreate, 'Blog set up nahi hua').blog.id;
    return blogId;
  }

  async function listPosts({ query = '' } = {}) {
    const id = await findBlog();
    if (!id) return [];
    const out = [];
    let after = null;
    for (let page = 0; page < 5; page += 1) {
      const data = await gql(
        `query ContentArticles($query: String!, $after: String) {
          articles(first: 100, after: $after, query: $query, sortKey: PUBLISHED_AT, reverse: true) {
            nodes { ${ARTICLE_FIELDS} }
            pageInfo { hasNextPage endCursor }
          }
        }`,
        { query: `blog_id:${numericId(id)}${query ? ` ${query}` : ''}`, after }
      );
      out.push(...data.articles.nodes.map(normalizePost));
      if (!data.articles.pageInfo.hasNextPage) break;
      after = data.articles.pageInfo.endCursor;
    }
    // Drafts (no date) first in the admin, then newest first.
    return out.sort((a, b) => String(b.publishedAt || b.updatedAt || '').localeCompare(String(a.publishedAt || a.updatedAt || '')));
  }

  async function getPost(id) {
    const data = await gql(`query ContentArticle($id: ID!) { article(id: $id) { ${ARTICLE_FIELDS} } }`, { id });
    return normalizePost(data.article);
  }

  function articleInput(post, { create }) {
    const metafields = [];
    if (post.seoTitle) metafields.push({ namespace: 'global', key: 'title_tag', type: 'single_line_text_field', value: post.seoTitle });
    if (post.seoDescription) metafields.push({ namespace: 'global', key: 'description_tag', type: 'multi_line_text_field', value: post.seoDescription });
    return {
      title: post.title,
      handle: post.handle,
      body: post.body,
      summary: post.summary ? `<p>${escapeHtml(post.summary)}</p>` : '',
      tags: post.tags,
      author: { name: post.author },
      isPublished: post.published,
      ...(post.published ? { publishDate: post.publishDate || now().toISOString() } : {}),
      ...(post.image ? { image: { url: post.image.url, altText: post.image.alt } } : {}),
      ...(metafields.length ? { metafields } : {}),
      ...(create ? {} : { redirectNewHandle: true }),
    };
  }

  async function savePost(input) {
    const post = cleanPostInput(input);
    const id = input.id ? String(input.id) : null;
    if (id) {
      need(/^gid:\/\/shopify\/Article\/\d+$/.test(id), 'Post nahi mila.');
      const data = await gql(
        `mutation ContentArticleUpdate($id: ID!, $article: ArticleUpdateInput!) {
          articleUpdate(id: $id, article: $article) { article { ${ARTICLE_FIELDS} } userErrors { field message } }
        }`,
        { id, article: articleInput(post, { create: false }) }
      );
      return normalizePost(assertNoUserErrors(data.articleUpdate, 'Post save nahi hua').article);
    }
    const data = await gql(
      `mutation ContentArticleCreate($article: ArticleCreateInput!) {
        articleCreate(article: $article) { article { ${ARTICLE_FIELDS} } userErrors { field message } }
      }`,
      { article: { blogId: await ensureBlog(), ...articleInput(post, { create: true }) } }
    );
    return normalizePost(assertNoUserErrors(data.articleCreate, 'Post save nahi hua').article);
  }

  async function deletePost(id) {
    need(/^gid:\/\/shopify\/Article\/\d+$/.test(String(id || '')), 'Post nahi mila.');
    const data = await gql(
      `mutation ContentArticleDelete($id: ID!) { articleDelete(id: $id) { deletedArticleId userErrors { field message } } }`,
      { id }
    );
    assertNoUserErrors(data.articleDelete, 'Post delete nahi hua');
    return { deleted: id };
  }

  async function ensureSiteDefinition() {
    const data = await gql(
      `query ContentSiteDefinition($type: String!) { metaobjectDefinitionByType(type: $type) { id } }`,
      { type: SITE_CONTENT_TYPE }
    );
    if (data.metaobjectDefinitionByType) return;
    const created = await gql(
      `mutation ContentSiteDefinitionCreate($definition: MetaobjectDefinitionCreateInput!) {
        metaobjectDefinitionCreate(definition: $definition) { metaobjectDefinition { id } userErrors { field message } }
      }`,
      {
        definition: {
          type: SITE_CONTENT_TYPE,
          name: 'Site content',
          description: 'Announcement bar, home hero text and site images, edited in the store admin.',
          access: { storefront: 'NONE' },
          fieldDefinitions: [{ key: 'data', name: 'Data', type: 'json', required: true }],
        },
      }
    );
    assertNoUserErrors(created.metaobjectDefinitionCreate, 'Site content set up nahi hua');
  }

  async function getSiteContent() {
    const data = await gql(
      `query ContentSite($handle: MetaobjectHandleInput!) { metaobjectByHandle(handle: $handle) { id updatedAt fields { key value } } }`,
      { handle: { type: SITE_CONTENT_TYPE, handle: SITE_CONTENT_HANDLE } }
    ).catch((error) => {
      // No definition yet means nothing was saved yet.
      if (/definition|not found|does not exist/i.test(error.message)) return { metaobjectByHandle: null };
      throw error;
    });
    const raw = data.metaobjectByHandle?.fields?.find((f) => f.key === 'data')?.value;
    let parsed = {};
    try { parsed = raw ? JSON.parse(raw) : {}; } catch { parsed = {}; }
    return { ...cleanSiteContent(parsed), updatedAt: data.metaobjectByHandle?.updatedAt || null };
  }

  /** Saves only the parts sent (announcements, hero and/or images); the rest stays as it was. */
  async function saveSiteContent(input = {}) {
    const current = await getSiteContent();
    const merged = {};
    for (const key of ['announcements', 'hero', 'images']) merged[key] = input[key] !== undefined ? input[key] : current[key];
    const content = cleanSiteContent(merged);
    await ensureSiteDefinition();
    const data = await gql(
      `mutation ContentSiteSave($handle: MetaobjectHandleInput!, $metaobject: MetaobjectUpsertInput!) {
        metaobjectUpsert(handle: $handle, metaobject: $metaobject) { metaobject { id } userErrors { field message } }
      }`,
      {
        handle: { type: SITE_CONTENT_TYPE, handle: SITE_CONTENT_HANDLE },
        metaobject: { fields: [{ key: 'data', value: JSON.stringify(content) }] },
      }
    );
    assertNoUserErrors(data.metaobjectUpsert, 'Content save nahi hua');
    return { ...content, updatedAt: now().toISOString() };
  }

  /** Upload one image (data URL) to Shopify Files and return its CDN URL. */
  async function uploadImage({ dataUrl, filename = 'blog-image' } = {}) {
    const m = /^data:(image\/(jpeg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
    need(m, 'Sirf JPG, PNG, WebP ya GIF photo upload karo.');
    const bytes = Buffer.from(m[3], 'base64');
    need(bytes.length > 0 && bytes.length <= MAX_UPLOAD_BYTES, 'Photo bahut badi hai (max 3 MB).');
    const mimeType = m[1];
    const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' }[mimeType];
    const safeName = `${slugify(String(filename).replace(/\.[a-z0-9]+$/i, '')) || 'image'}-${crypto.randomBytes(3).toString('hex')}.${ext}`;
    const staged = await gql(
      `mutation ContentStagedUpload($input: [StagedUploadInput!]!) {
        stagedUploadsCreate(input: $input) { stagedTargets { url resourceUrl parameters { name value } } userErrors { field message } }
      }`,
      { input: [{ resource: 'IMAGE', filename: safeName, mimeType, httpMethod: 'POST', fileSize: String(bytes.length) }] }
    );
    const target = assertNoUserErrors(staged.stagedUploadsCreate, 'Photo upload nahi hua').stagedTargets?.[0];
    if (!target) throw bad('Photo upload nahi hua.', 502, 'upload_failed');
    const form = new FormData();
    for (const p of target.parameters) form.append(p.name, p.value);
    form.append('file', new Blob([bytes], { type: mimeType }), safeName);
    const res = await fetchImpl(target.url, { method: 'POST', body: form });
    if (!res.ok && res.status !== 201 && res.status !== 204) throw bad('Photo upload nahi hua. Dobara try karo.', 502, 'upload_failed');
    const created = await gql(
      `mutation ContentFileCreate($files: [FileCreateInput!]!) {
        fileCreate(files: $files) { files { id preview { image { url } } } userErrors { field message } }
      }`,
      { files: [{ originalSource: target.resourceUrl, contentType: 'IMAGE', alt: text(filename, 200) }] }
    );
    const file = assertNoUserErrors(created.fileCreate, 'Photo save nahi hui').files?.[0];
    if (file?.preview?.image?.url) return { url: file.preview.image.url };
    // Shopify processes new images for a few seconds before the CDN address exists.
    for (let i = 0; i < 12; i += 1) {
      await sleep(800);
      const data = await gql(`query ContentFile($ids: [ID!]!) { nodes(ids: $ids) { id ... on MediaImage { image { url } } } }`, { ids: [file.id] });
      const url = data.nodes?.[0]?.image?.url;
      if (url) return { url };
    }
    throw bad('Photo abhi process ho rahi hai. 10 second baad dobara try karo.', 504, 'upload_processing');
  }

  /** Ask Vercel to rebuild the site so new posts get their crawlable HTML and sitemap entry. */
  async function rebuild() {
    const hook = env.VERCEL_DEPLOY_HOOK_URL;
    if (!hook || !/^https:\/\/api\.vercel\.com\//.test(hook)) return false;
    try {
      const res = await fetchImpl(hook, { method: 'POST' });
      return res.ok;
    } catch {
      return false;
    }
  }

  return {
    // admin
    async postsList() { return { posts: await listPosts(), rebuildConfigured: Boolean(env.VERCEL_DEPLOY_HOOK_URL) }; },
    async postGet({ id } = {}) {
      need(/^gid:\/\/shopify\/Article\/\d+$/.test(String(id || '')), 'Post nahi mila.');
      const post = await getPost(id);
      if (!post) throw bad('Post nahi mila.', 404, 'not_found');
      return { post };
    },
    async postSave(body = {}) {
      const post = await savePost(body);
      return { post, rebuilding: await rebuild() };
    },
    async postDelete({ id } = {}) {
      const result = await deletePost(id);
      return { ...result, rebuilding: await rebuild() };
    },
    async siteGet() { return { content: await getSiteContent() }; },
    async siteSave(body = {}) { return { content: await saveSiteContent(body.content || body) }; },
    async upload(body = {}) { return uploadImage(body); },
    // public (only published content)
    async publicPosts() {
      const at = now();
      return (await listPosts({ query: 'published_status:published' })).filter((p) => isLive(p, at));
    },
    async publicPost(handle) {
      const h = slugify(handle);
      if (!h) return null;
      const id = await findBlog();
      if (!id) return null;
      const data = await gql(
        `query ContentArticleByHandle($query: String!) { articles(first: 1, query: $query) { nodes { ${ARTICLE_FIELDS} } } }`,
        { query: `blog_id:${numericId(id)} handle:${h}` }
      );
      const post = normalizePost(data.articles.nodes.find((a) => a.handle === h));
      return post && isLive(post, now()) ? post : null;
    },
    publicSite: getSiteContent,
  };
}
