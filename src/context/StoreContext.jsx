/* eslint-disable react/only-export-components -- useStore is the public hook for this provider */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import seed from '../data/seed.json';
import { KEYS, read, write, remove } from '../lib/storage';
import { orderId } from '../lib/format';
import * as shopify from '../lib/shopify';
import { WELCOME, welcomeShortfall } from '../lib/offer';
import { deliveryFee } from '../lib/delivery';

const StoreContext = createContext(null);

const COUPONS = { NEW100: { type: 'flat', value: 100 }, [WELCOME.code]: { type: 'flat', value: WELCOME.amount, min: WELCOME.min } };
// Customer accounts always use Shopify when Storefront credentials exist,
// even when the catalogue is empty and the product grid is in demo mode.
const customerApi = shopify.isShopifyConfigured;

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
    vendor: p.brand || 'Preeti & You',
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
    date: node.processedAt || node.createdAt,
    total: Number(node.totalPrice?.amount || 0),
    currency: node.totalPrice?.currencyCode || 'INR',
    status: node.financialStatus || 'PAID',
    fulfillment: node.fulfillmentStatus || 'UNFULFILLED',
    items: (node.lineItems?.edges || []).map(({ node: item }) => ({
      title: item.title,
      quantity: item.quantity,
      image: item.variant?.image?.url || '',
      price: Number(
        item.variant?.price?.amount ||
          (item.originalTotalPrice ? Number(item.originalTotalPrice.amount) / (item.quantity || 1) : 0)
      ),
    })),
  };
}

function normalizeCustomer(customer) {
  if (!customer) return null;
  const defaultId = customer.defaultAddress?.id;
  return {
    ...customer,
    displayName: customer.displayName || [customer.firstName, customer.lastName].filter(Boolean).join(' ') || customer.email,
    addresses: (customer.addresses?.edges || []).map(({ node }) => ({
      ...node,
      isDefault: node.id === defaultId,
    })),
  };
}

function recalcLocalCart(lines, couponCode) {
  const subtotal = lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
  const coupon = COUPONS[couponCode];
  const discount = coupon && !(coupon.min && subtotal < coupon.min) ? (coupon.type === 'flat' ? coupon.value : (subtotal * coupon.value) / 100) : 0;
  const discounted = Math.max(0, subtotal - discount);
  const shipping = deliveryFee(discounted); // free from ₹500 (src/lib/delivery.js)
  return {
    id: null,
    lines,
    subtotal,
    discount,
    shipping,
    total: discounted + shipping,
    totalQuantity: lines.reduce((sum, line) => sum + line.quantity, 0),
    currency: 'INR',
    discountCodes: couponCode ? [{ code: couponCode, applicable: discount > 0 }] : [],
    checkoutUrl: null,
  };
}

export const HAMPER_ITEM_TAG = 'hamper-item';
export const isHamperItem = (p) => (p.tags || []).some((t) => String(t).toLowerCase() === HAMPER_ITEM_TAG);

