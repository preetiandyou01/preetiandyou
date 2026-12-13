/*
 * Occasions and recipients for the home circles, the menu and /shop?gift=<slug>.
 *
 * Each entry matches products by keywords (`words`, a regex source) in the
 * product title, type, tags and description. When nothing matches, `fallback`
 * keywords are tried, so a link never lands on an empty page.
 *
 * Occasions carry a date rule so the ones coming up this month or next show
 * first. `date` is [month, day]; `nth` is [month, weekday (0 = Sun), n];
 * `byYear` lists festivals that move with the lunar calendar (YYYY-MM-DD).
 */

export const OCCASIONS = [
  { slug: 'christmas', name: 'Christmas', date: [12, 25], words: 'christmas|xmas|santa', fallback: 'hamper|surprise' },
  { slug: 'new-year', name: 'New Year', date: [1, 1], words: 'new year', fallback: 'christmas|hamper|surprise' },
  { slug: 'valentines-day', name: "Valentine's Day", date: [2, 14], words: 'valentine', fallback: 'couple|love' },
  { slug: 'womens-day', name: "Women's Day", date: [3, 8], words: "women'?s day|\\bwomen\\b", fallback: '\\bher\\b' },
  { slug: 'holi', name: 'Holi', byYear: { 2026: '2026-03-04', 2027: '2027-03-22', 2028: '2028-03-11' }, date: [3, 10], words: '\\bholi\\b|gulaal', fallback: 'hamper|surprise' },
  { slug: 'mothers-day', name: "Mother's Day", nth: [5, 0, 2], words: "mother|\\bmom\\b|\\bmaa\\b|mummy", fallback: '\\bher\\b' },
  { slug: 'brothers-day', name: "Brother's Day", date: [5, 24], words: 'brother|\\bbhai\\b', fallback: '\\bhim\\b' },
  { slug: 'fathers-day', name: "Father's Day", nth: [6, 0, 3], words: 'father|papa|\\bdad\\b', fallback: '\\bhim\\b' },
  { slug: 'friendship-day', name: 'Friendship Day', nth: [8, 0, 1], words: 'friendship|\\bbff\\b|bestie|best friend', fallback: 'friend' },
  { slug: 'rakhi', name: 'Rakhi', byYear: { 2026: '2026-08-28', 2027: '2027-08-17', 2028: '2028-08-05' }, date: [8, 15], words: 'rakhi|raksha', fallback: 'brother|sister|hamper' },
  { slug: 'teachers-day', name: "Teacher's Day", date: [9, 5], words: 'teacher', fallback: 'thank you' },
  { slug: 'karwa-chauth', name: 'Karwa Chauth', byYear: { 2026: '2026-10-29', 2027: '2027-10-18', 2028: '2028-10-06' }, date: [10, 20], words: 'karwa', fallback: 'wife|couple' },
  { slug: 'diwali', name: 'Diwali', byYear: { 2026: '2026-11-08', 2027: '2027-10-29', 2028: '2028-10-17' }, date: [11, 1], words: 'diwali|diya|festive', fallback: 'hamper' },
  { slug: 'bhai-dooj', name: 'Bhai Dooj', byYear: { 2026: '2026-11-11', 2027: '2027-10-31', 2028: '2028-10-19' }, date: [11, 3], words: 'bhai|brother', fallback: '\\bhim\\b' },
  { slug: 'mens-day', name: "Men's Day", date: [11, 19], words: "men'?s day|\\bmen\\b", fallback: '\\bhim\\b' },
  // Any time of year
  { slug: 'birthday', name: 'Birthday', words: 'birthday|bday', fallback: 'surprise' },
  { slug: 'anniversary', name: 'Anniversary', words: 'anniversary', fallback: 'couple' },
  { slug: 'wedding', name: 'Wedding', words: 'wedding|marriage|shaadi', fallback: 'couple|anniversary' },
  { slug: 'honeymoon', name: 'Honeymoon', words: 'honeymoon', fallback: 'couple' },
  { slug: 'courtship', name: 'Courtship', words: 'engag|courtship|roka', fallback: 'couple|love' },
  { slug: 'proposal', name: 'Proposal', words: 'propos|marry me', fallback: 'valentine|couple' },
  { slug: 'just-like-that', name: 'Just Like That', words: 'just because|surprise', fallback: 'love' },
  { slug: 'housewarming', name: 'Housewarming', words: 'housewarm|new home|griha', fallback: 'hamper' },
];

