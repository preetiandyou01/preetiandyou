// Vercel serverless function: corporate / new joinee kit enquiry form.
// Uses the same Shopify app keys as /api/admin. See server/admin/enquiryRouter.js.
import { createEnquiryHandler } from '../server/admin/enquiryRouter.js';

export default createEnquiryHandler();
