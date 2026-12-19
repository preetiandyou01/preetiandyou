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

import { giftPagePath } from './giftPages.js';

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

// Title words that mark a gift as romantic, or as clearly for her / for him.
// Family, friends and work recipients skip romantic gifts unless their own
// words match (so "Love You Mom" still shows for Mother).
const ROMANTIC = 'valentin|\\blove\\b|romanc|kiss|propos|marry|\\bdate\\b|cuddle|be mine|sweetheart|mushy|babe|pyaar|couple|his & hers|mr & mrs|two hearts|my person|say yes|night we met|where we met|our firsts|\\bus\\b|for two|teddy|heart box|rose day|promise day|hug day|honeymoon';
const HER_ONLY = '\\bher\\b|\\bgirls?\\b|saree|jhumka|claw clip|\\bhair\\b|glam|beauty|glow|\\bspa\\b|bridesmaid|\\bmom\\b|mother|sister|bhabhi|necklace|locket|bookmark|lipstick|women|tulip|pink';
const HIM_ONLY = "\\bhim\\b|\\bhis\\b|gentleman|groom|gamer|\\bgym\\b|\\bdad\\b|papa|father|\\bbhai\\b|\\bbro\\b|wallet|men's|\\bmen\\b|executive|sunglasses|beard";
const FAMILY = 'mom|mother|dad|papa|father|sister|brother|bhai|\\bbro\\b|bhabhi|\\bson\\b|daughter|grand';
const any = (...parts) => parts.filter(Boolean).join('|');

/**
 * Recipients. Products are ranked: title words in want (strongest), shop tags
 * in tags, then title words in soft. Titles matching avoid are left out
 * unless want matches too. items lists the Build Your Hamper gift types
 * that suit this person, best first.
 */
