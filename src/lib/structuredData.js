/*
 * Store facts and schema.org builders shared by the React app (src/lib/seo.jsx)
 * and the build-time prerender (scripts/prerender-seo.mjs), so search engines
 * and AI assistants see the same structured data with or without JavaScript.
 * Plain JS with no imports: Node and Vite both load it.
 */

export const SITE = {
  name: 'Preeti & You',
  // Fixed on purpose: canonicals, Open Graph and schema must always name the
  // real domain, never a preview or *.vercel.app address from VITE_SITE_URL.
  url: 'https://www.preetiandyou.com',
  tagline: 'Where Every Gift Tells a Story',
  description:
    'Preeti & You is an Indian online gift store for personalised photo frames, custom polaroids, gift hampers and trendy jewellery. Free delivery across India on orders of ₹500+.',
  logo: '/images/brand/logo-512.png',
  ogImage: '/images/brand/og-image.png',
  phone: '+91 73037 57736',
  phoneE164: '+917303757736',
  whatsapp: 'https://wa.me/917303757736?text=GIFT',
  email: 'preetiandyou01@gmail.com',
  instagram: 'https://www.instagram.com/preetiandyou',
  area: 'Delhi NCR, India',
  hours: 'Monday – Saturday, 10:00 AM – 7:00 PM IST',
  locale: 'en_IN',
  language: 'en-IN',
};

/* Stable ids that tie every page's schema to the one store entity in index.html. */
export const STORE_ID = `${SITE.url}/#store`;
export const WEBSITE_ID = `${SITE.url}/#website`;

export const absoluteUrl = (path = '/') => (/^https?:/.test(path) ? path : `${SITE.url}${path.startsWith('/') ? '' : '/'}${path}`);

/** Plain text, whitespace collapsed, cut at a word boundary. */
export function clipText(text, max = 160) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  return t.length > max ? `${t.slice(0, max - 1).replace(/\s+\S*$/, '')}…` : t;
}

/** Robots value for pages that may be indexed: allow large image previews and full snippets. */
export const INDEX_ROBOTS = 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
export const NOINDEX_ROBOTS = 'noindex, follow';

export const RETURN_POLICY = {
  '@type': 'MerchantReturnPolicy',
  applicableCountry: 'IN',
  returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
  merchantReturnDays: 14,
  returnMethod: 'https://schema.org/ReturnByMail',
  url: absoluteUrl('/returns'),
};

export const SHIPPING_DETAILS = {
  '@type': 'OfferShippingDetails',
  shippingRate: { '@type': 'MonetaryAmount', value: '0', currency: 'INR' },
  shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'IN' },
  deliveryTime: {
    '@type': 'ShippingDeliveryTime',
    handlingTime: { '@type': 'QuantitativeValue', minValue: 1, maxValue: 2, unitCode: 'DAY' },
    transitTime: { '@type': 'QuantitativeValue', minValue: 3, maxValue: 6, unitCode: 'DAY' },
  },
};

export const breadcrumbSchema = (items) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map((item, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name: item.name,
    item: absoluteUrl(item.path),
  })),
});

export const faqSchema = (faqs) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faqs.map(([question, answer]) => ({
    '@type': 'Question',
    name: question,
    acceptedAnswer: { '@type': 'Answer', text: answer },
  })),
});

export const itemListSchema = (products, name) => ({
  '@context': 'https://schema.org',
  '@type': 'ItemList',
  name,
  numberOfItems: Math.min(products.length, 30),
  itemListElement: products.slice(0, 30).map((product, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    url: absoluteUrl(`/products/${product.handle}`),
    name: product.title,
  })),
});

/**
 * WebPage node for a page, linked to the website and store. `speakable` points
 * voice and answer engines at the page's heading and short answer.
 */
