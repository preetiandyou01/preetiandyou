// Vercel serverless function: customer reviews (GET approved, POST new).
// Uses the same Shopify app keys as /api/admin. See server/admin/reviewRouter.js.
import { createReviewHandler } from '../server/admin/reviewRouter.js';

export default createReviewHandler();
