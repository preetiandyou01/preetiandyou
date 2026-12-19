// Corporate enquiries (new joinee kits, bulk gifting) sent from the website form.
// Each enquiry is one Shopify metaobject (type corporate_enquiry) with the form as
// JSON plus a status the owner changes in Admin > Leads. Storefront access is off,
// so the details are only readable through the admin API.
import crypto from 'node:crypto';
import { adminGraphql, assertNoUserErrors, ShopifyError } from './shopify.js';
import { JOINEE_KITS } from '../../src/data/joineeKits.js';
import { createAccountStore, normalEmail } from './companyAccounts.js';

export const ENQUIRY_TYPE = 'corporate_enquiry';
export const LEAD_STATUSES = ['new', 'contacted', 'quoted', 'won', 'lost'];
export const KIT_TYPES = ['new-joinee', 'festive', 'work-anniversary', 'event', 'other'];
export const BUDGETS = ['under-500', '500-1000', '1000-2000', '2000-3500', '3500-plus', 'not-sure'];
export const KIT_HANDLES = JOINEE_KITS.map((k) => k.handle);

/**
 * Signed token the website gets back with a new enquiry, so that browser (and only it)
 * can add its kit shortlist to that enquiry later without signing in.
 */
export function enquiryToken(id, env = process.env) {
  const secret = env.ADMIN_SESSION_SECRET || env.SHOPIFY_CLIENT_SECRET || '';
  if (!secret) return '';
  return crypto.createHmac('sha256', `enquiry:${secret}`).update(String(id)).digest('base64url').slice(0, 32);
}

const safeEqual = (a, b) => {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y);
};

const bad = (message, status = 400, code = 'bad_request') => new ShopifyError(message, { status, code });
// eslint-disable-next-line no-control-regex -- drop control characters from form text
const text = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').replace(/[ \t]+/g, ' ').trim().slice(0, max);
const oneLine = (v, max) => text(v, max).replace(/\s+/g, ' ');

