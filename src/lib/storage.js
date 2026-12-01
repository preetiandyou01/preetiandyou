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
  cart: 'preetiandyou.cart',
  cartId: 'preetiandyou.shopifyCartId',
  wishlist: 'preetiandyou.wishlist',
  user: 'preetiandyou.user',
  token: 'preetiandyou.customerToken',
  orders: 'preetiandyou.orders',
  recent: 'preetiandyou.recentlyViewed',
  coupon: 'preetiandyou.coupon',
};
