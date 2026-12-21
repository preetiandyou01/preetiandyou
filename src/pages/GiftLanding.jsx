import { useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowRight, CalendarDays, ChevronDown, Gift, MessageCircle, Truck, Sparkles, BookOpen } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductGrid } from '../components/ProductCard';
import { Breadcrumbs } from '../components/Common';
import { Seo, SITE, breadcrumbSchema, faqSchema, itemListSchema } from '../lib/seo';
import { localServiceSchema } from '../lib/structuredData';
import { placeSchema, localDeliveryLine } from '../data/localPages';
import { PAGE_BY_PATH, PAGE_GROUPS, productsForLanding, occasionDateLine, pageFaqs } from '../data/landingPages';
import { GUIDES, GUIDE_BY_SLUG, GUIDE_AUTHOR } from '../data/guides';
import { findGift } from '../data/giftFinder';
import { NotFound } from './Info';
import RecentWork from '../components/RecentWork';

// Collection pages that show real photos and clips of that kind of order.
const WORK_SET = { '/collections/jewellery': 'jewellery', '/collections/gift-hampers': 'hampers', '/collections/photo-frames': 'frames' };

const rupees = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const labelFor = (path) => PAGE_BY_PATH[path]?.name || GUIDE_BY_SLUG[path.replace('/guides/', '')]?.title || (path === '/build-your-hamper' ? 'Build your own hamper' : path);