/** Check and tidy a form sent from the website. Throws a friendly 400 on bad input. */
export function cleanEnquiry(input = {}, { now = new Date() } = {}) {
  const e = {
    company: oneLine(input.company, 120),
    name: oneLine(input.name, 80),
    email: oneLine(input.email, 120).toLowerCase(),
    phone: oneLine(input.phone, 20).replace(/[^\d+]/g, ''),
    city: oneLine(input.city, 60),
    kitType: KIT_TYPES.includes(input.kitType) ? input.kitType : 'new-joinee',
    quantity: Math.round(Number(input.quantity)),
    budget: BUDGETS.includes(input.budget) ? input.budget : 'not-sure',
    neededBy: /^\d{4}-\d{2}-\d{2}$/.test(String(input.neededBy || '')) ? input.neededBy : '',
    branding: Boolean(input.branding),
    message: text(input.message, 1500),
    page: oneLine(input.page, 120),
  };
  if (!e.company) throw bad('Please enter your company name.');
  if (!e.name) throw bad('Please enter your name.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.email)) throw bad('Please enter a valid work email.');
  if (!/^\+?\d{10,13}$/.test(e.phone)) throw bad('Please enter a valid phone number (10 digits).');
  if (!Number.isFinite(e.quantity) || e.quantity < 1 || e.quantity > 100000) throw bad('Please enter how many kits you need.');
  if (e.neededBy && e.neededBy < now.toISOString().slice(0, 10)) throw bad('The date needed cannot be in the past.');
  return e;
}

const parse = (node) => {
  const f = Object.fromEntries((node?.fields || []).map((x) => [x.key, x.value]));
  let data = {};
  try { data = JSON.parse(f.data || '{}'); } catch { data = {}; }
  return {
    id: node.id,
    ...data,
    status: LEAD_STATUSES.includes(f.status) ? f.status : 'new',
    note: (f.note || '').trim(),
    createdAt: data.createdAt || node.updatedAt,
    updatedAt: node.updatedAt,
  };
};

export function createEnquiryStore({ env = process.env, fetchImpl = fetch, now = () => new Date() } = {}) {
  const gql = (query, variables) => adminGraphql(query, variables, { env, fetchImpl });
  const accounts = createAccountStore({ env, fetchImpl, now });
  let ensured = false;

  async function ensureDefinition() {
    if (ensured) return;
    const data = await gql(`query LeadDefinition($type: String!) { metaobjectDefinitionByType(type: $type) { id } }`, { type: ENQUIRY_TYPE });
    if (!data.metaobjectDefinitionByType) {
      const created = await gql(
        `mutation LeadCreateDefinition($definition: MetaobjectDefinitionCreateInput!) {
          metaobjectDefinitionCreate(definition: $definition) { metaobjectDefinition { id } userErrors { field message } }
        }`,
        {
          definition: {
            type: ENQUIRY_TYPE,
            name: 'Corporate enquiry',
            description: 'Bulk and new joinee kit enquiries from the website form.',
            access: { storefront: 'NONE' },
            fieldDefinitions: [
              { key: 'data', name: 'Form', type: 'json', required: true },
              { key: 'status', name: 'Status', type: 'single_line_text_field', required: false },
              { key: 'note', name: 'Note', type: 'multi_line_text_field', required: false },
            ],
          },
        }
      );
      assertNoUserErrors(created.metaobjectDefinitionCreate, 'Could not set up enquiries');
    }
    ensured = true;
  }

  async function list() {
    await ensureDefinition();
    const out = [];
    let after = null;
    for (let i = 0; i < 10; i += 1) {
      const data = await gql(
        `query LeadObjects($type: String!, $after: String) {
          metaobjects(type: $type, first: 250, after: $after) { nodes { id handle updatedAt fields { key value } } pageInfo { hasNextPage endCursor } }
        }`,
        { type: ENQUIRY_TYPE, after }
      );
      out.push(...data.metaobjects.nodes.map(parse));
      if (!data.metaobjects.pageInfo.hasNextPage) break;
      after = data.metaobjects.pageInfo.endCursor;
    }
    return out.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }

  async function create(input) {
    const enquiry = { ...cleanEnquiry(input, { now: now() }), createdAt: now().toISOString() };
    await ensureDefinition();
    const data = await gql(
      `mutation LeadObjectCreate($metaobject: MetaobjectCreateInput!) {
        metaobjectCreate(metaobject: $metaobject) { metaobject { id handle updatedAt fields { key value } } userErrors { field message } }
      }`,
      { metaobject: { type: ENQUIRY_TYPE, fields: [{ key: 'data', value: JSON.stringify(enquiry) }, { key: 'status', value: 'new' }] } }
    );
    return parse(assertNoUserErrors(data.metaobjectCreate, 'Could not save your enquiry').metaobject);
  }

  /** Website: save the kits a company shortlisted on its dashboard. */
  // A shortlist can come from the browser that sent the enquiry (token) or from the
  // company's own login (same email as the enquiry).
  async function shortlist({ reference, token, kits } = {}, account = null) {
    const id = `gid://shopify/Metaobject/${String(reference || '').replace(/\D/g, '')}`;
    const byToken = /\d$/.test(id) && safeEqual(token, enquiryToken(id, env));
    if (!/\d$/.test(id) || (!byToken && !account)) throw bad('This enquiry could not be found. Please send the form again.', 404, 'not_found');
    const chosen = [...new Set((Array.isArray(kits) ? kits : []).filter((k) => KIT_HANDLES.includes(k)))];
    const found = await gql(`query LeadObject($id: ID!) { metaobject(id: $id) { id handle updatedAt fields { key value } } }`, { id });
    if (!found.metaobject) throw bad('This enquiry could not be found. Please send the form again.', 404, 'not_found');
    const current = parse(found.metaobject);
    if (!byToken && normalEmail(current.email) !== account.email) throw bad('This enquiry could not be found. Please send the form again.', 404, 'not_found');
    const data = Object.fromEntries(Object.entries(current).filter(([k]) => !['id', 'status', 'note', 'updatedAt'].includes(k)));
    data.kits = chosen;
    data.kitsAt = now().toISOString();
    const saved = await gql(
      `mutation LeadObjectUpdate($id: ID!, $metaobject: MetaobjectUpdateInput!) {
        metaobjectUpdate(id: $id, metaobject: $metaobject) { metaobject { id handle updatedAt fields { key value } } userErrors { field message } }
      }`,
      { id, metaobject: { fields: [{ key: 'data', value: JSON.stringify(data) }] } }
    );
    assertNoUserErrors(saved.metaobjectUpdate, 'Could not save your shortlist');
    return { ok: true, kits: chosen };
  }

  async function update({ id, status, note } = {}) {
    if (!/^gid:\/\/shopify\/Metaobject\/\d+$/.test(String(id || ''))) throw bad('Lead not found.');
    const fields = [];
    if (status !== undefined) {
      if (!LEAD_STATUSES.includes(status)) throw bad('Unknown status.');
      fields.push({ key: 'status', value: status });
    }
    if (note !== undefined) fields.push({ key: 'note', value: text(note, 2000) || ' ' });
    if (!fields.length) throw bad('Nothing to change.');
    const data = await gql(
      `mutation LeadObjectUpdate($id: ID!, $metaobject: MetaobjectUpdateInput!) {
        metaobjectUpdate(id: $id, metaobject: $metaobject) { metaobject { id handle updatedAt fields { key value } } userErrors { field message } }
      }`,
      { id, metaobject: { fields } }
    );
    return parse(assertNoUserErrors(data.metaobjectUpdate, 'Could not save').metaobject);
  }

  async function remove({ id } = {}) {
    if (!/^gid:\/\/shopify\/Metaobject\/\d+$/.test(String(id || ''))) throw bad('Lead not found.');
    const data = await gql(`mutation LeadObjectDelete($id: ID!) { metaobjectDelete(id: $id) { deletedId userErrors { field message } } }`, { id });
    assertNoUserErrors(data.metaobjectDelete, 'Could not delete');
    return { deleted: id };
  }

  /** Portal: the enquiries sent with this company's login email, without admin notes. */
  async function forAccount(account) {
    const mine = (await list()).filter((l) => normalEmail(l.email) === account.email);
    return mine.map(({ note: _note, ...l }) => ({ ...l, reference: l.id.split("/").pop() }));
  }

  return {
    create,
    shortlist,
    forAccount,
    accounts,
    async adminList() {
      const [leads, logins] = await Promise.all([list(), accounts.list().catch(() => [])]);
      const byEmail = new Map(logins.map((a) => [a.email, a]));
      for (const l of leads) {
        const a = byEmail.get(normalEmail(l.email));
        l.login = a ? (a.disabled ? 'off' : 'on') : 'none';
      }
      return { leads, newCount: leads.filter((l) => l.status === 'new').length };
    },
    async adminLoginLink(body) { return accounts.adminResetLink(body); },
    async adminLoginDisabled(body) { return accounts.adminSetDisabled(body); },
    async adminUpdate(body) { return { lead: await update(body) }; },
    async adminDelete(body) { return remove(body); },
  };
}
