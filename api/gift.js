// Vercel serverless function: gift links (send a gift without knowing the address).
// Uses the same Shopify app keys as /api/admin. See server/admin/giftRouter.js.
import { createGiftHandler } from '../server/admin/giftRouter.js';

export default createGiftHandler();
