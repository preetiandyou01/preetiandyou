// Vercel serverless function: the store admin's business manager API.
// Setup (Vercel → Project → Settings → Environment Variables):
//   ADMIN_EMAIL, ADMIN_PASSWORD               your admin sign-in
//   SHOPIFY_CLIENT_ID, SHOPIFY_CLIENT_SECRET  Shopify app keys (see docs/ADMIN-SETUP.md)
import { createAdminHandler } from '../server/admin/router.js';

export default createAdminHandler();