export const RECIPIENTS = [
  { slug: 'her', name: 'Her', words: '\\bher\\b|\\bwomen\\b', fallback: 'jewellery' },
  { slug: 'him', name: 'Him', words: '\\bhim\\b|\\bmen\\b', fallback: 'wallet|keychain' },
  { slug: 'couple', name: 'Couple', words: 'couple', fallback: 'love' },
  { slug: 'wife', name: 'Wife', words: '\\bwife\\b', fallback: '\\bher\\b|couple' },
  { slug: 'husband', name: 'Husband', words: 'husband', fallback: '\\bhim\\b|couple' },
  { slug: 'girlfriend', name: 'Girlfriend', words: 'girlfriend', fallback: '\\bher\\b' },
  { slug: 'boyfriend', name: 'Boyfriend', words: 'boyfriend', fallback: '\\bhim\\b' },
  { slug: 'fiance', name: 'Fiance', words: 'fianc|engag', fallback: 'couple' },
  { slug: 'future-wife', name: 'Future Wife', words: 'future wife|fianc', fallback: 'girlfriend|\\bher\\b' },
  { slug: 'future-husband', name: 'Future Husband', words: 'future husband|fianc', fallback: 'boyfriend|\\bhim\\b' },
  { slug: 'mother', name: 'Mother', words: "mother|\\bmom\\b|\\bmaa\\b|mummy", fallback: '\\bher\\b' },
  { slug: 'father', name: 'Father', words: 'father|papa|\\bdad\\b', fallback: '\\bhim\\b' },
  { slug: 'parents', name: 'Parents', words: 'parent|mother|father|\\bmom\\b|papa', fallback: 'couple' },
  { slug: 'sister', name: 'Sister', words: 'sister|\\bdidi\\b', fallback: '\\bher\\b' },
  { slug: 'brother', name: 'Brother', words: 'brother|\\bbhai\\b', fallback: '\\bhim\\b' },
  { slug: 'friends', name: 'Friends', words: 'friend|\\bbff\\b|bestie', fallback: 'surprise' },
  { slug: 'son', name: 'Son', words: '\\bson\\b', fallback: '\\bhim\\b' },
  { slug: 'daughter', name: 'Daughter', words: 'daughter', fallback: '\\bher\\b' },
  { slug: 'new-parents', name: 'New Parents', words: 'new parent|\\bbaby\\b', fallback: 'parent|couple' },
  { slug: 'new-mom', name: 'New Mom', words: 'new mom|\\bbaby\\b', fallback: "mother|\\bmom\\b|\\bher\\b" },
  { slug: 'new-dad', name: 'New Dad', words: 'new dad|\\bbaby\\b', fallback: 'father|papa|\\bdad\\b|\\bhim\\b' },
  { slug: 'grandparents', name: 'Grandparents', words: 'grand|dadi|nani', fallback: 'parent' },
  { slug: 'colleagues', name: 'Colleagues', words: 'colleague|office|desk', fallback: 'thank you' },
  { slug: 'teacher', name: 'Teacher', words: 'teacher', fallback: 'thank you' },
];

const ALL = [...OCCASIONS.map((o) => ({ ...o, kind: 'occasion' })), ...RECIPIENTS.map((r) => ({ ...r, kind: 'recipient' }))];

export const findGift = (slug) => ALL.find((g) => g.slug === slug);

export const giftLink = (slug) => `/shop?gift=${slug}`;

export const giftTitle = (gift) => (gift.kind === 'recipient' ? `Gifts for ${gift.name}` : `${gift.name} Gifts`);

const productText = (p) => `${p.title || ''} ${p.productType || ''} ${(p.tags || []).join(' ')} ${p.description || ''}`.toLowerCase();

/**
 * Products for an occasion/recipient: keyword matches first, topped up with
 * fallback matches when there are fewer than 8, so the page never looks bare.
 */
export function productsForGift(products, gift) {
  const exact = products.filter((p) => new RegExp(gift.words, 'i').test(productText(p)));
  if (exact.length >= 8 || !gift.fallback) return exact;
  const seen = new Set(exact.map((p) => p.id ?? p.handle ?? p.title));
  const extra = products.filter((p) => !seen.has(p.id ?? p.handle ?? p.title) && new RegExp(gift.fallback, 'i').test(productText(p)));
  return [...exact, ...extra];
}

/* ------------------------------ dates ------------------------------ */

const DAY = 24 * 60 * 60 * 1000;

function nthWeekday(year, month, weekday, n) {
  const first = new Date(year, month - 1, 1);
  const offset = (weekday - first.getDay() + 7) % 7;
  return new Date(year, month - 1, 1 + offset + (n - 1) * 7);
}

function dateIn(occasion, year) {
  if (occasion.byYear?.[year]) {
    const [y, m, d] = occasion.byYear[year].split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  if (occasion.nth) return nthWeekday(year, ...occasion.nth);
  if (occasion.date) return new Date(year, occasion.date[0] - 1, occasion.date[1]);
  return null;
}

/** The next date (today or later) an occasion falls on, or null for any-time ones. */
export function nextDate(occasion, today = new Date()) {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const thisYear = dateIn(occasion, start.getFullYear());
  if (!thisYear) return null;
  return thisYear >= start ? thisYear : dateIn(occasion, start.getFullYear() + 1);
}

/**
 * Occasions in display order: those falling this month or next come first
 * (soonest first), then the any-time ones, then the rest of the year in order.
 * Each gets `when` (a Date) and `soon` (true for the first group).
 */
export function occasionsByMonth(today = new Date()) {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const windowEnd = new Date(start.getFullYear(), start.getMonth() + 2, 1); // end of next month
  const dated = [];
  const anyTime = [];
  OCCASIONS.forEach((o) => {
    const when = nextDate(o, start);
    if (when) dated.push({ ...o, kind: 'occasion', when, days: Math.round((when - start) / DAY) });
    else anyTime.push({ ...o, kind: 'occasion', when: null });
  });
  dated.sort((a, b) => a.when - b.when);
  const soon = dated.filter((o) => o.when < windowEnd).map((o) => ({ ...o, soon: true }));
  const later = dated.filter((o) => o.when >= windowEnd);
  return [...soon, ...anyTime, ...later];
}

export const shortDate = (d) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
