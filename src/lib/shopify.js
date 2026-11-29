/**
 * Shopify Storefront API client.
 *
 * One integration layer for the whole app: products, collections, carts,
 * hosted checkout (Shopify Payments handles cards / UPI / wallets) and
 * customer accounts. When credentials are missing the app falls back to the
 * bundled seed catalogue and a local demo cart (see StoreContext).
 */

const DOMAIN = (import.meta.env.VITE_SHOPIFY_STORE_DOMAIN || '').trim();
const TOKEN = (import.meta.env.VITE_SHOPIFY_STOREFRONT_TOKEN || '').trim();
const VERSION = (import.meta.env.VITE_SHOPIFY_API_VERSION || '2025-10').trim();

export const isShopifyConfigured = Boolean(
  DOMAIN && TOKEN && !DOMAIN.includes('your-store') && !TOKEN.includes('your-storefront')
);

const endpoint = `https://${DOMAIN}/api/${VERSION}/graphql.json`;

async function graphql(query, variables = {}, { token = TOKEN } = {}) {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Shopify-Storefront-Access-Token': token,
    },
    body: JSON.stringify({ query, variables }),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.errors?.[0]?.message || `Shopify request failed (${response.status})`);
  }
  if (payload.errors?.length) {
    throw new Error(payload.errors[0].message || 'Shopify request failed');
  }
  return payload.data;
}

const PRODUCT_FIELDS = `
  fragment ProductFields on Product {
    id
    handle
    title
    description
    productType
    vendor
    tags
    images(first: 8) { edges { node { url altText } } }
    variants(first: 100) {
      edges {
        node {
          id
          title
          sku
          availableForSale
          quantityAvailable
          price { amount currencyCode }
          compareAtPrice { amount currencyCode }
          image { url }
          selectedOptions { name value }
        }
      }
    }
    priceRange {
      minVariantPrice { amount currencyCode }
      maxVariantPrice { amount currencyCode }
    }
  }
`;

const CART_FIELDS = `
  fragment CartFields on Cart {
    id
    checkoutUrl
    totalQuantity
    discountCodes { code applicable }
    cost {
      subtotalAmount { amount currencyCode }
      totalAmount { amount currencyCode }
    }
    lines(first: 100) {
      edges {
        node {
          id
          quantity
          cost { totalAmount { amount currencyCode } }
          merchandise {
            ... on ProductVariant {
              id
              title
              sku
              image { url }
              price { amount currencyCode }
              product { handle title }
              selectedOptions { name value }
            }
          }
        }
      }
    }
  }
`;

export function normalizeProduct(node) {
  const variants = (node.variants?.edges || []).map(({ node: v }) => ({
    id: v.id,
    title: v.title,
    sku: v.sku,
    available: v.availableForSale,
    quantityAvailable: v.quantityAvailable ?? null,
    price: Number(v.price?.amount || 0),
    compareAtPrice: v.compareAtPrice ? Number(v.compareAtPrice.amount) : null,
    image: v.image?.url || null,
    options: Object.fromEntries((v.selectedOptions || []).map((o) => [o.name, o.value])),
  }));

  const optionNames = [...new Set(variants.flatMap((v) => Object.keys(v.options)))];
  const options = Object.fromEntries(
    optionNames.map((name) => [name, [...new Set(variants.map((v) => v.options[name]).filter(Boolean))]])
  );

  const compareAt = variants.find((v) => v.compareAtPrice && v.compareAtPrice > v.price)?.compareAtPrice;

  return {
    id: node.id,
    handle: node.handle,
    title: node.title,
    description: node.description || '',
    productType: node.productType || '',
    vendor: node.vendor || 'preetiandyou',
    tags: node.tags || [],
    price: Number(node.priceRange?.minVariantPrice?.amount || variants[0]?.price || 0),
    compareAtPrice: compareAt ? Number(compareAt) : null,
    currency: node.priceRange?.minVariantPrice?.currencyCode || 'INR',
    images: (node.images?.edges || []).map(({ node: img }) => img.url),
    variants,
    options,
    available: variants.some((v) => v.available),
  };
}

