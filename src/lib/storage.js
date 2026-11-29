export const read = (key, fallback) => {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
};

export const write = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable (private mode / quota) */
  }
};

export const remove = (key) => {
  try {
    localStorage.removeItem(key);
  } catch {
    /* no-op */
  }
};

export const KEYS = {
  cart: 'greyoca.cart',
  cartId: 'greyoca.shopifyCartId',
  wishlist: 'greyoca.wishlist',
  user: 'greyoca.user',
  token: 'greyoca.customerToken',
  orders: 'greyoca.orders',
  recent: 'greyoca.recentlyViewed',
  coupon: 'greyoca.coupon',
};
