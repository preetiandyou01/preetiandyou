// A tiny in-memory stand-in for the Shopify Admin API. Used ONLY by tests and by
// `npm run dev` when ADMIN_MOCK_SHOPIFY=1, so the admin can be tried without real keys.
// It answers the named operations used in actions.js.

const iso = (d) => new Date(d).toISOString();

// now: the date the seed data is built around. clock: the time stamped on orders
// created later through the API (defaults to now), so tests can seed data in the
// past and still create orders at a fixed later time.
export function createMockShopify({ now = new Date(), clock = () => now } = {}) {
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
      vendor: 'Preeti & You',
      descriptionHtml: '',
      updatedAt: iso(now),
      media: [],
      metafields: {},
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
  // Storefront customer tokens the mock accepts (artist login): token -> { id, email }
  const customerTokens = new Map([
    ['token-artist-a', { id: 'gid://shopify/Customer/7001', email: 'asha@example.com' }],
    ['token-artist-b', { id: 'gid://shopify/Customer/7002', email: 'bina@example.com' }],
    ['token-riya', { id: 'gid://shopify/Customer/riya', email: 'riya@example.com' }],
  ]);
  const metaobjects = []; // { id, type, handle, updatedAt, fields }
  const discounts = []; // creator codes made by CreatorDiscountCreate
  const definitions = new Set();
  const definitionFields = new Map();
  const publications = [
    { id: 'gid://shopify/Publication/1', catalog: { title: 'Channel Catalog 1 for Online Store' } },
    { id: 'gid://shopify/Publication/2', catalog: { title: 'Channel Catalog 2 for Point of Sale' } },
    { id: 'gid://shopify/Publication/3', catalog: { title: 'Channel Catalog 3 for My Store Headless 02' } },
  ];
  const published = new Map(); // productId -> Set(publicationId)
  const uploads = new Set();
  const mockFiles = new Map(); // MediaImage id -> { id, url } (files and product media)
  const orders = [];
  const expenses = [];
  let expenseDefinition = null;
  const calls = [];
  const settings = { anyGiftVariant: false }; // vite dev turns this on

  const variantById = (id) => {
    for (const p of products) for (const v of p.variants) if (v.id === id) return { p, v };
    return null;
  };
  const itemById = (id) => {
    for (const p of products) for (const v of p.variants) if (v.inventoryItem.id === id) return v;
    return null;
  };

  function addOrder({ name, customer, items, paid, createdAt, tags = [], cancelled = false, shipping = 0, discount = 0, discountCodes = [] }) {
    const lineItems = items.map(({ v, title, quantity, price, attributes = [] }) => ({
      title: title || variantById(v)?.p.title,
      customAttributes: attributes,
      variantTitle: null,
      quantity,
      originalUnitPriceSet: { shopMoney: { amount: String(price ?? variantById(v)?.v.price) } },
      image: null,
      vendor: variantById(v)?.p.vendor || 'Preeti & You',
      product: variantById(v) ? { id: variantById(v).p.id, tags: variantById(v).p.tags } : null,
      variant: v ? { id: v, inventoryItem: { unitCost: variantById(v)?.v.inventoryItem.unitCost } } : null,
    }));
    const total = lineItems.reduce((a, l) => a + Number(l.originalUnitPriceSet.shopMoney.amount) * l.quantity, 0) + shipping - discount;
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
        ? {
          id: customer.id,
          displayName: customer.displayName,
          defaultPhoneNumber: { phoneNumber: customer.phone },
          // live, like Shopify's lifetime order count
          get numberOfOrders() { return String(customer.numberOfOrders); },
        }
        : null,
      shippingAddress: { name: customer?.displayName, address1: 'Sector 12', city: 'Gurugram', zip: '122001', province: 'HR', phone: customer?.phone },
      lineItems: { nodes: lineItems },
      discountCodes,
      currentSubtotalPriceSet: { shopMoney: { amount: (total - shipping).toFixed(2) } },
    };
    orders.unshift(order);
    if (customer) {
      customer.numberOfOrders += 1;
      customer.amountSpent = (Number(customer.amountSpent) + total).toFixed(2);
      customer.lastOrder = { name: order.name, createdAt: order.createdAt };
    }
    return order;
  }

  function upsertCustomer({ firstName, lastName, phone, email }, id) {
    let c = customers.find((x) => x.phone === phone);
    if (!c) {
      c = { id: id || gid('Customer'), displayName: `${firstName} ${lastName}`.trim(), phone, email: email || '', numberOfOrders: 0, amountSpent: '0', createdAt: iso(now), tags: [], lastOrder: null, city: 'Gurugram' };
      customers.push(c);
    }
    return c;
  }

  // seed a few orders and expenses
  const riya = upsertCustomer({ firstName: 'Riya', lastName: 'Sharma', phone: '+919876543210' }, 'gid://shopify/Customer/riya');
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

  const productNode = (p) => ({
    ...p,
    media: { nodes: p.media.map((m) => ({ id: m.id, preview: { image: { url: m.url } } })) },
    variants: { nodes: p.variants },
    pendingEdit: p.metafields.pending_edit != null ? { value: p.metafields.pending_edit } : null,
    reviewNote: p.metafields.review_note != null ? { value: p.metafields.review_note } : null,
  });
  const matchesQuery = (p, query) => {
    if (!query) return true;
    return query.split(/\s+AND\s+/).every((part) => {
      const t = part.match(/^tag:(.+)$/);
      return t ? p.tags.includes(t[1].replace(/^"|"$/g, '')) : true;
    });
  };
  const touch = (p) => { p.updatedAt = iso(new Date()); };

  const handlers = {
    ArtistCustomer: ({ token }) => ({ customer: customerTokens.get(token) || null }),
    MarketDefinition: ({ type }) => ({ metaobjectDefinitionByType: definitions.has(type) ? { id: `def-${type}`, fieldDefinitions: (definitionFields.get(type) || []).map((key) => ({ key })) } : null }),
    MarketAddFields: ({ id, definition }) => {
      const type = id.replace(/^def-/, '');
      definitionFields.set(type, [...(definitionFields.get(type) || []), ...definition.fieldDefinitions.map((f) => f.create.key)]);
      return { metaobjectDefinitionUpdate: ok({ metaobjectDefinition: { id } }) };
    },
    MarketCreateDefinition: ({ definition }) => {
      definitions.add(definition.type);
      definitionFields.set(definition.type, (definition.fieldDefinitions || []).map((f) => f.key));
      return { metaobjectDefinitionCreate: ok({ metaobjectDefinition: { id: `def-${definition.type}` } }) };
    },
    MarketObjects: ({ type }) => ({ metaobjects: page(metaobjects.filter((o) => o.type === type)) }),
    MarketObjectCreate: ({ metaobject }) => {
      if (!definitions.has(metaobject.type)) return { metaobjectCreate: ok({ userErrors: [{ message: 'No definition' }] }) };
      const node = { id: gid('Metaobject'), type: metaobject.type, handle: `h${seq}`, updatedAt: iso(now), fields: metaobject.fields };
      metaobjects.push(node);
      return { metaobjectCreate: ok({ metaobject: node }) };
    },
    MarketObjectUpdate: ({ id, metaobject }) => {
      const node = metaobjects.find((o) => o.id === id);
      if (!node) return { metaobjectUpdate: ok({ userErrors: [{ message: 'Not found' }] }) };
      for (const f of metaobject.fields) {
        const hit = node.fields.find((x) => x.key === f.key);
        if (hit) hit.value = f.value; else node.fields.push(f);
      }
      node.updatedAt = iso(new Date());
      return { metaobjectUpdate: ok({ metaobject: node }) };
    },
    MarketObjectDelete: ({ id }) => {
      const i = metaobjects.findIndex((o) => o.id === id);
      if (i >= 0) metaobjects.splice(i, 1);
      return { metaobjectDelete: ok({ deletedId: id }) };
    },
    MarketConfig: ({ handle }) => ({ metaobjectByHandle: metaobjects.find((o) => o.type === handle.type && o.handle === handle.handle) || null }),
    MarketConfigSave: ({ handle, metaobject }) => {
      let node = metaobjects.find((o) => o.type === handle.type && o.handle === handle.handle);
      if (!node) {
        node = { id: gid('Metaobject'), type: handle.type, handle: handle.handle, updatedAt: iso(now), fields: [] };
        metaobjects.push(node);
      }
      node.fields = metaobject.fields;
      return { metaobjectUpsert: ok({ metaobject: { id: node.id } }) };
    },
    MarketProducts: ({ query }) => ({ products: page(products.filter((p) => matchesQuery(p, query)).map(productNode)) }),
    MarketProduct: ({ id }) => {
      const p = products.find((x) => x.id === id);
      return { product: p ? productNode(p) : null };
    },
    MarketLocations: () => ({ locations: { nodes: [{ id: 'gid://shopify/Location/1' }] } }),
    MarketProductSet: ({ input, identifier }) => {
      for (const f of input.files || []) {
        if (f.id ? !mockFiles.has(f.id) : !uploads.has(f.originalSource) && !String(f.originalSource).startsWith('https://cdn.mock/')) {
          return { productSet: ok({ product: null, userErrors: [{ field: ['files'], message: 'Unknown file' }] }) };
        }
      }
      let p = identifier?.id ? products.find((x) => x.id === identifier.id) : null;
      if (!p) {
        const v = input.variants?.[0] || {};
        p = {
          id: gid('Product'), title: input.title, handle: input.title.toLowerCase().replace(/[^a-z0-9]+/g, '-'), status: input.status || 'DRAFT',
          productType: input.productType || '', vendor: input.vendor || '', descriptionHtml: input.descriptionHtml || '', updatedAt: iso(now),
          media: [], metafields: {}, tags: input.tags || [], featuredMedia: null,
          variants: [{
            id: gid('ProductVariant'), title: 'Default Title', price: String(v.price ?? '0'), compareAtPrice: v.compareAtPrice ?? null, sku: '',
            inventoryQuantity: v.inventoryQuantities?.[0]?.quantity ?? 0,
            inventoryItem: { id: gid('InventoryItem'), tracked: Boolean(v.inventoryItem?.tracked), unitCost: null },
          }],
        };
        products.push(p);
      }
      for (const k of ['title', 'descriptionHtml', 'productType', 'vendor', 'tags', 'status']) if (input[k] !== undefined) p[k] = input[k];
      if (input.files) {
        p.media = input.files.map((f, i) => {
          if (f.id) return mockFiles.get(f.id);
          const node = { id: gid('MediaImage'), url: String(f.originalSource).startsWith('https://cdn.mock/') ? f.originalSource : `https://cdn.mock/${p.handle}-${seq}-${i}.jpg` };
          mockFiles.set(node.id, node);
          return node;
        });
      }
      touch(p);
      return { productSet: ok({ product: { id: p.id, status: p.status } }) };
    },
    MarketTags: ({ id, add, remove }) => {
      const p = products.find((x) => x.id === id);
      p.tags = [...new Set([...p.tags.filter((t) => !remove.includes(t)), ...add])];
      touch(p);
      return { tagsRemove: ok(), tagsAdd: ok() };
    },
    MarketProductStatus: ({ product }) => {
      const p = products.find((x) => x.id === product.id);
      p.status = product.status;
      return { productUpdate: ok({ product: { id: p.id, status: p.status } }) };
    },
    MarketMetafields: ({ metafields }) => {
      for (const m of metafields) {
        if (m.value === '') return { metafieldsSet: ok({ metafields: null, userErrors: [{ message: "Value can't be blank" }] }) };
        products.find((x) => x.id === m.ownerId).metafields[m.key] = m.value;
      }
      return { metafieldsSet: ok({ metafields: [] }) };
    },
    MarketMetafieldDelete: ({ metafields }) => {
      for (const m of metafields) delete products.find((x) => x.id === m.ownerId)?.metafields[m.key];
      return { metafieldsDelete: ok({ deletedMetafields: [] }) };
    },
    MarketPublications: () => ({ publications: { nodes: publications } }),
    MarketPublish: ({ id, input }) => {
      const set = published.get(id) || new Set();
      for (const x of input) set.add(x.publicationId);
      published.set(id, set);
      return { publishablePublish: ok() };
    },
    MarketUnpublish: ({ id, input }) => {
      const set = published.get(id) || new Set();
      for (const x of input) set.delete(x.publicationId);
      return { publishableUnpublish: ok() };
    },
    MarketStagedUpload: ({ input }) => ({
      stagedUploadsCreate: ok({ stagedTargets: input.map((f) => {
        const resourceUrl = `https://staged.mock/${f.filename}`;
        uploads.add(resourceUrl);
        return { url: 'https://upload.mock/bucket', resourceUrl, parameters: [{ name: 'key', value: f.filename }] };
      }) }),
    }),
    MarketFileCreate: ({ files }) => {
      const out = [];
      for (const f of files) {
        if (!uploads.has(f.originalSource)) return { fileCreate: ok({ files: null, userErrors: [{ message: 'Unknown file' }] }) };
        const node = { id: gid('MediaImage'), url: `https://cdn.mock/file-${seq}.jpg` };
        mockFiles.set(node.id, node);
        out.push({ id: node.id, preview: { image: null } }); // still processing
      }
      return { fileCreate: ok({ files: out }) };
    },
    MarketFiles: ({ ids }) => ({ nodes: ids.map((id) => (mockFiles.get(id) ? { id, image: { url: mockFiles.get(id).url } } : null)) }),
    MarketVariantUpdate: ({ variants }) => {
      for (const u of variants) {
        const hit = variantById(u.id);
        hit.v.price = u.price;
        hit.v.compareAtPrice = u.compareAtPrice;
      }
      return { productVariantsBulkUpdate: ok({ productVariants: [] }) };
    },
    AdminSetup: () => ({
      shop: { name: 'Preeti & You (test)', currencyCode: 'INR', myshopifyDomain: 'mock.myshopify.com' },
      currentAppInstallation: { accessScopes: ['write_orders', 'write_customers', 'write_products', 'write_inventory', 'read_locations', 'write_metaobject_definitions', 'write_metaobjects'].map((handle) => ({ handle })) },
    }),
    CoinsCustomerById: ({ id }) => {
      const c = customers.find((x) => x.id === id);
      return { customer: c ? { id: c.id, defaultPhoneNumber: { phoneNumber: c.phone }, defaultEmailAddress: c.email ? { emailAddress: c.email } : null } : null };
    },
    OrderCustomerByPhone: ({ query }) => {
      const phone = String(query || '').replace(/^phone:/, '');
      return { customers: { nodes: customers.filter((c) => c.phone === phone).slice(0, 1).map((c) => ({ id: c.id })) } };
    },
    OrderCustomerCreate: ({ input }) => {
      if (customers.some((c) => c.phone === input.phone)) return { customerCreate: ok({ customer: null, userErrors: [{ field: ['phone'], message: 'Phone has already been taken' }] }) };
      const c = upsertCustomer(input);
      c.tags = input.tags || [];
      return { customerCreate: ok({ customer: { id: c.id } }) };
    },
    CoinsCustomers: ({ query }) => {
      const terms = String(query || '').split(' OR ').map((t) => t.split(':').slice(1).join(':'));
      return { customers: { nodes: customers.filter((c) => terms.includes(c.phone) || (c.email && terms.includes(c.email))).map((c) => ({ id: c.id, displayName: c.displayName })) } };
    },
    AdminOrders: ({ query }) => {
      let list = orders;
      if (query && query.startsWith('customer_id:')) {
        const cid = query.slice('customer_id:'.length);
        list = orders.filter((o) => o.customer && o.customer.id.split('/').pop() === cid);
      } else if (query && !query.startsWith('created_at')) {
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
      // Like Shopify: upsert needs an email or id; otherwise associate an existing customer by id.
      const up = order.customer?.toUpsert;
      if (up && !up.email && !up.id) {
        return { orderCreate: ok({ order: null, userErrors: [{ field: ['order', 'customer', 'toUpsert'], message: 'OrderCreateUpsertCustomerAttributesInput requires at least one of id, email' }] }) };
      }
      const assoc = order.customer?.toAssociate?.id;
      const c = up ? upsertCustomer(up) : assoc ? customers.find((x) => x.id === assoc) || null : null;
      const items = order.lineItems.map((li) => ({ v: li.variantId || null, title: li.title, quantity: li.quantity, price: Number(li.priceSet.shopMoney.amount) }));
      for (const li of order.lineItems) {
        const hit = li.variantId && variantById(li.variantId);
        if (hit && hit.v.inventoryItem.tracked) hit.v.inventoryQuantity -= li.quantity;
      }
      const shipping = (order.shippingLines || []).reduce((a, s) => a + Number(s.priceSet.shopMoney.amount), 0);
      const discount = Number(order.discountCode?.itemFixedDiscountCode?.amountSet?.shopMoney?.amount || 0);
      const created = addOrder({ customer: c, items, paid: order.financialStatus === 'PAID' || (order.transactions || []).some((x) => x.kind === 'SALE' && x.status === 'SUCCESS'), tags: order.tags, shipping, discount, createdAt: iso(clock()) });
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
    AdminProductTags: ({ product }) => {
      const p = products.find((x) => x.id === product.id);
      p.tags = product.tags;
      return { productUpdate: ok({ product: { id: p.id, tags: p.tags } }) };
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

  // ---- Blog and site content (content.js). Site content reuses the metaobject handlers.
  const blogs = []; // { id, handle, title }
  const articles = []; // Shopify-shaped article nodes
  const articleMatches = (a, query = '') => query.split(/\s+/).filter(Boolean).every((part) => {
    const [k, ...rest] = part.split(':');
    const v = rest.join(':');
    if (k === 'blog_id') return a.blogId.endsWith(`/${v}`);
    if (k === 'handle') return a.handle === v;
    if (k === 'published_status') return v === 'published' ? a.isPublished : v === 'unpublished' ? !a.isPublished : true;
    return true;
  });
  const articleNode = (a) => ({
    id: a.id, handle: a.handle, title: a.title, body: a.body, summary: a.summary, tags: a.tags, isPublished: a.isPublished,
    publishedAt: a.publishedAt, createdAt: a.createdAt, updatedAt: a.updatedAt, author: a.author, image: a.image,
    seoTitle: a.metafields.title_tag ? { value: a.metafields.title_tag } : null,
    seoDescription: a.metafields.description_tag ? { value: a.metafields.description_tag } : null,
  });
  const applyArticle = (a, input) => {
    for (const k of ['title', 'handle', 'body', 'summary', 'tags', 'author', 'image', 'isPublished']) if (input[k] !== undefined) a[k] = input[k];
    if (input.isPublished) a.publishedAt = input.publishDate || a.publishedAt || iso(clock());
    if (input.isPublished === false) a.publishedAt = null;
    for (const m of input.metafields || []) a.metafields[m.key] = m.value;
    a.updatedAt = iso(clock());
  };
  Object.assign(handlers, {
    ContentBlogs: ({ query }) => ({ blogs: { nodes: blogs.filter((b) => `handle:${b.handle}` === query) } }),
    ContentBlogCreate: ({ blog }) => {
      const node = { id: gid('Blog'), handle: blog.handle, title: blog.title };
      blogs.push(node);
      return { blogCreate: ok({ blog: node }) };
    },
    ContentArticles: ({ query }) => ({ articles: page(articles.filter((a) => articleMatches(a, query)).map(articleNode)) }),
    ContentArticleByHandle: ({ query }) => ({ articles: { nodes: articles.filter((a) => articleMatches(a, query)).slice(0, 1).map(articleNode) } }),
    ContentArticle: ({ id }) => ({ article: articles.find((a) => a.id === id) ? articleNode(articles.find((a) => a.id === id)) : null }),
    ContentArticleCreate: ({ article }) => {
      if (articles.some((a) => a.handle === article.handle)) return { articleCreate: ok({ article: null, userErrors: [{ field: ['handle'], message: 'Handle has already been taken' }] }) };
      const a = { id: gid('Article'), blogId: article.blogId, createdAt: iso(clock()), metafields: {}, tags: [], image: null, summary: '', publishedAt: null };
      applyArticle(a, article);
      articles.push(a);
      return { articleCreate: ok({ article: articleNode(a) }) };
    },
    ContentArticleUpdate: ({ id, article }) => {
      const a = articles.find((x) => x.id === id);
      if (!a) return { articleUpdate: ok({ article: null, userErrors: [{ field: ['id'], message: 'Article does not exist' }] }) };
      applyArticle(a, article);
      return { articleUpdate: ok({ article: articleNode(a) }) };
    },
    ContentArticleDelete: ({ id }) => {
      const i = articles.findIndex((a) => a.id === id);
      if (i >= 0) articles.splice(i, 1);
      return { articleDelete: ok({ deletedArticleId: id }) };
    },
    ContentSiteDefinition: handlers.MarketDefinition,
    ContentSiteDefinitionCreate: handlers.MarketCreateDefinition,
    ContentSite: handlers.MarketConfig,
    ContentSiteSave: handlers.MarketConfigSave,
    ContentStagedUpload: handlers.MarketStagedUpload,
    MomentDefinition: handlers.MarketDefinition,
    MomentCreateDefinition: handlers.MarketCreateDefinition,
    MomentByHandle: handlers.MarketConfig,
    MomentSave: handlers.MarketObjectUpdate,
    MomentList: handlers.MarketObjects,
    MomentCreate: ({ metaobject }) => {
      if (metaobjects.some((o) => o.type === metaobject.type && o.handle === metaobject.handle)) {
        return { metaobjectCreate: ok({ metaobject: null, userErrors: [{ message: 'Handle has already been taken', code: 'TAKEN' }] }) };
      }
      const out = handlers.MarketObjectCreate({ metaobject });
      if (out.metaobjectCreate.metaobject) out.metaobjectCreate.metaobject.handle = metaobject.handle;
      return out;
    },
    MomentOrderCreate: ({ order }) => {
      const out = handlers.AdminOrderCreate({ order });
      out.orderCreate.order.customAttributes = order.customAttributes;
      return out;
    },
    MomentStagedUpload: ({ input }) => ({
      stagedUploadsCreate: ok({ stagedTargets: input.map((f) => {
        const resourceUrl = f.resource === 'VIDEO' || String(f.filename).startsWith('digital-gift-song-') ? `https://files.storage.googleapis.com/${f.filename}` : `https://staged.mock/${f.filename}`;
        uploads.add(resourceUrl);
        // Videos are uploaded by the browser: point it at the dev server's fake bucket.
        const direct = f.resource === 'VIDEO' || String(f.filename).startsWith('digital-gift-song-');
        return { url: direct ? '/__mock-upload' : 'https://upload.mock/bucket', resourceUrl, parameters: [{ name: 'key', value: f.filename }] };
      }) }),
    }),
    MomentFileCreate: ({ files }) => {
      const out = [];
      for (const f of files) {
        if (!uploads.has(f.originalSource)) return { fileCreate: ok({ files: null, userErrors: [{ message: 'Unknown file' }] }) };
        const kind = f.contentType === 'VIDEO' ? 'Video' : 'GenericFile';
        const ext = f.contentType === 'VIDEO' ? 'mp4' : String(f.originalSource).split('.').pop();
        const node = { id: gid(kind), kind, url: `https://cdn.mock/${kind.toLowerCase()}-${seq}.${ext}` };
        mockFiles.set(node.id, node);
        out.push({ id: node.id });
      }
      return { fileCreate: ok({ files: out }) };
    },
    MomentFileNodes: ({ ids }) => ({
      nodes: ids.map((id) => {
        const f = mockFiles.get(id);
        if (!f) return null;
        return f.kind === 'Video' ? { id, sources: [{ url: f.url, mimeType: 'video/mp4', height: 720 }] } : { id, url: f.url };
      }),
    }),
    ContentFileCreate: handlers.MarketFileCreate,
    ContentFile: handlers.MarketFiles,
    // corporate enquiries (enquiries.js) use the same metaobject shapes
    CreatorDefinition: handlers.MarketDefinition,
    CreatorCreateDefinition: handlers.MarketCreateDefinition,
    CreatorObjects: handlers.MarketObjects,
    CreatorObjectCreate: handlers.MarketObjectCreate,
    CreatorObjectUpdate: handlers.MarketObjectUpdate,
    CreatorObjectDelete: handlers.MarketObjectDelete,
    CreatorOrders: ({ query }) => {
      const from = String(query || '').match(/created_at:>=(\S+)/)?.[1];
      return { orders: page(orders.filter((o) => !from || o.createdAt.slice(0, 10) >= from)) };
    },
    CreatorDiscountCreate: ({ basicCodeDiscount }) => {
      if (discounts.some((d) => d.code === basicCodeDiscount.code)) return { discountCodeBasicCreate: ok({ codeDiscountNode: null, userErrors: [{ field: ['code'], message: 'Code must be unique.' }] }) };
      const d = { id: gid('DiscountCodeNode'), ...basicCodeDiscount, active: true };
      discounts.push(d);
      return { discountCodeBasicCreate: ok({ codeDiscountNode: { id: d.id } }) };
    },
    CreatorDiscountOn: ({ id }) => { const d = discounts.find((x) => x.id === id); if (d) d.active = true; return { discountCodeActivate: ok({ codeDiscountNode: d ? { id } : null }) }; },
    CreatorDiscountOff: ({ id }) => { const d = discounts.find((x) => x.id === id); if (d) d.active = false; return { discountCodeDeactivate: ok({ codeDiscountNode: d ? { id } : null }) }; },
    ReviewDefinition: handlers.MarketDefinition,
    ReviewCreateDefinition: handlers.MarketCreateDefinition,
    ReviewObjects: handlers.MarketObjects,
    ReviewObjectCreate: handlers.MarketObjectCreate,
    ReviewObjectUpdate: handlers.MarketObjectUpdate,
    ReviewObjectDelete: handlers.MarketObjectDelete,
    LeadDefinition: handlers.MarketDefinition,
    LeadCreateDefinition: handlers.MarketCreateDefinition,
    LeadObjects: handlers.MarketObjects,
    LeadObject: ({ id }) => ({ metaobject: metaobjects.find((o) => o.id === id) || null }),
    LeadObjectCreate: handlers.MarketObjectCreate,
    LeadObjectUpdate: handlers.MarketObjectUpdate,
    LeadObjectDelete: handlers.MarketObjectDelete,
    GiftDefinition: handlers.MarketDefinition,
    GiftCreateDefinition: handlers.MarketCreateDefinition,
    GiftByHandle: handlers.MarketConfig,
    GiftSave: handlers.MarketObjectUpdate,
    GiftCreate: ({ metaobject }) => {
      if (metaobjects.some((o) => o.type === metaobject.type && o.handle === metaobject.handle)) return { metaobjectCreate: ok({ userErrors: [{ message: 'Handle taken' }] }) };
      const out = handlers.MarketObjectCreate({ metaobject });
      if (out.metaobjectCreate.metaobject) out.metaobjectCreate.metaobject.handle = metaobject.handle;
      return out;
    },
    GiftVariants: ({ ids }) => ({
      nodes: ids.map((id) => {
        const hit = variantById(id);
        // Local dev only: a bag from the real storefront has real variant ids; stand in for them.
        if (!hit && settings.anyGiftVariant) return { id, title: 'Default Title', price: '499.00', availableForSale: true, image: null, product: { title: 'Gift from your bag (test)', handle: 'test-gift', status: 'ACTIVE', featuredImage: null } };
        return hit ? { id, title: hit.v.title, price: hit.v.price, availableForSale: true, image: null, product: { title: hit.p.title, handle: hit.p.handle, status: hit.p.status || 'ACTIVE', featuredImage: null } } : null;
      }),
    }),
    // Online payment (server/admin/payments.js): find an order by its Razorpay tag, or make a paid one.
    PayOrderFind: ({ query }) => {
      const tag = /tag:'([^']+)'/.exec(query || '')?.[1];
      const hit = orders.find((o) => (o.tags || []).includes(tag));
      return { orders: { nodes: hit ? [{ id: hit.id, name: hit.name }] : [] } };
    },
    PayOrderCreate: (vars) => {
      const out = handlers.AdminOrderCreate(vars);
      const o = out.orderCreate.order;
      if (o) Object.assign(o, { shippingAddress: vars.order.shippingAddress, transactions: vars.order.transactions, lineItemsInput: vars.order.lineItems });
      return out;
    },
    GiftOrderCreate: (vars) => {
      const out = handlers.AdminOrderCreate(vars);
      const o = out.orderCreate.order;
      if (o) Object.assign(o, { shippingAddress: vars.order.shippingAddress, customAttributes: vars.order.customAttributes, lineItemsInput: vars.order.lineItems });
      return out;
    },
    AccountDefinition: handlers.MarketDefinition,
    AccountCreateDefinition: handlers.MarketCreateDefinition,
    AccountByHandle: handlers.MarketConfig,
    AccountList: handlers.MarketObjects,
    AccountSave: handlers.MarketObjectUpdate,
    AccountCreate: ({ metaobject }) => {
      if (metaobjects.some((o) => o.type === metaobject.type && o.handle === metaobject.handle)) return { metaobjectCreate: ok({ userErrors: [{ message: 'Handle taken' }] }) };
      const out = handlers.MarketObjectCreate({ metaobject });
      if (out.metaobjectCreate.metaobject) out.metaobjectCreate.metaobject.handle = metaobject.handle;
      return out;
    },
  });

  async function mockFetch(url, init = {}) {
    const json = (status, body) => ({ ok: status < 400, status, json: async () => body, text: async () => JSON.stringify(body) });
    if (String(url).includes('/admin/oauth/access_token')) return json(200, { access_token: 'mock-token', expires_in: 86399 });
    if (String(url).startsWith('https://upload.mock/')) return json(204, {});
    if (!String(url).includes('/graphql.json')) return json(404, {});
    const { query, variables } = JSON.parse(init.body);
    const name = query.match(/(?:query|mutation)\s+(\w+)/)?.[1];
    calls.push({ name, variables });
    const handler = handlers[name];
    if (!handler) return json(200, { errors: [{ message: `Mock has no handler for ${name}` }] });
    // a whole-store sanity check that variables are JSON-safe
    return json(200, { data: handler(JSON.parse(JSON.stringify(variables || {}))) });
  }

  return { fetch: mockFetch, calls, addOrder, settings, state: { products, orders, customers, expenses, metaobjects, published, blogs, articles, discounts } };
}
