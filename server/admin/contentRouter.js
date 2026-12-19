// Public, read-only content API: GET /api/content?type=site | posts | post&handle=<slug>
// Visitors' browsers read the announcement bar, hero text, site images and
// published blog posts from here. Only published posts are ever returned, and
// responses are cached at Vercel's edge so Shopify is not asked on every visit.
import { createContentStore } from './content.js';
import { isShopifyAdminConfigured } from './shopify.js';
import { sanitizeHtml } from './sanitize.js';

function send(res, status, body, cdnCache) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (cdnCache) {
    // Browsers always ask again (cheap, answered by Vercel's edge); only the edge keeps a copy,
    // so a change saved in the admin reaches every visitor within about a minute.
    res.setHeader('Cache-Control', 'public, no-cache');
    res.setHeader('Vercel-CDN-Cache-Control', cdnCache);
  } else {
    res.setHeader('Cache-Control', 'no-store');
  }
  res.end(JSON.stringify(body));
}

// Vercel's edge keeps an answer 1 minute, then refreshes it in the background (serving the old one meanwhile, up to 10 minutes).
const CACHE = 'max-age=60, stale-while-revalidate=600';

/** Post fields a visitor needs (no ids or drafts). */
export const publicPost = (p, { withBody = false } = {}) => ({
  handle: p.handle,
  title: p.title,
  excerpt: p.excerpt,
  tags: p.tags,
  author: p.author,
  image: p.image,
  publishedAt: p.publishedAt,
  updatedAt: p.updatedAt,
  readingMinutes: p.readingMinutes,
  seoTitle: p.seoTitle,
  seoDescription: p.seoDescription,
  // Cleaned again on the way out, in case a post was edited directly in Shopify.
  ...(withBody ? { body: sanitizeHtml(p.body) } : {}),
});

export function createContentHandler({ env = process.env, fetchImpl = fetch, now } = {}) {
  const store = createContentStore({ env, fetchImpl, ...(now ? { now } : {}) });
  return async function handler(req, res) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'Use GET.' });
    const url = new URL(req.url, 'http://local');
    const type = url.searchParams.get('type') || '';
    // Without Shopify keys the site simply uses its built-in content.
    if (!isShopifyAdminConfigured(env)) {
      if (type === 'site') return send(res, 200, { content: null }, CACHE);
      if (type === 'posts') return send(res, 200, { posts: [] }, CACHE);
      if (type === 'post') return send(res, 404, { error: 'Not found.' }, CACHE);
    }
    try {
      if (type === 'site') return send(res, 200, { content: await store.publicSite() }, CACHE);
      if (type === 'posts') return send(res, 200, { posts: (await store.publicPosts()).map((p) => publicPost(p)) }, CACHE);
      if (type === 'post') {
        const post = await store.publicPost(url.searchParams.get('handle'));
        return post ? send(res, 200, { post: publicPost(post, { withBody: true }) }, CACHE) : send(res, 404, { error: 'Not found.' }, CACHE);
      }
      return send(res, 400, { error: 'Unknown type.' });
    } catch (error) {
      console.error('[content api]', error);
      // Short cache so a Shopify hiccup does not stick, but visitors still get a quick answer.
      return send(res, 503, { error: 'Content is not available right now.' }, 'max-age=10');
    }
  };
}
