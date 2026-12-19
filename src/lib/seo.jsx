/*
 * Search, answer-engine and AI-search helpers.
 * React 19 hoists <title>, <meta> and <link> rendered anywhere into <head>,
 * so each page renders <Seo /> with its own title, description and schema.
 * Store facts and schema builders live in structuredData.js, which the
 * build-time prerender script also uses.
 */
import { useLocation } from 'react-router-dom';
import { SITE, INDEX_ROBOTS, NOINDEX_ROBOTS, absoluteUrl, clipText, webPageSchema } from './structuredData';

export {
  SITE, absoluteUrl, breadcrumbSchema, faqSchema, itemListSchema, productSchema, productFaqs, webPageSchema, STORE_FAQS,
} from './structuredData';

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

/**
 * Head tags for one page. `pageType` is the schema.org WebPage type
 * (CollectionPage, AboutPage, ContactPage, FAQPage …); `product` adds
 * product price tags for shopping previews.
 */
export function Seo({ title, description = SITE.description, image = SITE.ogImage, type = 'website', noindex = false, path, schema, pageType, product }) {
  const location = useLocation();
  const fullTitle = title ? `${title} | ${SITE.name}` : `${SITE.name} — Personalised Gifts, Photo Frames, Hampers & Jewellery`;
  const pagePath = path || location.pathname;
  const canonical = absoluteUrl(pagePath);
  const img = absoluteUrl(image);
  const text = clipText(description, 160);
  const schemas = (Array.isArray(schema) ? schema : [schema]).filter(Boolean);
  const page = noindex ? null : webPageSchema({ path: pagePath, title: fullTitle, description: text, type: pageType, image });
  return (
    <>
      <title>{fullTitle}</title>
      <meta name="description" content={text} />
      <meta name="robots" content={noindex ? NOINDEX_ROBOTS : INDEX_ROBOTS} />
      {!noindex && <link rel="canonical" href={canonical} />}
      <meta property="og:type" content={type} />
      <meta property="og:site_name" content={SITE.name} />
      <meta property="og:locale" content={SITE.locale} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={text} />
      <meta property="og:url" content={canonical} />
      <meta property="og:image" content={img} />
      <meta property="og:image:alt" content={title || SITE.name} />
      {product && <meta property="product:price:amount" content={Number(product.price).toFixed(2)} />}
      {product && <meta property="product:price:currency" content={product.currency || 'INR'} />}
      {product && <meta property="product:availability" content={product.available === false ? 'out of stock' : 'in stock'} />}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={text} />
      <meta name="twitter:image" content={img} />
      {page && <JsonLd data={page} />}
      {schemas.map((data, index) => <JsonLd key={index} data={data} />)}
    </>
  );
}
