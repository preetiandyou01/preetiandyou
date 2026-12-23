// Vercel serverless function: online payment with Razorpay, then the Shopify order.
// Needs RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET (server-only). See server/admin/payRouter.js.
import { createPayHandler } from '../server/admin/payRouter.js';

export default createPayHandler();