export const RECIPIENTS = [
  { slug: 'her', name: 'Her', want: '\\bher\\b|girl|glam|jhumka|claw clip|\\bhair\\b|beauty|glow|\\bspa\\b|necklace|locket|perfume|women', tags: ['cat-gifts-for-her', 'hamper-for-her'], soft: 'rose|crochet|teddy|bouquet|jewel', avoid: any(HIM_ONLY, FAMILY), items: ['beauty', 'jewellery', 'earrings', 'fragrance', 'flowers', 'hair', 'soft-toys', 'bags', 'chocolates'] },
  { slug: 'him', name: 'Him', want: "\\bhim\\b|\\bhis\\b|gentleman|groom|gamer|\\bgym\\b|wallet|executive|men's|\\bmen\\b|beard", tags: ['cat-gifts-for-him', 'hamper-for-him'], soft: 'coffee|brew|desk|tumbler|sipper|keychain', avoid: any(HER_ONLY, FAMILY), items: ['for-him', 'fragrance', 'chocolates', 'snacks', 'home'] },
  { slug: 'couple', name: 'Couple', want: "couple|his & hers|mr & mrs|two hearts|for two|\\bus\\b|\\bour\\b|pair", tags: ['cat-gifts-for-couples', 'hamper-for-couples'], soft: 'love|valentin', avoid: FAMILY, items: ['chocolates', 'home', 'flowers', 'snacks', 'fragrance'] },
  { slug: 'wife', name: 'Wife', want: 'wife|married|mr & mrs|\\bher\\b|necklace|locket|perfume|\\bspa\\b|rose', tags: ['cat-gifts-for-her', 'hamper-for-her', 'cat-anniversary-gifts'], soft: 'love|couple|\\bour\\b', avoid: any(HIM_ONLY, FAMILY, 'girl|bridesmaid|bhai'), items: ['jewellery', 'fragrance', 'beauty', 'flowers', 'bags', 'chocolates', 'home'] },
  { slug: 'husband', name: 'Husband', want: "husband|married|mr & mrs|\\bhim\\b|\\bhis\\b|gentleman|groom|wallet|men's", tags: ['cat-gifts-for-him', 'hamper-for-him', 'cat-anniversary-gifts'], soft: 'love|couple|\\bour\\b', avoid: any(HER_ONLY, FAMILY, 'gamer'), items: ['for-him', 'fragrance', 'chocolates', 'snacks', 'home'] },
  { slug: 'girlfriend', name: 'Girlfriend', want: '\\bher\\b|girlfriend|teddy|rose|pink|glam|be mine|sweetheart|necklace|locket|perfume', tags: ['cat-gifts-for-her', 'hamper-for-her', 'occasion-valentine-s'], soft: 'love|valentin|crochet|jewel', avoid: any(HIM_ONLY, FAMILY, 'married|wife|bridesmaid'), items: ['soft-toys', 'flowers', 'jewellery', 'beauty', 'fragrance', 'earrings', 'chocolates', 'bags'] },
  { slug: 'boyfriend', name: 'Boyfriend', want: "\\bhim\\b|\\bhis\\b|boyfriend|gamer|\\bgym\\b|gentleman|groom|wallet|men's", tags: ['cat-gifts-for-him', 'hamper-for-him', 'occasion-valentine-s'], soft: 'love|valentin|coffee|keychain', avoid: any(HER_ONLY, FAMILY, 'married|husband'), items: ['for-him', 'fragrance', 'chocolates', 'snacks'] },
  { slug: 'fiance', name: 'Fiance', want: 'propos|marry|say yes|ring|engag|forever|two hearts|our story|promise', tags: ['cat-gifts-for-couples', 'occasion-proposal', 'cat-anniversary-gifts'], soft: 'couple|love|\\bour\\b', avoid: FAMILY, items: ['flowers', 'jewellery', 'fragrance', 'chocolates', 'home'] },
  { slug: 'future-wife', name: 'Future Wife', want: 'propos|marry|say yes|ring|forever yours|\\bher\\b|necklace|locket|rose', tags: ['cat-gifts-for-her', 'occasion-proposal'], soft: 'love|perfume|jewel', avoid: any(HIM_ONLY, FAMILY), items: ['flowers', 'jewellery', 'fragrance', 'beauty', 'soft-toys', 'chocolates'] },
  { slug: 'future-husband', name: 'Future Husband', want: "propos|marry|say yes|\\bhim\\b|\\bhis\\b|wallet|gentleman|men's", tags: ['cat-gifts-for-him', 'occasion-proposal'], soft: 'love|couple', avoid: any(HER_ONLY, FAMILY), items: ['for-him', 'fragrance', 'chocolates', 'snacks'] },
  { slug: 'mother', name: 'Mother', want: '\\bmom\\b|mother|\\bmaa\\b|mummy', tags: ['occasion-mother-s-day'], soft: 'self-care|\\bspa\\b|\\btea\\b|plant|candle|perfume|krishna|hanuman|custom message|memories|saree|mithas|dry fruit|bath', avoid: any(ROMANTIC, HIM_ONLY, 'girl|bridesmaid|claw clip|gamer'), items: ['beauty', 'home', 'fragrance', 'flowers', 'snacks', 'chocolates', 'bags'] },
  { slug: 'father', name: 'Father', want: '\\bdad\\b|father|papa', tags: ['occasion-father-s-day'], soft: 'executive|desk|coffee|brew|\\btea\\b|dry fruit|mithas|wallet|grooming|hanuman|krishna|custom message|tumbler|sipper', avoid: any(ROMANTIC, HER_ONLY, 'gamer|boyfriend'), items: ['for-him', 'snacks', 'home', 'chocolates', 'fragrance'] },
  { slug: 'parents', name: 'Parents', want: 'parent|\\bmom\\b|\\bdad\\b|papa|mother|father|bhaiya bhabhi', tags: ['occasion-mother-s-day', 'occasion-father-s-day'], soft: 'custom message|memories|collage|mosaic|clock|calendar|album|\\btea\\b|dry fruit|mithas|plant|krishna|hanuman|cushion', avoid: any(ROMANTIC, 'girl|boy|gamer|\\bgym\\b|bridesmaid'), items: ['home', 'snacks', 'chocolates', 'flowers'] },
  { slug: 'sister', name: 'Sister', want: 'sister|\\bdidi\\b|bhabhi', tags: ['occasion-raksha-bandhan'], soft: 'jhumka|claw clip|\\bhair\\b|glow|beauty|crochet|pocket money|glam|bookmark|keychain|main character|candy|cookie', avoid: any(ROMANTIC, HIM_ONLY), items: ['beauty', 'earrings', 'hair', 'jewellery', 'soft-toys', 'chocolates', 'bags', 'fragrance'] },
  { slug: 'brother', name: 'Brother', want: 'brother|\\bbhai\\b|\\bbro\\b', tags: ['occasion-raksha-bandhan'], soft: 'gamer|\\bgym\\b|wallet|grooming|coffee|brew|desk|tumbler|sipper|keychain|pocket money|cookie', avoid: any(ROMANTIC, HER_ONLY), items: ['for-him', 'chocolates', 'snacks', 'fragrance', 'home'] },
  { slug: 'friends', name: 'Friends', want: 'friend|\\bbff\\b|bestie', tags: ['cat-friendship-gifts'], soft: 'crochet|keychain|main character|pocket money|cookie|candy|choco|mocktail|polaroid|film strip|twinkle|music|book', avoid: any(ROMANTIC, FAMILY), items: ['chocolates', 'soft-toys', 'snacks', 'home', 'beauty', 'flowers'] },
  { slug: 'son', name: 'Son', want: '\\bson\\b|\\bboy\\b|\\bkids?\\b|child', tags: [], soft: 'gamer|\\bgym\\b|keychain|cookie|candy|choco|wallet|tumbler|sipper|twinkle|moon lamp', avoid: any(ROMANTIC, HER_ONLY, 'father|\\bdad\\b|papa|husband'), items: ['chocolates', 'snacks', 'home', 'for-him', 'soft-toys'] },
  { slug: 'daughter', name: 'Daughter', want: 'daughter|\\bgirls?\\b', tags: [], soft: 'crochet|\\bhair\\b|claw clip|jhumka|glow|bookmark|keychain|pink cloud|candy|tulip|twinkle', avoid: any(ROMANTIC, HIM_ONLY, 'bridesmaid|\\bmom\\b|mother|wife'), items: ['soft-toys', 'hair', 'earrings', 'chocolates', 'beauty', 'bags', 'jewellery'] },
  { slug: 'new-parents', name: 'New Parents', want: 'new parent|\\bbaby\\b|\\bchild\\b|family|parent', tags: [], soft: 'album|custom message|film strip|memories|calendar|mosaic|cushion|clock|collage|dry fruit|mithas|\\btea\\b', avoid: any(ROMANTIC, 'gamer|\\bgym\\b|bridesmaid'), items: ['home', 'snacks', 'chocolates', 'soft-toys', 'flowers'] },
  { slug: 'new-mom', name: 'New Mom', want: 'new mom|\\bbaby\\b|\\bmom\\b|mother', tags: [], soft: 'self-care|\\bspa\\b|bath|\\btea\\b|cozy|candle|album|cushion|memories', avoid: any(ROMANTIC, HIM_ONLY, 'bridesmaid|girl'), items: ['beauty', 'home', 'flowers', 'snacks', 'soft-toys', 'chocolates'] },
  { slug: 'new-dad', name: 'New Dad', want: 'new dad|\\bbaby\\b|\\bdad\\b|papa|father', tags: [], soft: 'coffee|brew|desk|tumbler|sipper|wallet|album|memories|grooming', avoid: any(ROMANTIC, HER_ONLY, 'gamer|boyfriend'), items: ['for-him', 'snacks', 'chocolates', 'home'] },
  { slug: 'grandparents', name: 'Grandparents', want: 'grand(parent|ma|pa)|dadi|nani|\\bdada\\b|\\bnana\\b', tags: [], soft: 'krishna|hanuman|\\btea\\b|dry fruit|mithas|plant|custom message|memories|collage|album|clock|calendar|cushion|mosaic', avoid: any(ROMANTIC, 'girl|\\bboy\\b|gamer|\\bgym\\b|bridesmaid|glam|claw clip|jhumka'), items: ['snacks', 'home', 'chocolates', 'flowers'] },
  { slug: 'colleagues', name: 'Colleagues', want: 'colleague|office|executive', tags: ['cat-thank-you-gifts'], soft: 'desk|coffee|brew|\\btea\\b|cookie|choco|truffle|dry fruit|mithas|plant|tumbler|sipper|calendar|bookmark|candle|mini hamper|little luxuries', avoid: any(ROMANTIC, FAMILY, 'portrait|sketch|saree|bridesmaid|jhumka|claw clip|\\bhair\\b|gamer|lipstick'), items: ['chocolates', 'snacks', 'home', 'fragrance'] },
  { slug: 'teacher', name: 'Teacher', want: 'teacher|thank', tags: ['cat-thank-you-gifts'], soft: 'bookmark|desk|calendar|plant|\\btea\\b|coffee|cookie|choco|truffle|dry fruit|mithas|candle|custom message|tumbler|sipper|little luxuries', avoid: any(ROMANTIC, FAMILY, 'gamer|\\bgym\\b|saree|bridesmaid|girl|\\bboy\\b|lipstick|claw clip'), items: ['chocolates', 'flowers', 'home', 'snacks'] },
];

