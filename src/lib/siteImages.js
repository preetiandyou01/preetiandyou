import defaults from '../data/site-images.json';

export const SITE_IMAGE_DEFAULTS = defaults;

// Routes whose page banner can be changed from the admin dashboard.
// Several routes may share one slot (for example both returns URLs).
export const PAGE_BANNERS = {
  '/about': 'page.about',
  '/contact': 'page.contact',
  '/faq': 'page.faq',
  '/track-order': 'page.track-order',
  '/return-order': 'page.returns',
  '/returns': 'page.returns',
  '/cancel-order': 'page.cancel-order',
  '/terms': 'page.terms',
  '/privacy': 'page.privacy',
  '/careers': 'page.hiring',
  '/dropshipping': 'page.dropshipping',
  '/blog': 'page.blog',
  '/categories': 'page.categories',
};

const pageSlot = (key, label) => ({
  key,
  label,
  hint: 'Wide banner shown at the top of this page. Leave empty to hide it. Keep important content centred — the edges are trimmed on phones.',
  recommended: '1920 × 320 px',
  aspect: '6 / 1',
  emptyLabel: 'No banner yet',
});

const heroSlot = (key, label, hint) => ({
  key,
  label,
  hint,
  recommended: '2100 × 750 px',
  aspect: '2100 / 750',
  emptyLabel: 'Hero hidden',
});

export const IMAGE_GROUPS = [
  {
    id: 'brand',
    title: 'Brand & logo',
    description: 'Logo and browser tab icon used across the storefront.',
    slots: [
      {
        key: 'brand.logo',
        label: 'Header logo image',
        hint: 'Transparent PNG or SVG works best. Leave empty to keep the text logo “Preetiandyou”.',
        recommended: '600 × 160 px',
        aspect: '600 / 160',
        fit: 'contain',
        emptyLabel: 'Text logo is used',
      },
      {
        key: 'brand.favicon',
        label: 'Browser tab icon (favicon)',
        hint: 'Square image shown in the browser tab. Leave empty to use the default favicon.',
        recommended: '512 × 512 px',
        aspect: '1 / 1',
        fit: 'contain',
        emptyLabel: 'Default favicon',
      },
    ],
  },
  {
    id: 'home',
    title: 'Homepage hero banners',
    description:
      'Up to three hero banners rotate automatically at the top of the home page. Add one, two or all three — empty slides are hidden.',
    slots: [
      heroSlot(
        'home.hero',
        'Hero banner 1 (opens first)',
        'Wide lifestyle image. Leave empty to hide the hero. Keep key content centred — the edges are trimmed on phones.'
      ),
      heroSlot(
        'home.hero2',
        'Hero banner 2',
        'Optional second slide. Leave empty to show only the slides that have an image.'
      ),
      heroSlot(
        'home.hero3',
        'Hero banner 3',
        'Optional third slide. Slides change every few seconds and can be swiped with the arrows or dots.'
      ),
    ],
  },
  {
    id: 'pages',
    title: 'Static page banners',
    description: 'Optional banner for each information page. These are hidden until you add an image.',
    slots: [
      pageSlot('page.about', 'About / Our Story'),
      pageSlot('page.contact', 'Contact'),
      pageSlot('page.faq', 'FAQ'),
      pageSlot('page.track-order', 'Track order'),
      pageSlot('page.returns', 'Returns & exchange'),
      pageSlot('page.cancel-order', 'Cancel order'),
      pageSlot('page.terms', 'Terms & conditions'),
      pageSlot('page.privacy', 'Privacy policy'),
      pageSlot('page.hiring', 'Careers / Hiring'),
      pageSlot('page.dropshipping', 'Bulk & dropshipping'),
      pageSlot('page.blog', 'Journal / Blog'),
      pageSlot('page.categories', 'Browse categories'),
    ],
  },
  {
    id: 'store',
    title: 'Store images',
    description: 'Fallback used when a product has no photo of its own.',
    slots: [
      {
        key: 'store.placeholder',
        label: 'Product placeholder image',
        hint: 'Shown on product cards, product pages and orders when no product image is available.',
        recommended: '800 × 1000 px',
        aspect: '4 / 5',
        fit: 'contain',
        emptyLabel: 'Default placeholder',
      },
    ],
  },
];

export const ALL_SLOTS = IMAGE_GROUPS.flatMap((group) => group.slots);