export function StoreProvider({ children }) {
  // With Shopify connected, the catalogue is exactly what Shopify publishes:
  // no demo products, even when nothing is published.
  const [allProducts, setProducts] = useState(() =>
    shopify.isShopifyConfigured ? [] : seed.products.map(normalizeSeedProduct)
  );
  // Single items for the Build Your Hamper page (tag "hamper-item") are kept
  // out of the shop, home rows and search; they are only sold inside a hamper.
  const products = useMemo(() => allProducts.filter((p) => !isHamperItem(p)), [allProducts]);
  const hamperItems = useMemo(() => allProducts.filter(isHamperItem), [allProducts]);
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
        const live = await shopify.fetchAllProducts();
        if (!cancelled) {
          // A cart built from demo products cannot be checked out on Shopify.
          const storedCart = read(KEYS.cart, null);
          if (storedCart?.lines?.some((line) => String(line.id).startsWith('legacy-'))) {
            setCart(emptyCart());
            remove(KEYS.cartId);
            setCouponCode('');
          }
          setProducts(live);
          setDataSource('shopify');
          write('preetiandyou.source', 'shopify');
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
      if (customerApi && token) {
        try {
          const customer = await shopify.fetchCustomer(token);
          if (!cancelled) {
            if (customer) {
              const normalized = normalizeCustomer(customer);
              setUser(normalized);
              write(KEYS.user, normalized);
              setOrders((customer.orders?.edges || []).map(({ node }) => normalizeShopifyOrder(node)));
            } else {
              remove(KEYS.token);
              setUser(null);
              setOrders([]);
            }
          }
        } catch {
          remove(KEYS.token);
          if (!cancelled) {
            setUser(null);
            setOrders([]);
          }
        }
      } else if (customerApi && !token) {
        // Old demo sessions must not appear as signed-in Shopify customers.
        setUser(null);
        setOrders([]);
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
    (handleOrId) => allProducts.find((p) => p.handle === handleOrId || String(p.legacyId) === String(handleOrId)),
    [allProducts]
  );

  const getProductAsync = useCallback(
    async (handle) => {
      const local = getProduct(handle);
      if (local) return local;
      // Ask Shopify for this one product even before the whole catalogue has loaded:
      // shoppers from an ad land straight on a product page.
      if (dataSource === 'shopify' || shopify.isShopifyConfigured) {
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
    // attributes: optional line notes, e.g. [{ key: 'Company', value: 'Acme' }] for personalised corporate kits.
    // Resolves true once the line is in the bag, false if it could not be added.
    async (product, variant, quantity = 1, attributes) => {
      const chosen = variant || product.variants?.[0];
      const line = { merchandiseId: chosen?.id, quantity, ...(attributes?.length ? { attributes } : {}) };
      if (!chosen) return false;
      // Hamper items are sold only inside a hamper (see addHamperToCart).
      if (isHamperItem(product)) {
        toast('This gift goes inside a hamper. Add it from Build Your Hamper.', 'error');
        return false;
      }
      if (dataSource === 'shopify' && !String(chosen.id).startsWith('legacy-')) {
        try {
          let next;
          if (cart.id) {
            next = await shopify.addLines(cart.id, [line]);
          } else {
            next = await shopify.createCart(
              [line],
              couponCode ? [couponCode] : []
            );
            if (next?.id) write(KEYS.cartId, next.id);
          }
          if (next) {
            setCart({ ...next, shipping: 0, discount: 0 });
            toast('Added to your bag');
            return true;
          }
        } catch (error) {
          toast(error.message, 'error');
          return false;
        }
      }
      // Lines with their own notes (photos, names) never merge with another line.
      const notes = attributes?.length ? JSON.stringify(attributes) : '';
      setCart((prev) => {
        const existing = !notes && prev.lines.find((line) => line.variantId === chosen.id && !line.attributes?.length);
        const lines = existing
          ? prev.lines.map((line) =>
              line === existing ? { ...line, quantity: line.quantity + quantity } : line
            )
          : [
              ...prev.lines,
              {
                id: notes ? `${chosen.id}#${Date.now()}` : chosen.id,
                ...(notes ? { attributes } : {}),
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
      return true;
    },
    [cart.id, couponCode, toast, dataSource]
  );

  // Adds a whole hamper: the occasion box plus the items picked for it. Every
  // line carries a "Hamper" attribute, so the bag, the WhatsApp message and
  // the Shopify order all show which items go inside which box.
  const addHamperToCart = useCallback(
    async (entries, label) => {
      const picked = entries.filter((e) => e.variant && e.quantity > 0);
      if (!picked.length) return false;
      const attributes = [{ key: 'Hamper', value: label }];
      if (dataSource === 'shopify') {
        const lines = picked.map((e) => ({ merchandiseId: e.variant.id, quantity: e.quantity, attributes }));
        try {
          let next;
          if (cart.id) {
            next = await shopify.addLines(cart.id, lines);
          } else {
            next = await shopify.createCart(lines, couponCode ? [couponCode] : []);
            if (next?.id) write(KEYS.cartId, next.id);
          }
          if (next) {
            setCart({ ...next, shipping: 0, discount: 0 });
            toast('Your hamper is in the bag');
            return true;
          }
        } catch (error) {
          toast(error.message, 'error');
        }
        return false;
      }
      setCart((prev) => {
        const added = picked.map((e) => ({
          id: `${e.variant.id}-${label}`,
          variantId: e.variant.id,
          productId: e.product.id,
          handle: e.product.handle,
          title: e.product.title,
          variantTitle: e.variant.title === 'Default Title' ? '' : e.variant.title,
          image: e.variant.image || e.product.images?.[0] || '',
          price: e.variant.price ?? e.product.price,
          quantity: e.quantity,
          attributes,
        }));
        return recalcLocalCart([...prev.lines, ...added], couponCode);
      });
      toast('Your hamper is in the bag');
      return true;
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

  // Sends the shopper to Shopify checkout. When they are signed in, the cart is
  // first linked to their account so checkout already knows their email.
  // With an address from our checkout page, it is put on the cart first so
  // Shopify's page opens with it already filled in.
  const goToCheckout = useCallback(
    async ({ replace = false, address = null, email = '', phone = '' } = {}) => {
      let url = cart.checkoutUrl;
      const token = read(KEYS.token, null);
      const signedIn = dataSource === 'shopify' && customerApi && token;
      if (dataSource === 'shopify' && cart.id && (signedIn || email || phone)) {
        try {
          const next = await shopify.setBuyerIdentity(cart.id, {
            ...(signedIn ? { customerAccessToken: token } : {}),
            ...(user?.email || email ? { email: user?.email || email } : {}),
            ...(phone ? { phone } : {}),
            countryCode: 'IN',
          });
          if (next?.checkoutUrl) url = next.checkoutUrl;
        } catch {
          // Checkout still works without the link; the shopper just types their email.
        }
      }
      if (dataSource === 'shopify' && cart.id && address) {
        try {
          await shopify.setCartDeliveryAddress(cart.id, address);
        } catch {
          // Shopify's page will ask for the address instead.
        }
      }
      if (!url) return false;
      if (replace) window.location.replace(url);
      else window.location.href = url;
      return true;
    },
    [cart.checkoutUrl, cart.id, dataSource, user]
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
        toast('Enter a coupon code first', 'error');
        return false;
      }
      if (normalized === couponCode) {
        toast('This coupon is already applied', 'info');
        return true;
      }
      if (dataSource === 'shopify' && cart.id) {
        try {
          const next = await shopify.setDiscountCodes(cart.id, [normalized]);
          const ok = next.discountCodes?.some((d) => d.code.toUpperCase() === normalized && d.applicable);
          setCart({ ...next, shipping: 0, discount: 0 });
          if (ok) {
            setCouponCode(normalized);
            toast('Coupon applied');
          } else if (normalized === WELCOME.code && welcomeShortfall(next.subtotal) > 0) {
            // Shopify keeps the code on the cart and applies it once the bag reaches the minimum.
            setCouponCode(normalized);
            toast(`${WELCOME.code} saved: add ₹${welcomeShortfall(next.subtotal)} more to unlock ₹${WELCOME.amount} off`, 'info');
            return true;
          } else {
            // Put the previous coupon back instead of leaving a bad code on the cart.
            const restored = await shopify.setDiscountCodes(cart.id, couponCode ? [couponCode] : []).catch(() => null);
            if (restored) setCart({ ...restored, shipping: 0, discount: 0 });
            toast('This coupon is not valid for your bag', 'error');
          }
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
    [cart.id, couponCode, toast, dataSource]
  );

  // Welcome popup: put the code on the bag (or keep it for the bag that is created next)
  // without a "not valid" message while the bag is still under the minimum.
  const holdCoupon = useCallback(
    async (code) => {
      const normalized = String(code || '').trim().toUpperCase();
      if (!normalized) return false;
      if (dataSource === 'shopify' && cart.id) {
        try {
          const next = await shopify.setDiscountCodes(cart.id, [normalized]);
          setCart({ ...next, shipping: 0, discount: 0 });
        } catch (error) {
          toast(error.message, 'error');
          return false;
        }
      } else if (dataSource !== 'shopify') {
        setCart((prev) => recalcLocalCart(prev.lines, normalized));
      }
      setCouponCode(normalized);
      return true;
    },
    [cart.id, dataSource, toast]
  );

  const removeCoupon = useCallback(async () => {
    if (!couponCode) return;
    if (dataSource === 'shopify' && cart.id) {
      try {
        const next = await shopify.setDiscountCodes(cart.id, []);
        setCart({ ...next, shipping: 0, discount: 0 });
      } catch (error) {
        toast(error.message, 'error');
        return;
      }
    } else {
      setCart((prev) => recalcLocalCart(prev.lines, ''));
    }
    setCouponCode('');
    toast('Coupon removed', 'info');
  }, [cart.id, couponCode, toast, dataSource]);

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

  const refreshCustomer = useCallback(async (token) => {
    const customer = await shopify.fetchCustomer(token);
    if (!customer) throw new Error('Unable to load your account');
    const normalized = normalizeCustomer(customer);
    setUser(normalized);
    write(KEYS.user, normalized);
    setOrders((customer.orders?.edges || []).map(({ node }) => normalizeShopifyOrder(node)));
    return normalized;
  }, []);

  const login = useCallback(
    async (email, password) => {
      if (customerApi) {
        const access = await shopify.customerLogin(email, password);
        const customer = await refreshCustomer(access.accessToken);
        write(KEYS.token, access.accessToken);
        return customer;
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
    [refreshCustomer]
  );

  const register = useCallback(
    async ({ firstName, lastName, email, mobile, password }) => {
      if (customerApi) {
        const phone = shopify.normalizePhone(mobile);
        await shopify.customerRegister({
          firstName,
          lastName,
          email,
          password,
          ...(phone ? { phone } : {}),
        });
        return login(email, password);
      }
      const account = {
        id: `demo-${email}`,
        email,
        firstName,
        lastName,
        displayName: firstName,
        phone: mobile || '',
        addresses: [],
      };
      setUser(account);
      return account;
    },
    [login]
  );

  const logout = useCallback(async () => {
    const token = read(KEYS.token, null);
    if (token && customerApi) await shopify.customerLogout(token);
    // Unlink the bag from the account, so the next person on this device
    // does not see this customer's email at checkout.
    if (customerApi && cart.id) {
      try {
        await shopify.setBuyerIdentity(cart.id, { email: null, customerAccessToken: null, countryCode: 'IN' });
      } catch {
        // Not critical: the bag still works.
      }
    }
    remove(KEYS.token);
    setUser(null);
    setOrders([]);
    toast('You have been signed out', 'info');
  }, [toast, cart.id]);

  useEffect(() => write(KEYS.user, user), [user]);

  const forgotPassword = useCallback(async (email) => {
    if (customerApi) await shopify.customerRecover(email);
  }, []);

  const resetPassword = useCallback(
    async (id, token, password) => {
      const access = await shopify.customerResetByUrl(id, token, password);
      write(KEYS.token, access.accessToken);
      const customer = await refreshCustomer(access.accessToken);
      toast('Password updated. You are logged in.');
      return customer;
    },
    [refreshCustomer, toast]
  );

  const updateProfile = useCallback(
    async (input) => {
      const token = read(KEYS.token, null);
      if (customerApi && token) {
        await shopify.updateCustomer(token, {
          firstName: input.firstName,
          lastName: input.lastName,
          ...(input.phone ? { phone: shopify.normalizePhone(input.phone) } : {}),
        });
        await refreshCustomer(token);
      } else {
        setUser((prev) => ({ ...prev, ...input }));
      }
      toast('Profile updated');
    },
    [toast, refreshCustomer]
  );

  const addAddress = useCallback(
    async (address) => {
      const token = read(KEYS.token, null);
      let createdId;
      if (customerApi && token) {
        const created = await shopify.createAddress(token, address);
        createdId = created?.id;
        await refreshCustomer(token);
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
    [toast, refreshCustomer]
  );

  const editAddress = useCallback(
    async (id, address) => {
      const token = read(KEYS.token, null);
      if (customerApi && token && !String(id).startsWith('addr-')) {
        await shopify.updateAddress(token, id, address);
        await refreshCustomer(token);
      } else {
        setUser((prev) => ({
          ...prev,
          addresses: (prev?.addresses || []).map((a) => (a.id === id ? { ...a, ...address, id } : a)),
        }));
      }
      toast('Address updated');
    },
    [toast, refreshCustomer]
  );

  const removeAddress = useCallback(
    async (id) => {
      const token = read(KEYS.token, null);
      if (customerApi && token && !String(id).startsWith('addr-')) {
        await shopify.deleteAddress(token, id);
        await refreshCustomer(token);
      } else {
        setUser((prev) => ({ ...prev, addresses: (prev?.addresses || []).filter((a) => a.id !== id) }));
      }
      toast('Address removed', 'info');
    },
    [toast, refreshCustomer]
  );

  const makeDefaultAddress = useCallback(
    async (id) => {
      const token = read(KEYS.token, null);
      if (customerApi && token && !String(id).startsWith('addr-')) {
        await shopify.setDefaultAddress(token, id);
        await refreshCustomer(token);
      } else {
        setUser((prev) => ({
          ...prev,
          addresses: (prev?.addresses || []).map((a) => ({ ...a, isDefault: a.id === id })),
        }));
      }
    },
    [refreshCustomer]
  );

  const placeDemoOrder = useCallback(
    // Also records an order paid online (Razorpay), with the Shopify order name in `extra`.
    (address, paymentMethod = 'Demo Checkout', extra = {}) => {
      const order = {
        id: orderId(),
        name: `#PAY${Date.now().toString().slice(-8)}`,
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
        ...extra,
      };
      setOrders((prev) => [order, ...prev]);
      clearCart();
      return order;
    },
    [cart, couponCode, clearCart]
  );

  // What the shopper pays: items after discounts, plus delivery (free from ₹500).
  // Shopify carts carry no delivery before checkout, so it is worked out here.
  const itemsTotal = Math.max(0, (Number(cart.total) || 0) - (Number(cart.shipping) || 0));
  const delivery = cart.lines.length ? deliveryFee(itemsTotal) : 0;
  const payable = itemsTotal + delivery;

  const value = useMemo(
    () => ({
      itemsTotal,
      delivery,
      payable,
      products,
      hamperItems,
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
      isShopifyAuth: customerApi,
      dataSource,
      getProduct,
      getProductAsync,
      searchProducts,
      trackView,
      addToCart,
      addHamperToCart,
      goToCheckout,
      updateQuantity,
      removeLine,
      clearCart,
      applyCoupon,
      holdCoupon,
      removeCoupon,
      editAddress,
      toggleWishlist,
      login,
      register,
      logout,
      forgotPassword,
      resetPassword,
      updateProfile,
      addAddress,
      removeAddress,
      makeDefaultAddress,
      placeDemoOrder,
    }),
    [
      itemsTotal, delivery, payable, products, hamperItems, categories, loading, cart, wishlist, user, orders, recent, couponCode, toasts,
      dataSource, toast, dismissToast, getProduct, getProductAsync, searchProducts, trackView, addToCart, addHamperToCart, goToCheckout,
      updateQuantity, removeLine, clearCart, applyCoupon, holdCoupon, removeCoupon, editAddress, toggleWishlist, login, register,
      logout, forgotPassword, resetPassword, updateProfile, addAddress, removeAddress, makeDefaultAddress, placeDemoOrder,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const context = useContext(StoreContext);
  if (!context) throw new Error('useStore must be used inside StoreProvider');
  return context;
}
