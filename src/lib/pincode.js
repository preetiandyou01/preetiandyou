// Delivery time by PIN code. We ship from Delhi NCR by standard (surface)
// courier, so the time depends on how far the PIN code is from Delhi.
// The first digits of an Indian PIN code give the postal region, which is
// all we need: no lookup service and nothing sent anywhere.

/** Business days (Sundays skipped) from order to delivery, per zone. */
export const ZONES = {
  ncr: { label: 'Delhi NCR', min: 2, max: 3 },
  north: { label: 'North India', min: 3, max: 5 },
  metro: { label: 'Metro city', min: 4, max: 6 },
  rest: { label: 'Rest of India', min: 5, max: 7 },
  remote: { label: 'Remote area', min: 7, max: 10 },
};

/** Personalised gifts are made after you approve the design. */
export const MAKING_DAYS = 2;

const NCR = ['110', '121', '122', '201'];
// Big cities with daily air and surface links from Delhi.
const METROS = {
  400: 'Mumbai', 401: 'Mumbai', 411: 'Pune', 560: 'Bengaluru', 600: 'Chennai',
  500: 'Hyderabad', 700: 'Kolkata', 380: 'Ahmedabad',
};
// Hill states, the North East and the islands take longer by courier.
const REMOTE = ['18', '19', '78', '79', '737', '744', '6825'];

const REGIONS = [
  ['11', 'Delhi'], ['12', 'Haryana'], ['13', 'Haryana'], ['160', 'Chandigarh'], ['14', 'Punjab'],
  ['15', 'Punjab'], ['16', 'Punjab'], ['17', 'Himachal Pradesh'], ['18', 'Jammu & Kashmir'],
  ['19', 'Jammu & Kashmir / Ladakh'], ['246', 'Uttarakhand'], ['247', 'Uttarakhand'], ['248', 'Uttarakhand'], ['249', 'Uttarakhand'],
  ['262', 'Uttarakhand'], ['263', 'Uttarakhand'],
  ['2', 'Uttar Pradesh'], ['3', 'Rajasthan'], ['36', 'Gujarat'], ['37', 'Gujarat'], ['38', 'Gujarat'], ['39', 'Gujarat'],
  ['403', 'Goa'], ['4', 'Maharashtra'], ['45', 'Madhya Pradesh'], ['46', 'Madhya Pradesh'], ['47', 'Madhya Pradesh'],
  ['48', 'Madhya Pradesh'], ['49', 'Chhattisgarh'], ['50', 'Telangana'], ['5', 'Andhra Pradesh'],
  ['56', 'Karnataka'], ['57', 'Karnataka'], ['58', 'Karnataka'], ['59', 'Karnataka'], ['605', 'Puducherry'],
  ['6', 'Tamil Nadu'], ['67', 'Kerala'], ['68', 'Kerala'], ['69', 'Kerala'], ['6825', 'Lakshadweep'],
  ['737', 'Sikkim'], ['744', 'Andaman & Nicobar'], ['7', 'West Bengal'], ['75', 'Odisha'], ['76', 'Odisha'],
  ['77', 'Odisha'], ['78', 'Assam'], ['79', 'North East'], ['8', 'Bihar / Jharkhand'],
];

const longest = (pin, prefixes) => prefixes.filter((p) => pin.startsWith(p)).sort((a, b) => b.length - a.length)[0];

/** A 6-digit Indian PIN code starts with 1–8 (9 is the army post). */
export const validPincode = (pin) => /^[1-8]\d{5}$/.test(String(pin || '').trim());

/** Zone and region for a PIN code, or null if it is not a valid one. */
export function pincodeInfo(raw) {
  const pin = String(raw || '').trim();
  if (!validPincode(pin)) return null;
  const regionKey = longest(pin, REGIONS.map(([p]) => p));
  const state = REGIONS.find(([p]) => p === regionKey)?.[1] || 'India';
  let zone = 'rest';
  if (NCR.some((p) => pin.startsWith(p))) zone = 'ncr';
  else if (longest(pin, REMOTE)) zone = 'remote';
  else if (METROS[pin.slice(0, 3)]) zone = 'metro';
  else if (/^(1[1-7]|2|3[0-4])/.test(pin)) zone = 'north';
  const city = zone === 'ncr' ? 'Delhi NCR' : METROS[pin.slice(0, 3)] || state;
  return { pin, zone, city, ...ZONES[zone] };
}

const addBusinessDays = (from, days) => {
  const d = new Date(from);
  for (let left = days; left > 0;) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() !== 0) left -= 1;
  }
  return d;
};
const fmt = (d) => d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });

/**
 * Delivery dates for a PIN code. Orders after 2 pm are packed the next day.
 * Without a valid PIN code it falls back to the all-India 4–7 days.
 */
export function deliveryEstimate(pin, { personalised = false, from = new Date() } = {}) {
  const info = pincodeInfo(pin);
  const { min, max } = info || { min: 4, max: 7 };
  const extra = (personalised ? MAKING_DAYS : 0) + (from.getHours() >= 14 ? 1 : 0);
  return {
    info,
    minDays: min + extra,
    maxDays: max + extra,
    from: fmt(addBusinessDays(from, min + extra)),
    to: fmt(addBusinessDays(from, max + extra)),
  };
}
