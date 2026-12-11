// A tiny in-memory stand-in for the Shopify Admin API. Used ONLY by tests and by
// `npm run dev` when ADMIN_MOCK_SHOPIFY=1, so the admin can be tried without real keys.
// It answers the named operations used in actions.js.

const iso = (d) => new Date(d).toISOString();

export function createMockShopify({ now = new Date() } = {}) {
  let seq = 1000;
  const gid = (type) => `gid://shopify/${type}/${(seq += 1)}`;
  const day = (offset) => iso(new Date(now.getTime() - offset * 86400_000));

  const products = [
    { title: 'Haldi-Mehndi Shaadi Bridesmaid Box', price: 1499, stock: 8, cost: 650, tags: [] },
    { title: 'Tulip Dream Gift Box', price: 2499, stock: 2, cost: 1100, tags: [] },
    { title: 'Will You Marry Me Wooden Frame', price: 1055, stock: 0, cost: 400, tags: [] },
    { title: "Gentleman's Grooming Hamper for Him", price: 1899, stock: 5, cost: null, tags: [] },
    { title: 'Crochet Red Rose Bouquet (3 Roses)', price: 580, stock: 12, cost: 220, tags: [], untracked: true },
    { title: 'Mini Chocolate (hamper item)', price: 99, stock: 40, cost: 50, tags: ['hamper-item'] },
  ].map((p) => {
    const inventoryItemId = gid('InventoryItem');
    return {
      id: gid('Product'),
      title: p.title,
      handle: p.title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      status: 'ACTIVE',
      productType: 'Gift Hampers',
      tags: p.tags,
      featuredMedia: null,
      variants: [{
        id: gid('ProductVariant'),
        title: 'Default Title',
        price: String(p.price),
        sku: '',
        inventoryQuantity: p.untracked ? 0 : p.stock,
        inventoryItem: { id: inventoryItemId, tracked: !p.untracked, unitCost: p.cost != null ? { amount: String(p.cost) } : null },
      }],
    };
  });

  const customers = [];
  const orders = [];
  const expenses = [];
  let expenseDefinition = null;
  const calls = [];

  const variantById = (id) => {
    for (const p of products) for (const v of p.variants) if (v.id === id) return { p, v };
    return null;
  };
  const itemById = (id) => {
    for (const p of products) for (const v of p.variants) if (v.inventoryItem.id === id) return v;
    return null;
  };

  function addOrder({ name, customer, items, paid, createdAt, tags = [], cancelled = false, shipping = 0 }) {
    const lineItems = items.map(({ v, title, quantity, price }) => ({
      title: title || variantById(v)?.p.title,
      variantTitle: null,
      quantity,
      originalUnitPriceSet: { shopMoney: { amount: String(price ?? variantById(v)?.v.price) } },
      image: null,
      variant: v ? { id: v, inventoryItem: { unitCost: variantById(v)?.v.inventoryItem.unitCost } } : null,
    }));
    const total = lineItems.reduce((a, l) => a + Number(l.originalUnitPriceSet.shopMoney.amount) * l.quantity, 0) + shipping;
    const order = {
      id: gid('Order'),
      name: name || `#${1000 + orders.length + 1}`,
      createdAt: createdAt || iso(now),
      cancelledAt: cancelled ? iso(now) : null,
      displayFinancialStatus: paid ? 'PAID' : 'PENDING',
      displayFulfillmentStatus: 'UNFULFILLED',
      tags,
      note: null,
      sourceName: 'whatsapp',
      phone: customer?.phone || null,
      totalPriceSet: { shopMoney: { amount: total.toFixed(2) } },
      customer: customer
        ? { id: customer.id, displayName: customer.displayName, defaultPhoneNumber: { phoneNumber: customer.phone } }
        : null,
      shippingAddress: { name: customer?.displayName, address1: 'Sector 12', city: 'Gurugram', zip: '122001', province: 'HR', phone: customer?.phone },
      lineItems: { nodes: lineItems },
    };
    orders.unshift(order);
    if (customer) {
      customer.numberOfOrders += 1;
      customer.amountSpent = (Number(customer.amountSpent) + total).toFixed(2);
      customer.lastOrder = { name: order.name, createdAt: order.createdAt };
    }
    return order;
  }

  function upsertCustomer({ firstName, lastName, phone, email }) {
    let c = customers.find((x) => x.phone === phone);
    if (!c) {
      c = { id: gid('Customer'), displayName: `${firstName} ${lastName}`.trim(), phone, email: email || '', numberOfOrders: 0, amountSpent: '0', createdAt: iso(now), tags: [], lastOrder: null, city: 'Gurugram' };
      customers.push(c);
    }
    return c;
  }

  // seed a few orders and expenses
  const riya = upsertCustomer({ firstName: 'Riya', lastName: 'Sharma', phone: '+919876543210' });
  const aman = upsertCustomer({ firstName: 'Aman', lastName: 'Verma', phone: '+919811122233' });
  addOrder({ customer: aman, items: [{ v: products[3].variants[0].id, quantity: 1 }], paid: true, createdAt: day(9), tags: ['status:delivered'] });
  addOrder({ customer: riya, items: [{ v: products[1].variants[0].id, quantity: 1 }], paid: true, createdAt: day(2), tags: ['status:shipped'] });
  addOrder({ customer: riya, items: [{ v: products[0].variants[0].id, quantity: 2 }], paid: false, createdAt: iso(now), tags: ['status:new'], shipping: 80 });
  const expense = (date, category, amount, note) =>
    expenses.push({ id: gid('Metaobject'), updatedAt: iso(now), fields: [
      { key: 'date', value: date }, { key: 'category', value: category }, { key: 'amount', value: String(amount) }, { key: 'note', value: note },
    ] });
  const ymd = (offset) => day(offset).slice(0, 10);
  expense(ymd(1), 'Packing', 450, 'Boxes and ribbons');
  expense(ymd(3), 'Marketing / Ads', 500, 'Instagram boost');

  const page = (list) => ({ nodes: list, pageInfo: { hasNextPage: false, endCursor: null } });
  const ok = (extra = {}) => ({ userErrors: [], ...extra });

  const handlers = {
    AdminSetup: () => ({
      shop: { name: 'Preeti & You (test)', currencyCode: 'INR', myshopifyDomain: 'mock.myshopify.com' },
      currentAppInstallation: { accessScopes: ['write_orders', 'write_customers', 'write_products', 'write_inventory', 'read_locations', 'write_metaobject_definitions', 'write_metaobjects'].map((handle) => ({ handle })) },
    }),
    AdminOrders: ({ query }) => {
      let list = orders;
      if (query && !query.startsWith('created_at')) {
        const q = query.toLowerCase();
        list = orders.filter((o) => `${o.name} ${o.customer?.displayName} ${o.customer?.defaultPhoneNumber?.phoneNumber}`.toLowerCase().includes(q));
      }
      return { orders: page(list) };
    },
    AdminLocations: () => ({ locations: { nodes: [{ id: 'gid://shopify/Location/1', name: 'Shop' }] } }),
    AdminExpenseDefinition: () => ({ metaobjectDefinitionByType: expenseDefinition }),
    AdminCreateExpenseDefinition: ({ definition }) => {
      // Shopify refuses admin access on types that are not app-reserved ($app:...).
      if (definition?.access?.admin && !String(definition.type).startsWith('$app:')) {
        return { metaobjectDefinitionCreate: { metaobjectDefinition: null, userErrors: [{ field: ['definition', 'access', 'admin'], message: 'Admin access can only be specified on metaobject definitions that have an app-reserved type.' }] } };
      }
      expenseDefinition = { id: gid('MetaobjectDefinition') };
      return { metaobjectDefinitionCreate: ok({ metaobjectDefinition: expenseDefinition }) };
    },
    AdminExpenses: () => ({ metaobjects: page(expenses) }),
    AdminLowStock: () => ({
      products: { nodes: products
        .filter((p) => !p.tags.includes('hamper-item') && p.variants[0].inventoryItem.tracked && p.variants[0].inventoryQuantity <= 3)
        .map((p) => ({ id: p.id, title: p.title, totalInventory: p.variants[0].inventoryQuantity, tracksInventory: true, featuredMedia: null })) },
    }),
    AdminProducts: () => ({ products: page(products.map((p) => ({ ...p, variants: { nodes: p.variants } }))) }),
    AdminCustomers: ({ query }) => ({
      customers: { nodes: customers
        .filter((c) => !query || `${c.displayName} ${c.phone}`.toLowerCase().includes(query.toLowerCase()))
        .map((c) => ({
          id: c.id, displayName: c.displayName, numberOfOrders: String(c.numberOfOrders), createdAt: c.createdAt, note: null, tags: c.tags,
          amountSpent: { amount: c.amountSpent }, defaultPhoneNumber: { phoneNumber: c.phone },
          defaultEmailAddress: c.email ? { emailAddress: c.email } : null, defaultAddress: { city: c.city }, lastOrder: c.lastOrder,
        })) },
    }),
    AdminOrderCreate: ({ order }) => {
      const c = upsertCustomer(order.customer.toUpsert);
      const items = order.lineItems.map((li) => ({ v: li.variantId || null, title: li.title, quantity: li.quantity, price: Number(li.priceSet.shopMoney.amount) }));
      for (const li of order.lineItems) {
        const hit = li.variantId && variantById(li.variantId);
        if (hit && hit.v.inventoryItem.tracked) hit.v.inventoryQuantity -= li.quantity;
      }
      const shipping = (order.shippingLines || []).reduce((a, s) => a + Number(s.priceSet.shopMoney.amount), 0);
      const created = addOrder({ customer: c, items, paid: order.financialStatus === 'PAID', tags: order.tags, shipping });
      created.note = order.note || null;
      return { orderCreate: ok({ order: created }) };
    },
    AdminOrderStatus: ({ id, add, remove }) => {
      const o = orders.find((x) => x.id === id);
      if (!o) return { tagsRemove: ok({ userErrors: [{ message: 'Order not found' }] }), tagsAdd: ok() };
      o.tags = [...o.tags.filter((t) => !remove.includes(t)), ...add];
      return { tagsRemove: ok(), tagsAdd: ok() };
    },
    AdminOrderCancel: ({ orderId }) => {
      const o = orders.find((x) => x.id === orderId);
      o.cancelledAt = iso(now);
      return { orderCancel: { job: { id: 'job' }, orderCancelUserErrors: [] } };
    },
    AdminOrderPaid: ({ input }) => {
      const o = orders.find((x) => x.id === input.id);
      o.displayFinancialStatus = 'PAID';
      return { orderMarkAsPaid: ok({ order: { id: o.id, displayFinancialStatus: 'PAID' } }) };
    },
    AdminProductStatus: ({ product }) => {
      const p = products.find((x) => x.id === product.id);
      p.status = product.status;
      return { productUpdate: ok({ product: { id: p.id, status: p.status } }) };
    },
    AdminVariantsUpdate: ({ variants }) => {
      for (const u of variants) {
        const hit = variantById(u.id);
        if (u.price != null) hit.v.price = u.price;
        if (u.inventoryItem?.cost != null) hit.v.inventoryItem.unitCost = { amount: u.inventoryItem.cost };
      }
      return { productVariantsBulkUpdate: ok({ productVariants: [] }) };
    },
    AdminTrackItem: ({ id }) => {
      const v = itemById(id);
      v.inventoryItem.tracked = true;
      v.untrackedLevel = true; // not yet stocked at the location
      return { inventoryItemUpdate: ok({ inventoryItem: { id, tracked: true } }) };
    },
    AdminSetStock: ({ input, key }) => {
      if (!key) throw new Error('idempotency key missing');
      const q = input.quantities[0];
      const v = itemById(q.inventoryItemId);
      if (v.untrackedLevel) return { inventorySetQuantities: ok({ userErrors: [{ field: null, message: "The item isn't stocked at the location.", code: 'ITEM_NOT_STOCKED_AT_LOCATION' }] }) };
      if (q.changeFromQuantity != null && q.changeFromQuantity !== v.inventoryQuantity) {
        return { inventorySetQuantities: ok({ userErrors: [{ field: null, message: 'The changeFromQuantity does not match the current quantity.', code: 'CHANGE_FROM_QUANTITY_STALE' }] }) };
      }
      v.inventoryQuantity = q.quantity;
      return { inventorySetQuantities: ok() };
    },
    AdminActivateStock: ({ inventoryItemId, available }) => {
      const v = itemById(inventoryItemId);
      v.untrackedLevel = false;
      v.inventoryQuantity = available;
      return { inventoryActivate: ok() };
    },
    AdminExpenseAdd: ({ metaobject }) => {
      const node = { id: gid('Metaobject'), updatedAt: iso(now), fields: metaobject.fields };
      expenses.push(node);
      return { metaobjectCreate: ok({ metaobject: node }) };
    },
    AdminExpenseDelete: ({ id }) => {
      const i = expenses.findIndex((e) => e.id === id);
      if (i >= 0) expenses.splice(i, 1);
      return { metaobjectDelete: ok({ deletedId: id }) };
    },
  };

  async function mockFetch(url, init = {}) {
    const json = (status, body) => ({ ok: status < 400, status, json: async () => body, text: async () => JSON.stringify(body) });
    if (String(url).includes('/admin/oauth/access_token')) return json(200, { access_token: 'mock-token', expires_in: 86399 });
    if (!String(url).includes('/graphql.json')) return json(404, {});
    const { query, variables } = JSON.parse(init.body);
    const name = query.match(/(?:query|mutation)\s+(\w+)/)?.[1];
    calls.push({ name, variables });
    const handler = handlers[name];
    if (!handler) return json(200, { errors: [{ message: `Mock has no handler for ${name}` }] });
    // a whole-store sanity check that variables are JSON-safe
    return json(200, { data: handler(JSON.parse(JSON.stringify(variables || {}))) });
  }

  return { fetch: mockFetch, calls, state: { products, orders, customers, expenses } };
}