export function webPageSchema({ path, title, description, type = 'WebPage', image, speakable = ['h1'] }) {
  const url = absoluteUrl(path);
  return {
    '@context': 'https://schema.org',
    '@type': type,
    '@id': `${url}#webpage`,
    url,
    name: title,
    description,
    inLanguage: SITE.language,
    isPartOf: { '@id': WEBSITE_ID },
    about: { '@id': STORE_ID },
    publisher: { '@id': STORE_ID },
    ...(image ? { primaryImageOfPage: { '@type': 'ImageObject', url: absoluteUrl(image) } } : {}),
    ...(speakable?.length ? { speakable: { '@type': 'SpeakableSpecification', cssSelector: speakable } } : {}),
  };
}

export function productSchema(product, { price, available, sku } = {}) {
  const url = absoluteUrl(`/products/${product.handle}`);
  const amount = Number(price ?? product.price);
  const inStock = (available ?? product.available) !== false;
  // Prices are reviewed at least yearly; Google asks for a date on offers.
  const validUntil = `${new Date().getFullYear() + 1}-12-31`;
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': `${url}#product`,
    name: product.title,
    description: String(product.description || product.title).slice(0, 5000),
    image: (product.images || []).map((src) => absoluteUrl(src)),
    sku: sku || product.sku || product.variants?.[0]?.sku || product.handle,
    mpn: sku || product.sku || product.handle,
    brand: { '@type': 'Brand', name: SITE.name },
    category: product.productType || undefined,
    url,
    offers: {
      '@type': 'Offer',
      url,
      priceCurrency: product.currency || 'INR',
      price: Number.isFinite(amount) ? amount.toFixed(2) : undefined,
      priceValidUntil: validUntil,
      availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
      seller: { '@id': STORE_ID },
      shippingDetails: SHIPPING_DETAILS,
      hasMerchantReturnPolicy: RETURN_POLICY,
    },
  };
}

/* Questions shoppers and AI assistants ask most often. Shown on the home and FAQ pages. */
export const STORE_FAQS = [
  ['What does Preeti & You sell?', 'Preeti & You sells personalised gifts online in India: custom collage and wall photo frames, custom polaroid prints, gift hampers (teddy, Raksha Bandhan), and trendy jewellery such as pendant necklaces, charm bracelets and earring sets.'],
  ['How much do gifts cost at Preeti & You?', 'Gifts are pocket-friendly. The current price is shown on each product page and includes all taxes, and delivery is always free.'],
  ['Is delivery free?', 'Delivery is free across India on orders of ₹500+ on orders of ₹500 or more; below ₹500 it is ₹100.'],
  ['How long does delivery take?', 'Orders are usually delivered within 4–7 business days anywhere in India. Personalised gifts may take 1–2 extra days to prepare.'],
  ['Can I personalise a gift with my own photos or names?', 'Yes. After ordering, send your photos, names or message on WhatsApp at +91 73037 57736 (DM ‘GIFT’). Personalised gifts come with 2 design options to choose from.'],
  ['Which gift is best for a birthday or anniversary?', 'For birthdays, a custom collage photo frame, a gold heart pendant or a teddy gift hamper are popular. For anniversaries, the wall-mount photo frame set and custom polaroids work well. Delivery is free on orders of ₹500+.'],
  ['Can I return or exchange a gift?', 'Items that are not personalised can be returned or exchanged within 14 days if unused and in original packaging. Personalised items are replaced if they arrive damaged.'],
  ['How do I pay?', 'Checkout is secured by Shopify. You enter your delivery address first and then pay online.'],
];

/** True for gifts made with the buyer's photos or names (frames, polaroids, custom prints). */
export const isPersonalised = (product) =>
  /personali[sz]|custom|photo|frame|polaroid|name\b|sketch|portrait/i.test(`${product.title} ${product.productType || ''} ${(product.tags || []).join(' ')}`);

