// Vercel serverless function: public, read-only site content and blog posts.
// Uses the same Shopify app keys as /api/admin. See server/admin/contentRouter.js.
import { createContentHandler } from '../server/admin/contentRouter.js';

export default createContentHandler();