export function normalizeCart(data) {
  const cart = data?.cart;
  if (!cart) return null;
  return {
    id: cart.id,
    checkoutUrl: cart.checkoutUrl,
    subtotal: Number(cart.cost?.subtotalAmount?.amount || 0),
    total: Number(cart.cost?.totalAmount?.amount || 0),
    currency: cart.cost?.totalAmount?.currencyCode || 'INR',
    totalQuantity: cart.totalQuantity || 0,
    discountCodes: cart.discountCodes || [],
    lines: (cart.lines?.edges || []).map(({ node: line }) => ({
      id: line.id,
      quantity: line.quantity,
      price: Number(line.merchandise?.price?.amount || 0),
      lineTotal: Number(line.cost?.totalAmount?.amount || 0),
      variantId: line.merchandise?.id,
      title: line.merchandise?.product?.title || 'Product',
      variantTitle: line.merchandise?.title,
      handle: line.merchandise?.product?.handle,
      image: line.merchandise?.image?.url || '',
      options: line.merchandise?.selectedOptions || [],
    })),
  };
}

/* ------------------------------- catalogue ------------------------------ */

export async function fetchProducts({ first = 100, query, sortKey, reverse } = {}) {
  const data = await graphql(
    `query Products($first: Int!, $query: String, $sortKey: ProductSortKeys, $reverse: Boolean) {
      products(first: $first, query: $query, sortKey: $sortKey, reverse: $reverse) {
        edges { node { ...ProductFields } }
      }
    } ${PRODUCT_FIELDS}`,
    { first, query, sortKey, reverse }
  );
  return (data.products?.edges || []).map(({ node }) => normalizeProduct(node));
}

export async function fetchProduct(handle) {
  const data = await graphql(
    `query Product($handle: String!) { product(handle: $handle) { ...ProductFields } } ${PRODUCT_FIELDS}`,
    { handle }
  );
  return data.product ? normalizeProduct(data.product) : null;
}

export async function fetchCollections(first = 30) {
  const data = await graphql(
    `query Collections($first: Int!) {
      collections(first: $first) {
        edges { node { id handle title description image { url } } }
      }
    }`,
    { first }
  );
  return (data.collections?.edges || []).map(({ node }) => node);
}

/* --------------------------------- cart --------------------------------- */

export async function createCart(lines = [], discountCodes = []) {
  const data = await graphql(
    `mutation CartCreate($input: CartInput!) { cartCreate(input: $input) { cart { ...CartFields } userErrors { field message } } } ${CART_FIELDS}`,
    { input: { lines, discountCodes } }
  );
  if (data.cartCreate?.userErrors?.length) throw new Error(data.cartCreate.userErrors[0].message);
  return normalizeCart(data.cartCreate);
}

export async function getCart(id) {
  const data = await graphql(
    `query Cart($id: ID!) { cart(id: $id) { ...CartFields } } ${CART_FIELDS}`,
    { id }
  );
  return normalizeCart(data);
}

export async function addLines(cartId, lines) {
  const data = await graphql(
    `mutation AddLines($cartId: ID!, $lines: [CartLineInput!]!) {
      cartLinesAdd(cartId: $cartId, lines: $lines) { cart { ...CartFields } userErrors { message } }
    } ${CART_FIELDS}`,
    { cartId, lines }
  );
  if (data.cartLinesAdd?.userErrors?.length) throw new Error(data.cartLinesAdd.userErrors[0].message);
  return normalizeCart(data.cartLinesAdd);
}

export async function updateLines(cartId, lines) {
  const data = await graphql(
    `mutation UpdateLines($cartId: ID!, $lines: [CartLineUpdateInput!]!) {
      cartLinesUpdate(cartId: $cartId, lines: $lines) { cart { ...CartFields } userErrors { message } }
    } ${CART_FIELDS}`,
    { cartId, lines }
  );
  if (data.cartLinesUpdate?.userErrors?.length) throw new Error(data.cartLinesUpdate.userErrors[0].message);
  return normalizeCart(data.cartLinesUpdate);
}

export async function removeLines(cartId, lineIds) {
  const data = await graphql(
    `mutation RemoveLines($cartId: ID!, $lineIds: [ID!]!) {
      cartLinesRemove(cartId: $cartId, lineIds: $lineIds) { cart { ...CartFields } userErrors { message } }
    } ${CART_FIELDS}`,
    { cartId, lineIds }
  );
  if (data.cartLinesRemove?.userErrors?.length) throw new Error(data.cartLinesRemove.userErrors[0].message);
  return normalizeCart(data.cartLinesRemove);
}

export async function setDiscountCodes(cartId, discountCodes) {
  const data = await graphql(
    `mutation Discount($cartId: ID!, $discountCodes: [String!]!) {
      cartDiscountCodesUpdate(cartId: $cartId, discountCodes: $discountCodes) {
        cart { ...CartFields } userErrors { message }
      }
    } ${CART_FIELDS}`,
    { cartId, discountCodes }
  );
  if (data.cartDiscountCodesUpdate?.userErrors?.length)
    throw new Error(data.cartDiscountCodesUpdate.userErrors[0].message);
  return normalizeCart(data.cartDiscountCodesUpdate);
}

