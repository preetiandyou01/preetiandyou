// Public site content and blog posts, served by /api/content (see server/admin/contentRouter.js).
// Everything here is read-only and fails soft: if the API is down the site keeps its built-in content.

const memo = new Map();

async function getJson(query) {
  const res = await fetch(`/api/content?${query}`, { headers: { Accept: 'application/json' } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error('Content is not available right now.');
  return res.json();
}

/** Fetch once per page load and share the promise. */
function cached(key, load) {
  if (!memo.has(key)) memo.set(key, load().catch((error) => { memo.delete(key); throw error; }));
  return memo.get(key);
}

export const fetchSiteContent = () => cached('site', async () => (await getJson('type=site'))?.content || null);
export const fetchPosts = () => cached('posts', async () => (await getJson('type=posts'))?.posts || []);
export const fetchPost = (handle) => cached(`post:${handle}`, async () => (await getJson(`type=post&handle=${encodeURIComponent(handle)}`))?.post || null);

/** Forget cached answers (the admin calls this after saving so its own preview is fresh). */
export const clearContentCache = () => memo.clear();
