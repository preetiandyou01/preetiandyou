/*
 * Which occasions, recipients and shop categories have their own landing page,
 * and the path of each. Kept free of imports so giftFinder.js, the React pages
 * and the build-time prerender script can all use it.
 */

export const RECIPIENT_PAGES = ['her', 'him', 'wife', 'husband', 'girlfriend', 'boyfriend', 'couple', 'mother', 'father', 'parents', 'sister', 'brother', 'friends', 'colleagues'];

export const OCCASION_PAGES = ['valentines-day', 'birthday', 'anniversary', 'mothers-day', 'fathers-day', 'rakhi', 'friendship-day', 'karwa-chauth', 'diwali', 'christmas', 'new-year', 'wedding'];

// Shop category slug (as used in /shop?category=) -> collection page slug.
export const CATEGORY_PAGES = {
  'photo-frames': 'photo-frames',
  'gift-hampers': 'gift-hampers',
  'personalised-gifts': 'personalised-gifts',
  'jewellery-accessories': 'jewellery',
  'crochet-gifts': 'crochet-gifts',
  'portrait-sketches': 'portrait-sketches',
  'under-299-gifts': null, // handled by the budget page below
};

export const BUDGET_PAGES = [299, 499, 999, 1999];

/** Landing page path for an occasion or recipient slug, or null if it has none. */
export function giftPagePath(slug) {
  if (RECIPIENT_PAGES.includes(slug)) return `/gifts/for-${slug}`;
  if (OCCASION_PAGES.includes(slug)) return `/gifts/${slug}`;
  return null;
}

/** Landing page path for a shop category slug, or null if it has none. */
export function categoryPagePath(slug) {
  if (slug === 'under-299-gifts') return '/gifts/under-299';
  const page = CATEGORY_PAGES[slug];
  return page ? `/collections/${page}` : null;
}