/* ------------------------------- customers ------------------------------ */

const CUSTOMER_FIELDS = `
  id firstName lastName displayName email phone
  addresses(first: 20) {
    edges { node { id firstName lastName address1 address2 city province zip country phone isDefault } }
  }
  orders(first: 30, sortKey: CREATED_AT, reverse: true) {
    edges {
      node {
        id name createdAt
        totalPrice { amount currencyCode }
        financialStatus
        fulfillmentStatus
        lineItems(first: 10) {
          edges { node { title quantity image { url } originalUnitPrice { amount currencyCode } } }
        }
      }
    }
  }
`;

export async function customerLogin(email, password) {
  const data = await graphql(
    `mutation Login($input: CustomerAccessTokenCreateInput!) {
      customerAccessTokenCreate(input: $input) {
        customerAccessToken { accessToken expiresAt }
        customerUserErrors { code message field }
      }
    }`,
    { input: { email, password } }
  );
  const result = data.customerAccessTokenCreate;
  if (result.customerUserErrors?.length) throw new Error(result.customerUserErrors[0].message);
  if (!result.customerAccessToken) throw new Error('Invalid email or password');
  return result.customerAccessToken;
}

export async function customerRegister(input) {
  const data = await graphql(
    `mutation Register($input: CustomerCreateInput!) {
      customerCreate(input: $input) {
        customer { id email firstName lastName }
        userErrors { field message }
      }
    }`,
    { input }
  );
  const result = data.customerCreate;
  if (result.userErrors?.length) throw new Error(result.userErrors[0].message);
  return result.customer;
}

export async function customerRecover(email) {
  const data = await graphql(
    `mutation Recover($email: String!) {
      customerRecover(email: $email) { userErrors { field message } }
    }`,
    { email }
  );
  if (data.customerRecover?.userErrors?.length) throw new Error(data.customerRecover.userErrors[0].message);
}

export async function fetchCustomer(token) {
  const data = await graphql(
    `query Customer($token: String!) { customer(customerAccessToken: $token) { ...CustomerFields } }
     fragment CustomerFields on Customer { ${CUSTOMER_FIELDS} }`,
    { token }
  );
  return data.customer;
}

export async function customerLogout(token) {
  await graphql(
    `mutation Logout($token: String!) { customerAccessTokenDelete(customerAccessToken: $token) { deletedAccessToken } }`,
    { token }
  ).catch(() => null);
}

export async function updateCustomer(token, input) {
  const data = await graphql(
    `mutation Update($token: String!, $input: CustomerUpdateInput!) {
      customerUpdate(customerAccessToken: $token, customer: $input) {
        customer { id firstName lastName email phone }
        userErrors { field message }
      }
    }`,
    { token, input }
  );
  const result = data.customerUpdate;
  if (result.userErrors?.length) throw new Error(result.userErrors[0].message);
  return result.customer;
}

export async function createAddress(token, address) {
  const data = await graphql(
    `mutation AddAddress($token: String!, $address: MailingAddressInput!) {
      customerAddressCreate(customerAccessToken: $token, address: $address) {
        customerAddress { id }
        userErrors { field message }
      }
    }`,
    { token, address }
  );
  const result = data.customerAddressCreate;
  if (result.userErrors?.length) throw new Error(result.userErrors[0].message);
  return result.customerAddress;
}

export async function deleteAddress(token, id) {
  const data = await graphql(
    `mutation DeleteAddress($token: String!, $id: ID!) {
      customerAddressDelete(customerAccessToken: $token, id: $id) {
        deletedCustomerAddressId userErrors { field message }
      }
    }`,
    { token, id }
  );
  if (data.customerAddressDelete?.userErrors?.length)
    throw new Error(data.customerAddressDelete.userErrors[0].message);
}

export async function setDefaultAddress(token, id) {
  const data = await graphql(
    `mutation DefaultAddress($token: String!, $id: ID!) {
      customerDefaultAddressUpdate(customerAccessToken: $token, addressId: $id) {
        customer { id } userErrors { field message }
      }
    }`,
    { token, id }
  );
  if (data.customerDefaultAddressUpdate?.userErrors?.length)
    throw new Error(data.customerDefaultAddressUpdate.userErrors[0].message);
}
