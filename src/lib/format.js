export const formatPrice = (amount, currency = 'INR') => {
  if (amount === null || amount === undefined || Number.isNaN(Number(amount))) return '—';
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(Number(amount));
  } catch {
    return `${currency} ${Number(amount).toFixed(2)}`;
  }
};

export const discountPercent = (price, compareAt) => {
  if (!compareAt || compareAt <= price) return 0;
  return Math.round(((compareAt - price) / compareAt) * 100);
};

export const truncate = (text, max = 160) =>
  text && text.length > max ? `${text.slice(0, max).trim()}…` : text || '';

export const slugify = (value = '') =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export const orderId = () =>
  `GRY${Date.now().toString().slice(-8)}${Math.floor(Math.random() * 90 + 10)}`;

export const formatDate = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

export const notifyMessages = {
  added: 'Added to your bag',
  removed: 'Removed from your bag',
  wishlisted: 'Saved to your wishlist',
  unlisted: 'Removed from your wishlist',
};