const ALL = [...OCCASIONS.map((o) => ({ ...o, kind: 'occasion' })), ...RECIPIENTS.map((r) => ({ ...r, kind: 'recipient' }))];

export const findGift = (slug) => ALL.find((g) => g.slug === slug);

// Occasions and recipients with a landing page link there; the rest use the shop filter.
export const giftLink = (slug) => giftPagePath(slug) || `/shop?gift=${slug}`;

export const giftTitle = (gift) => (gift.kind === 'recipient' ? `Gifts for ${gift.name}` : `${gift.name} Gifts`);

const productText = (p) => `${p.title || ''} ${p.productType || ''} ${(p.tags || []).join(' ')} ${p.description || ''}`.toLowerCase();
const keyOf = (p) => p.id ?? p.handle ?? p.title;

/**
 * Ranks products for a recipient. Score: want in the title 100, each matching
 * shop tag 10, soft in the title 5. Avoided titles drop out unless want
 * matches. Fewer than 8 results are topped up with safe personalised gifts.
 */
function rankForRecipient(products, r) {
  const want = new RegExp(r.want, 'i');
  const soft = r.soft ? new RegExp(r.soft, 'i') : null;
  const avoid = r.avoid ? new RegExp(r.avoid, 'i') : null;
  const scored = [];
  for (const p of products) {
    const title = p.title || '';
    const tags = p.tags || [];
    const strong = want.test(title);
    if (!strong && avoid?.test(title)) continue;
    const score = (strong ? 100 : 0) + 10 * (r.tags || []).filter((t) => tags.includes(t)).length + (soft?.test(title) ? 5 : 0);
    if (score > 0) scored.push({ p, score });
  }
  scored.sort((a, b) => b.score - a.score);
  const list = scored.map((s) => s.p);
  if (list.length >= 8) return list;
  const seen = new Set(list.map(keyOf));
  const extra = products.filter((p) => !seen.has(keyOf(p))
    && /cat-personalised-gifts|cat-thank-you-gifts|cat-surprise-gifts/.test((p.tags || []).join(' '))
    && !avoid?.test(p.title || ''));
  return [...list, ...extra];
}

