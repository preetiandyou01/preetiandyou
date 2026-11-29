/* eslint-disable react/only-export-components -- useStore is the public hook for this provider */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import seed from '../data/seed.json';
import { KEYS, read, write, remove } from '../lib/storage';
import { orderId } from '../lib/format';
import * as shopify from '../lib/shopify';

const StoreContext = createContext(null);

const FREE_SHIPPING_ABOVE = 499;
const SHIPPING_FEE = 49;
const COUPONS = { NEW100: { type: 'flat', value: 100 } };

const emptyCart = () => ({
  id: null,
  lines: [],
  subtotal: 0,
  discount: 0,
  shipping: 0,
  total: 0,
  totalQuantity: 0,
  currency: 'INR',
  discountCodes: [],
  checkoutUrl: null,
});

function normalizeSeedProduct(p) {
  const price = Number(p.price) || 0;
  const compareAt = p.compareAtPrice ? Number(p.compareAtPrice) : null;
  const sizes = p.sizes?.length ? p.sizes : ['Free'];
  return {
    ...p,
    legacyId: p.id,
    id: `legacy-${p.id}`,
    productType: p.type || p.design || '',
    vendor: p.brand || 'preetiandyou',
    tags: [p.gender, p.type, p.design, p.fit, ...(p.homepageSection?.split(',') || [])].filter(Boolean),
    price,
    compareAtPrice: compareAt,
    currency: 'INR',
    images: p.images || [],
    variants: sizes.map((size) => ({
      id: `legacy-${p.id}-${size}`,
      title: size === 'Free' ? 'Free Size' : size,
      sku: p.sku,
      available: Number(p.stock) > 0,
      quantityAvailable: p.stock,
      price,
      compareAtPrice: compareAt,
      image: p.images?.[0] || '',
      options: { Size: size, Colour: p.color || '' },
    })),
    options: { Size: sizes, Colour: p.color ? [p.color] : [] },
    available: Number(p.stock) > 0,
  };
}

function normalizeShopifyOrder(node) {
  return {
    id: node.id,
    name: node.name,
    date: node.createdAt,
    total: Number(node.totalPrice?.amount || 0),
    currency: node.totalPrice?.currencyCode || 'INR',
    status: node.financialStatus || 'PAID',
    fulfillment: node.fulfillmentStatus || 'UNFULFILLED',
    items: (node.lineItems?.edges || []).map(({ node: item }) => ({
      title: item.title,
      quantity: item.quantity,
      image: item.image?.url || '',
      price: Number(item.originalUnitPrice?.amount || 0),
    })),
  };
}

function recalcLocalCart(lines, couponCode) {
  const subtotal = lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
  const coupon = COUPONS[couponCode];
  const discount = coupon ? (coupon.type === 'flat' ? coupon.value : (subtotal * coupon.value) / 100) : 0;
  const discounted = Math.max(0, subtotal - discount);
  const shipping = discounted >= FREE_SHIPPING_ABOVE || discounted === 0 ? 0 : SHIPPING_FEE;
  return {
    id: null,
    lines,
    subtotal,
    discount,
    shipping,
    total: discounted + shipping,
    totalQuantity: lines.reduce((sum, line) => sum + line.quantity, 0),
    currency: 'INR',
    discountCodes: couponCode ? [{ code: couponCode, applicable: true }] : [],
    checkoutUrl: null,
  };
}

