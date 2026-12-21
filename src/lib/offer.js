/*
 * The new-customer offer shown in the welcome popup, the announcement bar and the bag.
 * The code itself lives in Shopify (Discounts > WELCOME100): ₹100 off, minimum
 * ₹600, one use per customer. Change it there and here together.
 * ₹600 so that after the ₹100 off the order is still ₹500+ and delivery stays free
 * (src/lib/delivery.js).
 */
export const WELCOME = { code: 'WELCOME100', amount: 100, min: 600 };

/** How much more the bag needs before WELCOME100 unlocks (0 when it already does). */
export function welcomeShortfall(subtotal) {
  return Math.max(0, Math.ceil(WELCOME.min - (Number(subtotal) || 0)));
}
