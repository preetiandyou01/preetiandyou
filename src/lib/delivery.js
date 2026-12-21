// Delivery charge, used by the bag, checkout, gift links and admin orders.
// Orders of ₹500 or more (after discounts) ship free; smaller orders pay ₹100.
// Shopify checkout has the same rule as two shipping rates in Settings > Shipping.
export const DELIVERY = { freeFrom: 500, fee: 100 };

export const FREE_DELIVERY_TEXT = `Free delivery on orders of ₹${DELIVERY.freeFrom}+`;

/** Delivery charge for an order whose items cost `itemsTotal` (after discounts). */
export function deliveryFee(itemsTotal) {
  const value = Number(itemsTotal) || 0;
  return value > 0 && value < DELIVERY.freeFrom ? DELIVERY.fee : 0;
}

/** How much more to add for free delivery (0 once it is free). */
export function freeDeliveryShortfall(itemsTotal) {
  const value = Number(itemsTotal) || 0;
  return value > 0 && value < DELIVERY.freeFrom ? Math.ceil(DELIVERY.freeFrom - value) : 0;
}
