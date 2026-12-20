// Vercel serverless function: digital gifts (build, preview, view, answer).
// Uses the same Shopify app keys as /api/admin. See server/admin/momentRouter.js.
import { createMomentHandler } from '../server/admin/momentRouter.js';

export default createMomentHandler();