export function Faqs({ faqs }) {
  const [open, setOpen] = useState(0);
  return (
    <section className="lp-section" aria-labelledby="lp-faq">
      <h2 id="lp-faq">Frequently asked questions</h2>
      <div className="lp-faqs">
        {faqs.map(([q, a], i) => (
          <div className={`lp-faq ${open === i ? 'open' : ''}`} key={q}>
            <h3>
              <button type="button" aria-expanded={open === i} onClick={() => setOpen(open === i ? -1 : i)}>
                {q} <ChevronDown size={16} aria-hidden="true" />
              </button>
            </h3>
            {/* Answers stay in the HTML when closed so crawlers can read them. */}
            <p hidden={open !== i}>{a}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function RelatedLinks({ paths, title = 'Related gift ideas' }) {
  const links = paths.filter((p) => PAGE_BY_PATH[p] || p.startsWith('/guides/') || p === '/build-your-hamper');
  if (!links.length) return null;
  return (
    <section className="lp-section">
      <h2>{title}</h2>
      <div className="lp-chips">
        {links.map((p) => <Link key={p} to={p}>{labelFor(p)} <ArrowRight size={13} /></Link>)}
      </div>
    </section>
  );
}

const TrustRow = () => (
  <ul className="lp-promise">
    <li><Truck size={16} aria-hidden="true" /> Free delivery on orders of ₹500+</li>
    <li><Sparkles size={16} aria-hidden="true" /> 2 design options before printing</li>
    <li><MessageCircle size={16} aria-hidden="true" /> Help on WhatsApp {SITE.phone}</li>
  </ul>
);

/** /gifts/<slug> and /collections/<slug> */
export function GiftLandingPage() {
  const { pathname } = useLocation();
  const page = PAGE_BY_PATH[pathname.replace(/\/$/, '')];
  const { products, loading } = useStore();
  const [visible, setVisible] = useState(24);
  const list = useMemo(() => (page ? productsForLanding(products, page) : []), [products, page]);
  if (!page) return <NotFound />;

  const live = list.filter((p) => p.available !== false && Number(p.price) > 0);
  const from = live.length ? Math.min(...live.map((p) => Number(p.price))) : 0;
  const dateLine = occasionDateLine(page);
  const faqs = pageFaqs(page);
  const parent = page.parent || (page.kind === 'collection' ? { name: 'Gift types', path: '/gifts' } : { name: 'Gift ideas', path: '/gifts' });
  // Delhi NCR pages: Gift ideas › Gifts in Delhi NCR › (Gifts in Delhi ›) page.
  const trail = [
    ...(parent.path !== '/gifts' ? [{ name: 'Gift ideas', path: '/gifts' }] : []),
    ...(PAGE_BY_PATH[parent.path]?.parent && PAGE_BY_PATH[parent.path].parent.path !== '/gifts' ? [PAGE_BY_PATH[parent.path].parent] : []),
    parent,
  ];
  const place = placeSchema(page);
  const guides = GUIDES.filter((g) => g.productsFrom === page.path || g.related.includes(page.path) || page.related.includes(`/guides/${g.slug}`));

  return (
    <div className="container lp-page">
      <Seo
        title={page.title}
        description={page.description}
        path={page.path}
        image={live[0]?.images?.[0]}
        schema={[
          breadcrumbSchema([{ name: 'Home', path: '/' }, ...trail, { name: page.name, path: page.path }]),
          localServiceSchema(page, place),
          list.length ? itemListSchema(list, page.h1) : null,
          faqSchema(faqs),
        ]}
      />
      <Breadcrumbs items={[...trail.map((c) => ({ label: c.name, to: c.path })), { label: page.name }]} />

      <header className="lp-hero">
        <h1>{page.h1}</h1>
        {/* Direct answer first: what search engines and AI assistants quote. */}
        <p className="lp-answer">{page.intro}</p>
        {place && <p className="lp-date"><Truck size={16} aria-hidden="true" /> {localDeliveryLine(page.place.name)}</p>}
        {dateLine && <p className="lp-date"><CalendarDays size={16} aria-hidden="true" /> {dateLine} Order 7–10 days ahead for personalised gifts.</p>}
        <p className="lp-meta">
          {list.length > 0 && <>{list.length} gifts{from ? <> · from <b>{rupees(from)}</b></> : null} · </>}prices include taxes
        </p>
        <TrustRow />
        {page.hamperFor && (
          <Link className="btn btn-glass" to={`/build-your-hamper?for=${page.hamperFor}`}>
            <Gift size={15} /> Build a hamper for {findGift(page.hamperFor)?.name || 'them'}
          </Link>
        )}
      </header>

      {page.picks?.length > 0 && (
        <section className="lp-section" aria-labelledby="lp-picks">
          <h2 id="lp-picks">Popular picks</h2>
          <ol className="lp-picks">
            {page.picks.map(([name, why]) => <li key={name}><b>{name}</b> {why}</li>)}
          </ol>
        </section>
      )}

      <section className="lp-section" aria-labelledby="lp-products">
        <h2 id="lp-products">Shop {page.name.toLowerCase()}</h2>
        {loading && !list.length ? <div className="spinner" /> : (
          <>
            <ProductGrid products={list.slice(0, visible)} emptyText="New gifts are coming soon. Message us on WhatsApp for a custom gift." />
            {visible < list.length && (
              <div className="text-center" style={{ marginTop: 24 }}>
                <button type="button" className="btn btn-outline" onClick={() => setVisible((v) => v + 24)}>Load more</button>
              </div>
            )}
          </>
        )}
      </section>

      {WORK_SET[page.path] && <section className="lp-section"><RecentWork compact set={WORK_SET[page.path]} /></section>}

      <Faqs faqs={faqs} />

      {guides.length > 0 && (
        <section className="lp-section">
          <h2>Gift guides</h2>
          <div className="lp-guide-cards">
            {guides.slice(0, 3).map((g) => (
              <Link key={g.slug} to={`/guides/${g.slug}`} className="lp-guide-card">
                <BookOpen size={18} aria-hidden="true" />
                <b>{g.title}</b>
                <span>{g.description}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <RelatedLinks paths={page.related.filter((p) => !p.startsWith('/guides/'))} />
    </div>
  );
}

/** /gifts: hub of every gift page, grouped. */
export function GiftsHub() {
  return (
    <div className="container lp-page">
      <Seo
        title="Gift Ideas by Person, Occasion & Budget"
        description="Find the right gift fast: gift ideas for her, him, parents and friends, for every occasion and budget. Free delivery across India on orders of ₹500+."
        path="/gifts"
        schema={[breadcrumbSchema([{ name: 'Home', path: '/' }, { name: 'Gift ideas', path: '/gifts' }])]}
      />
      <Breadcrumbs items={[{ label: 'Gift ideas' }]} />
      <header className="lp-hero">
        <h1>Gift ideas</h1>
        <p className="lp-answer">Find the right gift by who it is for, the occasion or your budget. Every gift ships free across India, and personalised gifts come with 2 design options before printing.</p>
      </header>
      {PAGE_GROUPS.map((group) => (
        <section className="lp-section" key={group.kind}>
          <h2>{group.label}</h2>
          <div className="lp-chips">
            {group.pages.map((p) => <Link key={p.path} to={p.path}>{p.name} <ArrowRight size={13} /></Link>)}
          </div>
        </section>
      ))}
      <section className="lp-section">
        <h2>Gift guides</h2>
        <div className="lp-chips">
          {GUIDES.map((g) => <Link key={g.slug} to={`/guides/${g.slug}`}>{g.title} <ArrowRight size={13} /></Link>)}
        </div>
      </section>
    </div>
  );
}

/** /guides and /blog */
export function GuidesIndex() {
  return (
    <div className="container lp-page">
      <Seo
        title="Gift Guides & Ideas"
        description="Gift guides from Preeti & You: Valentine’s Week, birthday and anniversary ideas, how to choose a photo frame and how to build a gift hamper."
        path="/guides"
        schema={[breadcrumbSchema([{ name: 'Home', path: '/' }, { name: 'Gift guides', path: '/guides' }])]}
      />
      <Breadcrumbs items={[{ label: 'Gift guides' }]} />
      <header className="lp-hero">
        <h1>Gift guides</h1>
        <p className="lp-answer">Simple, honest advice on choosing gifts: what to give, when to order and how personalisation works.</p>
      </header>
      <div className="lp-guide-cards">
        {GUIDES.map((g) => (
          <Link key={g.slug} to={`/guides/${g.slug}`} className="lp-guide-card">
            <BookOpen size={18} aria-hidden="true" />
            <b>{g.title}</b>
            <span>{g.description}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

/** /guides/<slug> */
export function GuidePage() {
  const { slug } = useParams();
  const guide = GUIDE_BY_SLUG[slug];
  const { products } = useStore();
  const source = guide && PAGE_BY_PATH[guide.productsFrom];
  const picks = useMemo(() => (source ? productsForLanding(products, source).filter((p) => p.available !== false).slice(0, 8) : []), [products, source]);
  if (!guide) return <NotFound />;

  const path = `/guides/${guide.slug}`;
  const article = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: guide.title,
    description: guide.description,
    datePublished: guide.published,
    dateModified: guide.updated,
    author: { '@type': 'Organization', name: GUIDE_AUTHOR, url: SITE.url },
    publisher: { '@type': 'Organization', name: SITE.name, logo: { '@type': 'ImageObject', url: `${SITE.url}${SITE.logo}` } },
    mainEntityOfPage: `${SITE.url}${path}`,
  };
  const updated = new Date(guide.updated).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <div className="container lp-page lp-article">
      <Seo
        title={guide.title}
        description={guide.description}
        path={path}
        type="article"
        schema={[
          article,
          breadcrumbSchema([{ name: 'Home', path: '/' }, { name: 'Gift guides', path: '/guides' }, { name: guide.title, path }]),
          faqSchema(guide.faqs),
        ]}
      />
      <Breadcrumbs items={[{ label: 'Gift guides', to: '/guides' }, { label: guide.title }]} />
      <article>
        <header className="lp-hero">
          <h1>{guide.title}</h1>
          <p className="lp-byline">By {GUIDE_AUTHOR} · Updated <time dateTime={guide.updated}>{updated}</time></p>
          <div className="lp-answer-box">
            <b>Quick answer</b>
            <p>{guide.answer}</p>
          </div>
        </header>
        {guide.sections.map((s) => (
          <section className="lp-section" key={s.h2}>
            <h2>{s.h2}</h2>
            {s.paras?.map((t) => <p key={t}>{t}</p>)}
            {s.list && (
              <dl className="lp-list">
                {s.list.map(([term, text]) => (
                  <div key={term}><dt>{term}</dt><dd>{text}</dd></div>
                ))}
              </dl>
            )}
          </section>
        ))}
      </article>

      {picks.length > 0 && (
        <section className="lp-section">
          <h2>Shop the ideas</h2>
          <ProductGrid products={picks} />
          <p style={{ marginTop: 16 }}><Link className="btn btn-primary" to={guide.productsFrom}>See all {source.name.toLowerCase()} <ArrowRight size={15} /></Link></p>
        </section>
      )}

      <Faqs faqs={guide.faqs} />
      <RelatedLinks paths={guide.related} title="Shop by person and occasion" />
    </div>
  );
}

