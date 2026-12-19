/*
 * Search, answer-engine and AI-search helpers.
 * React 19 hoists <title>, <meta> and <link> rendered anywhere into <head>,
 * so each page renders <Seo /> with its own title, description and schema.
 */
import { useLocation } from 'react-router-dom';

export const SITE = {
  name: 'Preeti & You',
  // Fixed on purpose: canonicals, Open Graph and schema must always name the
  // real domain, never a preview or *.vercel.app address from VITE_SITE_URL.
  url: 'https://www.preetiandyou.com',
  tagline: 'Where Every Gift Tells a Story',
  description:
    'Preeti & You is an Indian online gift store for personalised photo frames, custom polaroids, gift hampers and trendy jewellery. Free delivery on every order across India.',
  logo: '/images/brand/logo-512.png',
  ogImage: '/images/brand/og-image.png',
  phone: '+91 73037 57736',
  whatsapp: 'https://wa.me/917303757736?text=GIFT',
  email: 'preetiandyou01@gmail.com',
  instagram: 'https://www.instagram.com/preetiandyou',
  area: 'Delhi NCR, India',
};

export const absoluteUrl = (path = '/') => (/^https?:/.test(path) ? path : `${SITE.url}${path.startsWith('/') ? '' : '/'}${path}`);

export function JsonLd({ data }) {
  if (!data) return null;
  return (
    <script
      type="application/ld+json"
      // JSON-LD must be raw JSON; "<" is escaped so product text cannot close the tag.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  );
}

export function Seo({ title, description = SITE.description, image = SITE.ogImage, type = 'website', noindex = false, path, schema }) {
  const location = useLocation();
  const fullTitle = title ? `${title} | ${SITE.name}` : `${SITE.name} — Personalised Gifts, Photo Frames, Hampers & Jewellery`;
  const canonical = absoluteUrl(path || location.pathname);
  const img = absoluteUrl(image);
  const text = String(description || '').replace(/\s+/g, ' ').trim().slice(0, 160);
  const schemas = (Array.isArray(schema) ? schema : [schema]).filter(Boolean);
  return (
    <>
      <title>{fullTitle}</title>
      <meta name="description" content={text} />
      <link rel="canonical" href={canonical} />
      {noindex && <meta name="robots" content="noindex, follow" />}
      <meta property="og:type" content={type} />
      <meta property="og:site_name" content={SITE.name} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={text} />
      <meta property="og:url" content={canonical} />
      <meta property="og:image" content={img} />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={text} />
      <meta name="twitter:image" content={img} />
      {schemas.map((data, index) => <JsonLd key={index} data={data} />)}
    </>
  );
}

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

export function productSchema(product, { price, available, sku } = {}) {
  const url = absoluteUrl(`/products/${product.handle}`);
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    description: String(product.description || product.title).slice(0, 5000),
    image: (product.images || []).map((src) => absoluteUrl(src)),
    sku: sku || product.variants?.[0]?.sku || product.handle,
    brand: { '@type': 'Brand', name: SITE.name },
    category: product.productType || undefined,
    url,
    offers: {
      '@type': 'Offer',
      url,
      priceCurrency: product.currency || 'INR',
      price: Number(price ?? product.price).toFixed(2),
      availability: (available ?? product.available) === false ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock',
      itemCondition: 'https://schema.org/NewCondition',
      seller: { '@type': 'Organization', name: SITE.name },
      shippingDetails: {
        '@type': 'OfferShippingDetails',
        shippingRate: { '@type': 'MonetaryAmount', value: '0', currency: 'INR' },
        shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'IN' },
        deliveryTime: {
          '@type': 'ShippingDeliveryTime',
          handlingTime: { '@type': 'QuantitativeValue', minValue: 1, maxValue: 2, unitCode: 'DAY' },
          transitTime: { '@type': 'QuantitativeValue', minValue: 3, maxValue: 6, unitCode: 'DAY' },
        },
      },
      hasMerchantReturnPolicy: {
        '@type': 'MerchantReturnPolicy',
        applicableCountry: 'IN',
        returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
        merchantReturnDays: 14,
        returnMethod: 'https://schema.org/ReturnByMail',
      },
    },
  };
}

export const itemListSchema = (products, name) => ({
  '@context': 'https://schema.org',
  '@type': 'ItemList',
  name,
  itemListElement: products.slice(0, 30).map((product, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    url: absoluteUrl(`/products/${product.handle}`),
    name: product.title,
  })),
});

/* Questions shoppers and AI assistants ask most often. Shown on the home and FAQ pages. */
export const STORE_FAQS = [
  ['What does Preeti & You sell?', 'Preeti & You sells personalised gifts online in India: custom collage and wall photo frames, custom polaroid prints, gift hampers (teddy, Raksha Bandhan), and trendy jewellery such as pendant necklaces, charm bracelets and earring sets.'],
  ['How much do gifts cost at Preeti & You?', 'Gifts are pocket-friendly. The current price is shown on each product page and includes all taxes, and delivery is always free.'],
  ['Is delivery free?', 'Yes. Delivery is free on every order across India, with no minimum order value.'],
  ['How long does delivery take?', 'Orders are usually delivered within 4–7 business days anywhere in India. Personalised gifts may take 1–2 extra days to prepare.'],
  ['Can I personalise a gift with my own photos or names?', 'Yes. After ordering, send your photos, names or message on WhatsApp at +91 73037 57736 (DM ‘GIFT’). Personalised gifts come with 2 design options to choose from.'],
  ['Which gift is best for a birthday or anniversary?', 'For birthdays, a custom collage photo frame, a gold heart pendant or a teddy gift hamper are popular. For anniversaries, the wall-mount photo frame set and custom polaroids work well. All come with free delivery.'],
  ['Can I return or exchange a gift?', 'Items that are not personalised can be returned or exchanged within 14 days if unused and in original packaging. Personalised items are replaced if they arrive damaged.'],
  ['How do I pay?', 'Checkout is secured by Shopify. You enter your delivery address first and then pay online.'],
];