/** Short answers about one product, built only from facts the store already states. */
export function productFaqs(product, priceText) {
  const name = product.title;
  const custom = isPersonalised(product);
  return [
    [`How much does ${name} cost?`, `${name} costs ${priceText} at Preeti & You, inclusive of all taxes. Delivery is free anywhere in India on orders of ₹500+ (₹100 below that).`],
    [`How long does delivery take for ${name}?`, custom
      ? 'Usually 4–7 business days anywhere in India, plus 1–2 days to prepare the personalised design.'
      : 'Usually 4–7 business days anywhere in India.'],
    ...(custom ? [[`How do I personalise ${name}?`, `After ordering, send your photos, names or message on WhatsApp at ${SITE.phone} (DM ‘GIFT’). You get 2 design options to choose from before it is printed.`]] : []),
    [`Can I return ${name}?`, custom
      ? 'Personalised gifts cannot be returned, but they are replaced if they arrive damaged (share an unboxing video within 48 hours).'
      : 'Yes. It can be returned or exchanged within 14 days of delivery if unused and in its original packaging.'],
  ];
}

/**
 * Local delivery for a Delhi NCR page: a Service by the store with the place it serves.
 * `place` is a schema.org Place node (see placeSchema in src/data/localPages.js).
 */
export function localServiceSchema(page, place) {
  if (!place) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    '@id': `${absoluteUrl(page.path)}#service`,
    name: page.h1,
    serviceType: 'Personalised gift delivery',
    description: page.description,
    url: absoluteUrl(page.path),
    provider: { '@id': STORE_ID },
    areaServed: place,
    offers: { '@type': 'Offer', priceCurrency: 'INR', price: '0', description: 'Free delivery on orders of ₹500+', url: absoluteUrl(page.path) },
  };
}

/* ------------------------------------------------------------------ blog */

export const BLOG_DESCRIPTION = 'Gift ideas, how-to guides and stories from Preeti & You: personalised frames, polaroids, jewellery, crochet and hampers, with tips on choosing the right gift.';

/** BlogPosting node for a post written in the admin. */
export function blogPostingSchema(post) {
  const url = absoluteUrl(`/blog/${post.handle}`);
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    '@id': `${url}#article`,
    headline: clipText(post.title, 110),
    description: clipText(post.seoDescription || post.excerpt || '', 300),
    url,
    mainEntityOfPage: url,
    ...(post.image?.url ? { image: [post.image.url] } : {}),
    datePublished: post.publishedAt,
    dateModified: post.updatedAt || post.publishedAt,
    author: { '@type': 'Organization', name: post.author || SITE.name, url: SITE.url },
    publisher: { '@type': 'Organization', name: SITE.name, logo: { '@type': 'ImageObject', url: absoluteUrl(SITE.logo) } },
    isPartOf: { '@type': 'Blog', '@id': `${SITE.url}/blog#blog`, name: `${SITE.name} Blog` },
    inLanguage: SITE.language,
    ...(post.tags?.length ? { keywords: post.tags.join(', ') } : {}),
    speakable: { '@type': 'SpeakableSpecification', cssSelector: ['h1', '.quick-answer'] },
  };
}

/** ItemList of blog posts for /blog. */
export const blogListSchema = (posts) => ({
  '@context': 'https://schema.org',
  '@type': 'ItemList',
  name: `${SITE.name} Blog`,
  numberOfItems: Math.min(posts.length, 30),
  itemListElement: posts.slice(0, 30).map((post, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    url: absoluteUrl(`/blog/${post.handle}`),
    name: post.title,
  })),
});

/* ------------------------------------------------------------------ corporate gifting */

/** Service node for the corporate new joinee kits page. */
export function corporateServiceSchema(page) {
  const url = absoluteUrl(page.path);
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    '@id': `${url}#service`,
    name: 'New joinee kits and employee welcome hampers',
    serviceType: 'Corporate gifting: employee onboarding kits',
    description: page.description,
    url,
    provider: { '@id': STORE_ID },
    areaServed: { '@type': 'Country', name: 'India' },
    audience: { '@type': 'BusinessAudience', name: 'Companies, HR and people teams' },
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: 'What a kit can include',
      itemListElement: page.items.map(([name, description]) => ({ '@type': 'Offer', itemOffered: { '@type': 'Product', name, description } })),
    },
    potentialAction: { '@type': 'CommunicateAction', name: 'Get a quote', target: `${url}#quote` },
  };
}