/**
 * Products for an occasion/recipient. Recipients use the ranking above;
 * occasions use keyword matches first, topped up with fallback matches when
 * there are fewer than 8, so the page never looks bare.
 */
export function productsForGift(products, gift) {
  if (gift.kind === 'recipient' || gift.want) return rankForRecipient(products, gift);
  const exact = products.filter((p) => new RegExp(gift.words, 'i').test(productText(p)));
  if (exact.length >= 8 || !gift.fallback) return exact;
  const seen = new Set(exact.map(keyOf));
  const extra = products.filter((p) => !seen.has(keyOf(p)) && new RegExp(gift.fallback, 'i').test(productText(p)));
  return [...exact, ...extra];
}

/**
 * Build Your Hamper gifts for a recipient: only the gift types that suit
 * them, best type first, and nothing whose title is clearly for someone else.
 */
export function hamperItemsFor(items, recipient) {
  if (!recipient) return items;
  const order = recipient.items || [];
  const avoid = recipient.avoid ? new RegExp(recipient.avoid, 'i') : null;
  const want = new RegExp(recipient.want, 'i');
  const rank = (p) => {
    const i = order.findIndex((g) => (p.tags || []).includes(`item-${g}`));
    return i < 0 ? Infinity : i;
  };
  return items
    .filter((p) => rank(p) !== Infinity && (want.test(p.title || '') || !avoid?.test(p.title || '')))
    .sort((a, b) => rank(a) - rank(b) || a.price - b.price);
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
