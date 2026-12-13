// Vercel serverless function: the artist (vendor) dashboard API.
// Uses the same Shopify app keys as /api/admin plus the Storefront token
// (VITE_SHOPIFY_STOREFRONT_TOKEN) to check the artist's customer login.
import { createArtistHandler } from '../server/admin/artistRouter.js';

export default createArtistHandler();
