// The 5 universal "New Joinee Welcome Gift" sets shown on /corporate/new-joinee-kits
// after a company sends the quote form. The same 5 sets suit every company: each
// is personalised with the company's name/logo and the joinee's name.
// They are real Shopify products (handles below); prices here are only a
// fallback for when the store has not loaded.

export const KIT_TAG = 'new-joinee-kit';

export const JOINEE_KITS = [
  {
    handle: 'new-joinee-welcome-desk-starter-kit',
    title: 'New Joinee Welcome Desk Starter Kit',
    short: 'Welcome Desk Starter Kit',
    price: 799,
    tier: 'Essential',
    items: ['Name-printed mug', 'Notebook', 'Pen', 'Keychain', 'Personalised welcome card'],
    personalise: ['Company name or logo on the box and card', 'Joinee name on the mug'],
    accent: '#FF2E74',
  },
  {
    handle: 'new-joinee-tumbler-treats-box',
    title: 'New Joinee Personalised Tumbler & Treats Box',
    short: 'Tumbler & Treats Box',
    price: 1199,
    tier: 'Popular',
    items: ['Engraved steel tumbler', 'Chocolates', 'Personalised welcome card'],
    personalise: ['Joinee name engraved on the tumbler', 'Company name or logo on the box and card'],
    accent: '#96523E',
  },
  {
    handle: 'new-joinee-4-in-1-executive-office-set',
    title: 'New Joinee 4-in-1 Executive Office Gift Set',
    short: '4-in-1 Executive Office Set',
    price: 1499,
    tier: 'Office',
    items: ['Diary', 'Pen', 'Card holder', 'Keychain', 'Gift box'],
    personalise: ['Joinee name on the diary, card holder and keychain', 'Company logo on the box'],
    accent: '#52091E',
  },
  {
    handle: 'new-joinee-eco-desk-kit',
    title: 'New Joinee Eco Desk Gift Kit',
    short: 'Eco Desk Kit',
    price: 1999,
    tier: 'Sustainable',
    items: ['Glass bottle with sleeve', 'Handmade crochet desk plant', 'Wooden pen stand', 'Notebook', 'Personalised welcome card'],
    personalise: ['Company name or logo on the box and card', 'Joinee name on the notebook'],
    accent: '#3F7D4E',
  },
  {
    handle: 'new-joinee-premium-welcome-hamper',
    title: 'New Joinee Premium Welcome Hamper',
    short: 'Premium Welcome Hamper',
    price: 2999,
    tier: 'Premium',
    items: ['Engraved tumbler', 'Diary', 'Pen', 'Snacks', 'Handmade crochet flower', 'Tote bag', 'Personalised welcome card'],
    personalise: ['Joinee name on the tumbler and diary', 'Company name or logo on the box, card and tote'],
    accent: '#C1194D',
  },
];

export const KIT_BY_HANDLE = Object.fromEntries(JOINEE_KITS.map((k) => [k.handle, k]));

/** Shopify product description for a kit (also used when the kits are created). */
export function kitDescriptionHtml(kit) {
  return [
    `<p>A ready-to-gift welcome set for your new joinees, personalised for your company. ${kit.items.length} thoughtful pieces, packed in a premium gift box.</p>`,
    `<h3>What's inside</h3><ul>${kit.items.map((i) => `<li>${i}</li>`).join('')}</ul>`,
    `<h3>Personalisation</h3><ul>${kit.personalise.map((i) => `<li>${i}</li>`).join('')}</ul>`,
    '<p>Price is per kit. After you order, share your logo and the joinee names on WhatsApp (+91 73037 57736). We send 2 design options before making the kits.</p>',
    '<p>For bulk orders with your own items or budget, get a quote at <a href="/corporate/new-joinee-kits">New Joinee Kits</a>.</p>',
  ].join('');
}