export function StoreProvider({ children }) {
  const [products, setProducts] = useState(() => seed.products.map(normalizeSeedProduct));
  const [categories] = useState(seed.categories);
  const [loading, setLoading] = useState(shopify.isShopifyConfigured);
  const [cart, setCart] = useState(() => read(KEYS.cart, null) || emptyCart());
  const [wishlist, setWishlist] = useState(() => read(KEYS.wishlist, []));
  const [user, setUser] = useState(() => read(KEYS.user, null));
  const [orders, setOrders] = useState(() => read(KEYS.orders, []));
  const [recent, setRecent] = useState(() => read(KEYS.recent, []));
  const [couponCode, setCouponCode] = useState(() => read(KEYS.coupon, ''));
  const [dataSource, setDataSource] = useState('demo');
  const [toasts, setToasts] = useState([]);
  const toastTimers = useRef([]);

  const toast = useCallback((message, type = 'success') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((prev) => [...prev, { id, message, type }]);
    toastTimers.current.push(setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3200));
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => () => toastTimers.current.forEach(clearTimeout), []);

  // Load live Shopify catalogue, existing cart and customer session.
  useEffect(() => {
    let cancelled = false;
    async function hydrate() {
      if (!shopify.isShopifyConfigured) {
        setLoading(false);
        return;
      }
      try {
        const live = await shopify.fetchProducts({ first: 250 });
        if (!cancelled && live.length) {
          // A cart built from demo products cannot be checked out on Shopify.
          const storedCart = read(KEYS.cart, null);
          if (storedCart?.lines?.some((line) => String(line.id).startsWith('legacy-'))) {
            setCart(emptyCart());
            remove(KEYS.cartId);
            setCouponCode('');
          }
          setProducts(live);
          setDataSource('shopify');
          write('greyoca.source', 'shopify');
        }
      } catch (error) {
        if (!cancelled) toast(`Shopify catalogue unavailable: ${error.message}`, 'error');
      }

      const cartId = read(KEYS.cartId, null);
      if (cartId) {
        try {
          const liveCart = await shopify.getCart(cartId);
          if (!cancelled && liveCart) {
            setCart({ ...liveCart, shipping: 0, discount: 0 });
          }
        } catch {
          remove(KEYS.cartId);
        }
      }

      const token = read(KEYS.token, null);
      if (token) {
        try {
          const customer = await shopify.fetchCustomer(token);
          if (!cancelled && customer) {
            const normalized = { ...customer, addresses: customer.addresses?.edges?.map((e) => e.node) || [] };
            setUser(normalized);
            write(KEYS.user, normalized);
            setOrders((customer.orders?.edges || []).map(({ node }) => normalizeShopifyOrder(node)));
          }
        } catch {
          remove(KEYS.token);
          if (!cancelled) setUser(null);
        }
      }
      if (!cancelled) setLoading(false);
    }
    hydrate();
    return () => {
      cancelled = true;
    };
  }, [toast]);

  useEffect(() => write(KEYS.wishlist, wishlist), [wishlist]);
  useEffect(() => write(KEYS.recent, recent), [recent]);
  useEffect(() => write(KEYS.coupon, couponCode), [couponCode]);
  useEffect(() => {
    if (dataSource !== 'shopify') write(KEYS.cart, cart);
  }, [cart, dataSource]);
  useEffect(() => write(KEYS.orders, orders), [orders]);

  /* ------------------------------- catalogue ----------------------------- */

  const getProduct = useCallback(
    (handleOrId) => products.find((p) => p.handle === handleOrId || String(p.legacyId) === String(handleOrId)),
    [products]
  );

  const getProductAsync = useCallback(
    async (handle) => {
      const local = getProduct(handle);
      if (local) return local;
      if (dataSource === 'shopify') {
        try {
          const product = await shopify.fetchProduct(handle);
          return product || null;
        } catch {
          return null;
        }
      }
      return null;
    },
    [getProduct, dataSource]
  );

  const searchProducts = useCallback(
    (query) => {
      const q = query.trim().toLowerCase();
      if (!q) return [];
      return products
        .filter((p) =>
          [p.title, p.productType, p.vendor, p.color, p.sku, ...(p.tags || [])]
            .join(' ')
            .toLowerCase()
            .includes(q)
        )
        .slice(0, 12);
    },
    [products]
  );

  const trackView = useCallback((product) => {
    setRecent((prev) => [product.handle, ...prev.filter((h) => h !== product.handle)].slice(0, 8));
  }, []);

  /* --------------------------------- cart -------------------------------- */

  const addToCart = useCallback(
    async (product, variant, quantity = 1) => {
      const chosen = variant || product.variants?.[0];
      if (!chosen) return;
      if (dataSource === 'shopify' && !String(chosen.id).startsWith('legacy-')) {
        try {
          let next;
          if (cart.id) {
            next = await shopify.addLines(cart.id, [{ merchandiseId: chosen.id, quantity }]);
          } else {
            next = await shopify.createCart(
              [{ merchandiseId: chosen.id, quantity }],
              couponCode ? [couponCode] : []
            );
            if (next?.id) write(KEYS.cartId, next.id);
          }
          if (next) {
            setCart({ ...next, shipping: 0, discount: 0 });
            toast('Added to your bag');
            return;
          }
        } catch (error) {
          toast(error.message, 'error');
          return;
        }
      }
      setCart((prev) => {
        const existing = prev.lines.find((line) => line.variantId === chosen.id);
        const lines = existing
          ? prev.lines.map((line) =>
              line.variantId === chosen.id ? { ...line, quantity: line.quantity + quantity } : line
            )
          : [
              ...prev.lines,
              {
                id: chosen.id,
                variantId: chosen.id,
                productId: product.id,
                handle: product.handle,
                title: product.title,
                variantTitle: chosen.title === 'Default Title' ? '' : chosen.title,
                image: chosen.image || product.images?.[0] || '',
                price: chosen.price ?? product.price,
                quantity,
              },
            ];
        return recalcLocalCart(lines, couponCode);
      });
      toast('Added to your bag');
    },
    [cart.id, couponCode, toast, dataSource]
  );

  const removeLine = useCallback(
    async (lineId) => {
      if (dataSource === 'shopify' && cart.id && !String(lineId).startsWith('legacy-')) {
        try {
          const next = await shopify.removeLines(cart.id, [lineId]);
          setCart({ ...next, shipping: 0, discount: 0 });
        } catch (error) {
          toast(error.message, 'error');
        }
      } else {
        setCart((prev) => recalcLocalCart(prev.lines.filter((line) => line.id !== lineId), couponCode));
      }
      toast('Removed from your bag', 'info');
    },
    [cart.id, couponCode, toast, dataSource]
  );

  const updateQuantity = useCallback(
    async (lineId, quantity) => {
      if (dataSource === 'shopify' && cart.id && !String(lineId).startsWith('legacy-')) {
        if (quantity <= 0) return removeLine(lineId);
        try {
          const next = await shopify.updateLines(cart.id, [{ id: lineId, quantity }]);
          setCart({ ...next, shipping: 0, discount: 0 });
        } catch (error) {
          toast(error.message, 'error');
        }
        return;
      }
      setCart((prev) => {
        const lines =
          quantity <= 0
            ? prev.lines.filter((line) => line.id !== lineId)
            : prev.lines.map((line) => (line.id === lineId ? { ...line, quantity } : line));
        return recalcLocalCart(lines, couponCode);
      });
    },
    [cart.id, couponCode, toast, removeLine, dataSource]
  );

  const clearCart = useCallback(() => {
    setCart(emptyCart());
    remove(KEYS.cartId);
    setCouponCode('');
  }, []);

  const applyCoupon = useCallback(
    async (code) => {
      const normalized = String(code || '').trim().toUpperCase();
      if (!normalized) {
        setCouponCode('');
        toast('Coupon removed', 'info');
        return false;
      }
      if (dataSource === 'shopify' && cart.id) {
        try {
          const next = await shopify.setDiscountCodes(cart.id, [normalized]);
          const ok = next.discountCodes?.some((d) => d.code.toUpperCase() === normalized && d.applicable);
          setCart({ ...next, shipping: 0, discount: 0 });
          if (ok) {
            setCouponCode(normalized);
            toast('Coupon applied');
          } else toast('This coupon is not applicable', 'error');
          return ok;
        } catch (error) {
          toast(error.message, 'error');
          return false;
        }
      }
      if (COUPONS[normalized]) {
        setCouponCode(normalized);
        setCart((prev) => recalcLocalCart(prev.lines, normalized));
        toast('Coupon applied');
        return true;
      }
      toast('Invalid coupon code', 'error');
      return false;
    },
    [cart.id, toast, dataSource]
  );

  /* -------------------------------- wishlist ----------------------------- */

  const toggleWishlist = useCallback(
    (product) => {
      const handle = product.handle;
      const exists = wishlist.includes(handle);
      setWishlist((prev) => (exists ? prev.filter((h) => h !== handle) : [handle, ...prev]));
      toast(exists ? 'Removed from your wishlist' : 'Saved to your wishlist');
      return !exists;
    },
    [wishlist, toast]
  );

  /* -------------------------------- account ------------------------------ */

  const login = useCallback(
    async (email, password) => {
      if (dataSource === 'shopify') {
        const access = await shopify.customerLogin(email, password);
        const customer = await shopify.fetchCustomer(access.accessToken);
        const normalized = { ...customer, addresses: customer.addresses?.edges?.map((e) => e.node) || [] };
        write(KEYS.token, access.accessToken);
        setUser(normalized);
        setOrders((customer.orders?.edges || []).map(({ node }) => normalizeShopifyOrder(node)));
        return normalized;
      }
      const account = {
        id: `demo-${email}`,
        email,
        firstName: email.split('@')[0].replace(/[._]/g, ' '),
        lastName: '',
        displayName: email.split('@')[0],
        phone: '',
        addresses: read(KEYS.user, null)?.addresses || [],
      };
      setUser(account);
      return account;
    },
    [dataSource]
  );

  const register = useCallback(
    async ({ firstName, lastName, email, password }) => {
      if (dataSource === 'shopify') {
        await shopify.customerRegister({ firstName, lastName, email, password });
        return login(email, password);
      }
      const account = {
        id: `demo-${email}`,
        email,
        firstName,
        lastName,
        displayName: firstName,
        phone: '',
        addresses: [],
      };
      setUser(account);
      return account;
    },
    [login, dataSource]
  );

  const logout = useCallback(async () => {
    const token = read(KEYS.token, null);
    if (token) await shopify.customerLogout(token);
    remove(KEYS.token);
    setUser(null);
    toast('You have been signed out', 'info');
  }, [toast]);

  useEffect(() => write(KEYS.user, user), [user]);

  const forgotPassword = useCallback(async (email) => {
    if (dataSource === 'shopify') await shopify.customerRecover(email);
  }, [dataSource]);

  const updateProfile = useCallback(
    async (input) => {
      const token = read(KEYS.token, null);
      if (dataSource === 'shopify' && token) {
        const updated = await shopify.updateCustomer(token, input);
        setUser((prev) => ({ ...prev, ...updated }));
      } else {
        setUser((prev) => ({ ...prev, ...input }));
      }
      toast('Profile updated');
    },
    [toast, dataSource]
  );

  const addAddress = useCallback(
    async (address) => {
      const token = read(KEYS.token, null);
      let createdId;
      if (dataSource === 'shopify' && token) {
        const created = await shopify.createAddress(token, address);
        createdId = created?.id;
        const customer = await shopify.fetchCustomer(token);
        setUser({ ...customer, addresses: customer.addresses?.edges?.map((e) => e.node) || [] });
      } else {
        createdId = `addr-${Date.now()}`;
        setUser((prev) => ({
          ...prev,
          addresses: [...(prev?.addresses || []), { ...address, id: createdId, isDefault: !(prev?.addresses || []).length }],
        }));
      }
      toast('Address saved');
      return createdId;
    },
    [toast, dataSource]
  );

  const removeAddress = useCallback(
    async (id) => {
      const token = read(KEYS.token, null);
      if (dataSource === 'shopify' && token && !String(id).startsWith('addr-')) {
        await shopify.deleteAddress(token, id);
        const customer = await shopify.fetchCustomer(token);
        setUser({ ...customer, addresses: customer.addresses?.edges?.map((e) => e.node) || [] });
      } else {
        setUser((prev) => ({ ...prev, addresses: (prev?.addresses || []).filter((a) => a.id !== id) }));
      }
      toast('Address removed', 'info');
    },
    [toast, dataSource]
  );

  const makeDefaultAddress = useCallback(
    async (id) => {
      const token = read(KEYS.token, null);
      if (dataSource === 'shopify' && token && !String(id).startsWith('addr-')) {
        await shopify.setDefaultAddress(token, id);
        const customer = await shopify.fetchCustomer(token);
        setUser({ ...customer, addresses: customer.addresses?.edges?.map((e) => e.node) || [] });
      } else {
        setUser((prev) => ({
          ...prev,
          addresses: (prev?.addresses || []).map((a) => ({ ...a, isDefault: a.id === id })),
        }));
      }
    },
    [dataSource]
  );

  const placeDemoOrder = useCallback(
    (address, paymentMethod = 'Demo Checkout') => {
      const order = {
        id: orderId(),
        name: `#GRY${Date.now().toString().slice(-8)}`,
        date: new Date().toISOString(),
        total: cart.total,
        subtotal: cart.subtotal,
        discount: cart.discount,
        shipping: cart.shipping,
        currency: 'INR',
        status: 'PAID',
        fulfillment: 'UNFULFILLED',
        paymentMethod,
        address,
        couponCode,
        items: cart.lines.map((line) => ({
          title: line.title,
          variantTitle: line.variantTitle,
          quantity: line.quantity,
          image: line.image,
          price: line.price,
        })),
      };
      setOrders((prev) => [order, ...prev]);
      clearCart();
      return order;
    },
    [cart, couponCode, clearCart]
  );

  const value = useMemo(
    () => ({
      products,
      categories,
      loading,
      cart,
      wishlist,
      user,
      orders,
      recent,
      couponCode,
      toasts,
      toast,
      dismissToast,
      isShopify: dataSource === 'shopify',
      dataSource,
      getProduct,
      getProductAsync,
      searchProducts,
      trackView,
      addToCart,
      updateQuantity,
      removeLine,
      clearCart,
      applyCoupon,
      toggleWishlist,
      login,
      register,
      logout,
      forgotPassword,
      updateProfile,
      addAddress,
      removeAddress,
      makeDefaultAddress,
      placeDemoOrder,
    }),
    [
      products, categories, loading, cart, wishlist, user, orders, recent, couponCode, toasts,
      dataSource, toast, dismissToast, getProduct, getProductAsync, searchProducts, trackView, addToCart,
      updateQuantity, removeLine, clearCart, applyCoupon, toggleWishlist, login, register,
      logout, forgotPassword, updateProfile, addAddress, removeAddress, makeDefaultAddress, placeDemoOrder,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const context = useContext(StoreContext);
  if (!context) throw new Error('useStore must be used inside StoreProvider');
  return context;
}
