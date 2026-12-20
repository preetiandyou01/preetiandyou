// Who an order belongs to, for orderCreate's `customer` field.
// Shopify only upserts a customer by email or id (OrderCreateUpsertCustomerAttributesInput
// "requires at least one of id, email"), and most of our customers give only a mobile number.
// So: with an email, upsert by email; otherwise find the customer by phone or create them,
// then associate by id. If that fails, the order goes in without a customer (its phone stays).

/**
 * @returns {Promise<object|undefined>} an OrderCreateCustomerInput, or undefined for none.
 */
export async function orderCustomer(gql, { firstName, lastName, phone, email, tags = [] } = {}) {
  const name = { firstName: firstName || undefined, lastName: lastName || undefined };
  if (email) return { toUpsert: { ...name, phone: phone || undefined, email, tags } };
  if (!phone) return undefined;
  try {
    const found = await gql(
      `query OrderCustomerByPhone($query: String) { customers(first: 1, query: $query) { nodes { id } } }`,
      { query: `phone:${phone}` }
    );
    const id = found.customers?.nodes?.[0]?.id;
    if (id) return { toAssociate: { id } };
    const made = await gql(
      `mutation OrderCustomerCreate($input: CustomerInput!) {
        customerCreate(input: $input) { customer { id } userErrors { field message } }
      }`,
      { input: { ...name, phone, tags } }
    );
    const newId = made.customerCreate?.customer?.id;
    return newId ? { toAssociate: { id: newId } } : undefined;
  } catch {
    return undefined;
  }
}
