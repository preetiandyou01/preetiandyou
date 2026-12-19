// Helpers for the checkout address step: Indian states, checks that catch
// common typing mistakes, and conversion between the shapes the site uses.

export const INDIAN_STATES = [
  ['Andaman and Nicobar Islands', 'AN'], ['Andhra Pradesh', 'AP'], ['Arunachal Pradesh', 'AR'], ['Assam', 'AS'],
  ['Bihar', 'BR'], ['Chandigarh', 'CH'], ['Chhattisgarh', 'CG'], ['Dadra and Nagar Haveli and Daman and Diu', 'DN'],
  ['Delhi', 'DL'], ['Goa', 'GA'], ['Gujarat', 'GJ'], ['Haryana', 'HR'], ['Himachal Pradesh', 'HP'],
  ['Jammu and Kashmir', 'JK'], ['Jharkhand', 'JH'], ['Karnataka', 'KA'], ['Kerala', 'KL'], ['Ladakh', 'LA'],
  ['Lakshadweep', 'LD'], ['Madhya Pradesh', 'MP'], ['Maharashtra', 'MH'], ['Manipur', 'MN'], ['Meghalaya', 'ML'],
  ['Mizoram', 'MZ'], ['Nagaland', 'NL'], ['Odisha', 'OR'], ['Puducherry', 'PY'], ['Punjab', 'PB'],
  ['Rajasthan', 'RJ'], ['Sikkim', 'SK'], ['Tamil Nadu', 'TN'], ['Telangana', 'TS'], ['Tripura', 'TR'],
  ['Uttar Pradesh', 'UP'], ['Uttarakhand', 'UK'], ['West Bengal', 'WB'],
];

const STATE_ALIASES = { 'new delhi': 'Delhi', 'nct of delhi': 'Delhi', orissa: 'Odisha', uttaranchal: 'Uttarakhand', pondicherry: 'Puducherry' };

/** The state's proper name for any spelling or code the shopper or Shopify gave. */
export function stateName(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  const lower = raw.toLowerCase();
  if (STATE_ALIASES[lower]) return STATE_ALIASES[lower];
  const hit = INDIAN_STATES.find(([name, code]) => name.toLowerCase() === lower || code.toLowerCase() === lower);
  return hit ? hit[0] : raw;
}

export function stateCode(value) {
  const name = stateName(value);
  return INDIAN_STATES.find(([n]) => n === name)?.[1] || '';
}

export const blankAddress = {
  fullname: '', mobile: '', email: '', pincode: '', flatno: '', area: '', landmark: '',
  city_district: '', state: '', type: 'Home', makeDefault: false,
};

/** Ten digits starting 6–9, after dropping +91, 91 or a leading 0. */
export function cleanMobile(value) {
  let digits = String(value || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return digits;
}

/** Field → message for every problem in the form; an empty object means it is fine. */
export function validateAddress(form, { needEmail = false } = {}) {
  const errors = {};
  const name = String(form.fullname || '').trim();
  if (name.length < 2) errors.fullname = 'Enter the receiver’s full name.';
  else if (/\d/.test(name)) errors.fullname = 'Name should not have numbers.';
  if (!/^[6-9]\d{9}$/.test(cleanMobile(form.mobile))) errors.mobile = 'Enter a 10-digit mobile number (starts with 6, 7, 8 or 9).';
  const email = String(form.email || '').trim();
  if (needEmail && !email) errors.email = 'Enter your email for order updates.';
  else if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.email = 'This email does not look right.';
  if (!/^[1-9]\d{5}$/.test(String(form.pincode || '').trim())) errors.pincode = 'Enter a 6-digit PIN code.';
  if (String(form.flatno || '').trim().length < 2) errors.flatno = 'Enter the house / flat number and building.';
  if (String(form.area || '').trim().length < 3) errors.area = 'Enter the area, street or locality.';
  if (String(form.city_district || '').trim().length < 2) errors.city_district = 'Enter the city or district.';
  if (!stateCode(form.state)) errors.state = 'Choose the state.';
  return errors;
}

/** Any saved address (site or Shopify shape) as form values, for editing. */
export function toForm(address = {}) {
  const fullname = address.fullname || [address.firstName, address.lastName].filter(Boolean).join(' ');
  return {
    ...blankAddress,
    fullname,
    mobile: cleanMobile(address.mobile || address.phone),
    email: address.email || '',
    pincode: String(address.pincode || address.zip || '').replace(/\s/g, ''),
    flatno: address.flatno || address.address1 || '',
    area: address.area || address.address2 || '',
    landmark: address.landmark || '',
    city_district: address.city_district || address.city || '',
    state: stateName(address.state || address.province),
    type: address.type || 'Home',
  };
}

/** Clean form values, ready to save. */
export function tidyAddress(form) {
  const trim = (v) => String(v || '').trim().replace(/\s+/g, ' ');
  return {
    ...form,
    fullname: trim(form.fullname),
    mobile: cleanMobile(form.mobile),
    email: trim(form.email).toLowerCase(),
    pincode: trim(form.pincode),
    flatno: trim(form.flatno),
    area: trim(form.area),
    landmark: trim(form.landmark),
    city_district: trim(form.city_district),
    state: stateName(form.state),
  };
}

/** One line of the address for cards and the review step. */
export function addressLine(address = {}) {
  const f = toForm(address);
  return [f.flatno, f.area, f.landmark && `Near ${f.landmark}`, f.city_district, f.state && `${f.state} - ${f.pincode}`]
    .filter(Boolean).join(', ');
}

/** The address as Shopify's cart delivery address, so checkout opens already filled in. */
export function toCartAddress(address) {
  const f = toForm(address);
  const [firstName, ...rest] = f.fullname.split(/\s+/);
  return {
    firstName: firstName || '',
    lastName: rest.join(' ') || firstName || '',
    address1: f.flatno,
    address2: [f.area, f.landmark && `Near ${f.landmark}`].filter(Boolean).join(', '),
    city: f.city_district,
    provinceCode: stateCode(f.state),
    zip: f.pincode,
    countryCode: 'IN',
    phone: `+91${f.mobile}`,
  };
}

/** "Mon, 28 Dec" for 4 to 7 business days from `from`, skipping Sundays. */
export function deliveryWindow(from = new Date(), minDays = 4, maxDays = 7) {
  const add = (days) => {
    const d = new Date(from);
    let left = days;
    while (left > 0) {
      d.setDate(d.getDate() + 1);
      if (d.getDay() !== 0) left -= 1;
    }
    return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  };
  return { from: add(minDays), to: add(maxDays) };
}
