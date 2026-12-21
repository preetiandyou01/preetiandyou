import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Gift, Heart, Sparkles, Camera, ShieldCheck, Truck, MessageCircle, ArrowRight, ChevronDown, ChevronLeft, ChevronRight,
  Cake, Gem, PartyPopper, TreePine, Flower2, HandHeart, House, Users, Package, Palette, Smile,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useSiteContent } from '../context/SiteImagesContext';
import ProductCard from '../components/ProductCard';
import ProductRow from '../components/ProductRow';
import ReelsSection from '../components/ReelsSection';
import RecentWork from '../components/RecentWork';
import { StoreReviews } from '../components/Reviews';
import FestiveBanner, { FestiveSnow } from '../components/FestiveSeason';
import { Seo, SITE, STORE_FAQS, faqSchema, itemListSchema } from '../lib/seo';
import { occasionsByMonth, productsForGift, giftLink, shortDate, RECIPIENTS } from '../data/giftFinder';

/*
 * Copy on this page never names a fixed price. Prices come from Shopify, so
 * when they change nothing here needs editing ("starting at" is computed live).
 */

// Each tile borrows a real product photo from its category, so the row is never empty.
const categoryTiles = [
  { name: 'Build Your Hamper', link: '/build-your-hamper', match: ['hamper'], hot: true },
  { name: 'Jewellery', link: '/shop?category=jewellery-accessories', match: ['jewellery'] },
  { name: 'Photo Frames', link: '/shop?category=photo-frames', match: ['wall mount', 'plain photo frame', 'frame'] },
  { name: 'Polaroids', link: '/shop?category=personalised-gifts', match: ['polaroid'] },
  { name: 'Gift Hampers', link: '/shop?category=gift-hampers', match: ['teddy', 'hamper'] },
  { name: 'Crochet', link: '/shop?category=crochet-gifts', match: ['rose bouquet', 'crochet'] },
  { name: 'Sketches', link: '/shop?category=portrait-sketches', match: ['portrait sketch', 'sketch'] },
  { name: 'For Her', link: '/shop?category=gifts-for-her', match: ['bracelet', 'necklace'] },
  { name: 'For Him', link: '/shop?category=gifts-for-him', match: ['wallet', 'him', 'men'] },
  { name: 'Couples', link: '/shop?category=gifts-for-couples', match: ['song plaque', 'love'] },
  { name: 'Besties', link: '/shop?category=friendship-gifts', match: ['best friends', 'friend'] },
  { name: 'Keepsakes', link: '/shop?category=cards-keepsakes', match: ['card', 'keychain'] },
  { name: 'Under ₹299', link: '/shop?category=under-299-gifts', match: ['set', 'pendant'] },
];

// Line icon for each occasion tile; anything not listed gets a gift box.
const occasionIcons = {
  christmas: TreePine,
  'new-year': PartyPopper,
  'valentines-day': Heart,
  'womens-day': Flower2,
  holi: Palette,
  'mothers-day': Flower2,
  'fathers-day': HandHeart,
  'friendship-day': Users,
  rakhi: HandHeart,
  diwali: Sparkles,
  'karwa-chauth': Heart,
  birthday: Cake,
  anniversary: Heart,
  wedding: Gem,
  proposal: Gem,
  courtship: Gem,
  housewarming: House,
  'just-like-that': Smile,
};

// One row of photo circles that scrolls sideways, with a progress bar and desktop arrows.
function CircleRail({ tiles, label }) {
  const railRef = useRef(null);
  const [progress, setProgress] = useState({ start: 0, size: 1 });

  useEffect(() => {
    const el = railRef.current;
    if (!el) return undefined;
    const update = () => {
      const max = el.scrollWidth;
      setProgress(max > el.clientWidth ? { start: el.scrollLeft / max, size: el.clientWidth / max } : { start: 0, size: 1 });
    };
    update();
    el.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => { el.removeEventListener('scroll', update); window.removeEventListener('resize', update); };
  }, [tiles.length]);

  const nudge = (dir) => railRef.current?.scrollBy({ left: dir * railRef.current.clientWidth * 0.8, behavior: 'smooth' });
  const scrollable = progress.size < 0.999;

  return (
    <div className="cat-rail-block" role="group" aria-label={label}>
      <div className="cat-rail-shell">
        {scrollable && progress.start > 0.001 && (
          <button type="button" className="cat-rail-arrow cat-rail-prev" onClick={() => nudge(-1)} aria-label={`Previous: ${label}`}><ChevronLeft size={18} /></button>
        )}
        <div className="cat-rail" ref={railRef}>
          {tiles.map((tile) => (
            <Link className={`cat-circle ${tile.hot ? 'cat-circle-hot' : ''} ${tile.soon ? 'cat-circle-soon' : ''}`} to={tile.link} key={tile.key || tile.name}>
              <span className="cat-circle-img">
                {tile.image ? <img src={tile.image} alt="" loading="lazy" width="96" height="96" /> : <Gift size={28} />}
                {tile.badge && <em>{tile.badge}</em>}
              </span>
              <span className="cat-circle-name">{tile.name}</span>
            </Link>
          ))}
        </div>
        {scrollable && progress.start + progress.size < 0.999 && (
          <button type="button" className="cat-rail-arrow cat-rail-next" onClick={() => nudge(1)} aria-label={`More: ${label}`}><ChevronRight size={18} /></button>
        )}
      </div>
      {scrollable && (
        <div className="cat-rail-track" aria-hidden="true">
          <span style={{ left: `${progress.start * 100}%`, width: `${progress.size * 100}%` }} />
        </div>
      )}
    </div>
  );
}

const promises = [
  { icon: Truck, title: 'Free delivery', text: 'on orders of ₹500+' },
  { icon: Camera, title: 'Made with', text: 'your photos' },
  { icon: Package, title: 'Build-your-own', text: 'gift hampers' },
  { icon: Gift, title: 'Gifts for', text: 'every occasion' },
  { icon: ShieldCheck, title: 'Secure', text: 'Shopify checkout' },
];

const whyItems = [
  { icon: Heart, title: 'Packed with love', text: 'Every gift is checked by hand and packed with care.' },
  { icon: Sparkles, title: 'Truly personal', text: 'Your photos, names and notes. You approve 2 design options first.' },
  { icon: Gift, title: 'Ready to gift', text: 'Neatly wrapped, so it is ready to hand over the moment it arrives.' },
  { icon: MessageCircle, title: 'Real people on WhatsApp', text: `Questions before or after you order? Text us at ${SITE.phone}.` },
];

const rupees = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const textOf = (p) => `${p.productType || ''} ${p.title || ''} ${(p.tags || []).join(' ')} ${p.homepageSection || ''}`.toLowerCase();
const isAddOn = (p) => /add-on|gift wrapping/.test(textOf(p));

// Centred section heading: dark title with one coloured phrase, a short line under it,
// and an optional "view all" link.
function SectionHead({ title, description, action, actionLabel = 'View all' }) {
  return (
    <div className="fr-head">
      <h2 className="fr-title">{title}</h2>
      {description && <p className="fr-sub">{description}</p>}
      {action && <Link className="fr-viewall" to={action}>{actionLabel} <ArrowRight size={15} /></Link>}
    </div>
  );
}

const HERO_ART = '/images/homepage/hero-gifts';

// Pictures that slide behind the hero text (made with Cloudflare Workers AI).
const HERO_BG = '/images/homepage/hero-bg';
const HERO_SLIDES = [
  ['festive', 'Christmas gifts'],
  ['hamper', 'Gift hamper'],
  ['frames', 'Photo frames'],
  ['jewellery', 'Jewellery'],
];

function HeroSlides() {
  const [on, setOn] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const timer = setInterval(() => setOn((n) => (n + 1) % HERO_SLIDES.length), 5500);
    return () => clearInterval(timer);
  }, [on]); // a tap on a dot restarts the timer
  return (
    <>
      <div className="fr-hero-bg" aria-hidden="true">
        {HERO_SLIDES.map(([key], i) => (
          <img
            key={key}
            className={i === on ? 'is-on' : ''}
            src={`${HERO_BG}/${key}-1536.jpg`}
            srcSet={`${HERO_BG}/${key}-800.jpg 800w, ${HERO_BG}/${key}-1536.jpg 1536w`}
            sizes="100vw"
            alt=""
            decoding="async"
            fetchPriority={i === 0 ? 'high' : 'low'}
          />
        ))}
      </div>
      <div className="fr-hero-dots">
        {HERO_SLIDES.map(([key, label], i) => (
          <button key={key} type="button" className={i === on ? 'is-on' : ''} aria-label={`Show ${label.toLowerCase()} picture`} aria-pressed={i === on} onClick={() => setOn(i)} />
        ))}
      </div>
    </>
  );
}

// Under the hero buttons: real customer frames (the same photos as "Our recent work").
const PROOF_THUMBS = ['mumma', 'couple-today-tomorrows', 'friends-forever', 'sunflower-birthday'];
function HeroProof() {
  const jump = (e) => {
    const target = document.getElementById('rw-title');
    if (!target) return;
    e.preventDefault();
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  return (
    <a className="fr-proof" href="#rw-title" onClick={jump}>
      <span className="fr-proof-faces" aria-hidden="true">
        {PROOF_THUMBS.map((id) => <img key={id} src={`/images/recent-work/${id}.jpg`} alt="" width="34" height="34" loading="lazy" />)}
      </span>
      <span><b>Real frames, made for real customers.</b> See our recent work <ArrowRight size={13} /></span>
    </a>
  );
}

function Hero({ fromPrice }) {
  // Text set in Admin > Site content replaces the built-in hero copy, line by line.
  const hero = useSiteContent().hero || {};
  return (
    <section className="fr-hero">
      <div className="container fr-hero-inner">
        <div className="fr-hero-top">
        <HeroSlides />
        <span className="fr-eyebrow">{hero.eyebrow || 'Personalised gifts & hampers for every occasion'}</span>
        <h1>
          {hero.title || 'Little gifts, big feelings.'}{' '}<br />
          {hero.accent ? <span className="fr-accent">{hero.accent}</span> : <>For your <span className="fr-accent">special someone.</span></>}
        </h1>
        <p className="fr-hero-text">
          {hero.text || <>
            Photo frames, polaroids, jewellery, crochet and hampers, made with your photos and words.
            {fromPrice ? <> Starting at <b>{rupees(fromPrice)}</b>,</> : null} with free delivery across India on orders of ₹500+.
          </>}
        </p>
        <div className="fr-hero-cta">
          <Link className="btn btn-primary btn-lg" to="/shop">Shop gifts <ArrowRight size={16} /></Link>
          <Link className="btn btn-glass btn-lg" to="/build-your-hamper">Build your hamper <Sparkles size={16} /></Link>
        </div>
        <HeroProof />
        </div>

        {/* Illustration on a white background; multiply blends the white into the page wash. */}
        <div className="fr-hero-stage">
          <img
            className="fr-hero-art"
            src={`${HERO_ART}-1280.webp`}
            srcSet={[640, 960, 1280, 1536].map((w) => `${HERO_ART}-${w}.webp ${w}w`).join(', ')}
            sizes="(max-width: 760px) 100vw, min(1180px, 92vw)"
            width="1536"
            height="768"
            alt="An open gift hamper with a photo frame, crochet roses, polaroids and a heart pendant, with a teddy bear, gift boxes, tulips, a candle and a pink mug"
            fetchPriority="high"
          />
        </div>
      </div>

      <div className="container">
        <ul className="fr-promise">
          {promises.map(({ icon: Icon, title, text }) => (
            <li key={title}>
              <Icon size={26} strokeWidth={1.5} aria-hidden="true" />
              <span>{title}<br />{text}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export default function Home() {
  const { products, loading } = useStore();
  const shelves = useMemo(() => {
    const sellable = products.filter((p) => !isAddOn(p));
    const sorted = [...sellable].sort((a, b) => Number(b.available !== false) - Number(a.available !== false));
    const by = (...words) => sorted.filter((p) => words.some((w) => textOf(p).includes(w)));
    return {
      all: sorted,
      live: sorted.filter((p) => p.available !== false && p.images?.[0]),
      jewellery: by('jewellery', 'necklace', 'bracelet', 'pendant', 'earring'),
      frames: by('frame', 'polaroid'),
      hampers: by('hamper'),
      crochet: by('crochet'),
      sketches: by('sketch', 'portrait'),
    };
  }, [products]);

  const fromPrice = useMemo(() => {
    const prices = shelves.live.map((p) => Number(p.price)).filter((n) => n > 0);
    return prices.length ? Math.min(...prices) : 0;
  }, [shelves]);

  // First in-stock product matching a word; the first word wins, so list the preferred one first.
  const pick = (words, skip = new Set()) =>
    words.map((w) => shelves.live.find((p) => !skip.has(p.id) && textOf(p).includes(w))).find(Boolean)
    || shelves.live.find((p) => !skip.has(p.id));

  // Photo circles for categories and recipients; each circle gets a different product photo.
  const rails = useMemo(() => {
    const used = new Set();
    const take = (found) => {
      if (found) used.add(found.id);
      return found?.images?.[0];
    };
    const cats = categoryTiles.map((tile) => ({ ...tile, badge: tile.hot ? 'New' : null, image: take(pick(tile.match, used)) }));
    const people = RECIPIENTS.map((r) => {
      const matches = productsForGift(shelves.live, r);
      const found = matches.find((p) => !used.has(p.id)) || matches[0] || pick([], used);
      return { key: `for-${r.slug}`, name: r.name, link: giftLink(r.slug), image: take(found) };
    });
    return { cats, people };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- pick only reads shelves
  }, [shelves]);

  // Occasion tiles: this month's and next month's occasions lead.
  const occasionTiles = useMemo(() => occasionsByMonth().slice(0, 8), []);

  const curated = [
    { title: 'Gift Hampers', link: '/shop?category=gift-hampers', image: pick(['hamper', 'teddy'])?.images?.[0] },
    { title: 'Photo Frames', link: '/shop?category=photo-frames', image: pick(['wall mount', 'frame'])?.images?.[0] },
    { title: 'Jewellery', link: '/shop?category=jewellery-accessories', image: pick(['necklace', 'pendant', 'bracelet'])?.images?.[0] },
  ];
  const gallery = shelves.live.slice(0, 8).map((p) => p.images[0]);
  const img = (i) => gallery.length ? gallery[i % gallery.length] : '';
  const framePhoto = shelves.frames.find((p) => p.images?.[0])?.images[0] || img(1);
  const hamperPhotos = shelves.hampers.filter((p) => p.images?.[0]).slice(0, 2).map((p) => p.images[0]);

  const schema = [faqSchema(STORE_FAQS.slice(0, 6)), shelves.all.length ? itemListSchema(shelves.all, 'Bestselling gifts') : null];

  return (
    <div className="fr-home">
      <Seo
        path="/"
        description="Shop personalised gifts online at Preeti & You: custom photo frames, polaroids, gift hampers and jewellery with free delivery across India on orders of ₹500+."
        schema={schema}
      />

      {/* Christmas & New Year: shows 1 Dec to 2 Jan, then hides itself */}
      <FestiveSnow />
      <Hero fromPrice={fromPrice} />
      <FestiveBanner />

      {/* Occasions: line-icon tiles */}
      <section className="fr-section" aria-labelledby="occ-title">
        <div className="container">
          <div className="fr-head">
            <h2 className="fr-title" id="occ-title">Shop by <span className="fr-accent">Occasion</span></h2>
            <p className="fr-sub">The right gift for every celebration, big or small.</p>
          </div>
          <div className="fr-occasions">
            {occasionTiles.map((o) => {
              const Icon = occasionIcons[o.slug] || Gift;
              return (
                <Link key={o.slug} to={giftLink(o.slug)} className="fr-occasion">
                  <Icon size={30} strokeWidth={1.4} aria-hidden="true" />
                  <b>{o.name}</b>
                  {o.soon && <small>{shortDate(o.when)}</small>}
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Curated collections: copy on the left, three cards on the right */}
      <section className="fr-section fr-section-tight">
        <div className="container fr-curated">
          <div className="fr-curated-copy">
            <h2 className="fr-title">Gifts picked for every <span className="fr-accent">taste &amp; style</span></h2>
            <p>From keepsake frames to sparkly jewellery and ready-to-gift hampers, find the one that feels just like them.</p>
            <Link className="btn btn-primary" to="/categories">Explore categories <ArrowRight size={15} /></Link>
          </div>
          <div className="fr-curated-cards">
            {curated.map((c) => (
              <Link key={c.title} to={c.link} className="fr-curated-card">
                <span className="fr-curated-img">{c.image ? <img src={c.image} alt="" loading="lazy" /> : <Gift size={40} />}</span>
                <b>{c.title}</b>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {loading && !products.length && <div className="container"><div className="spinner" /></div>}

      {shelves.all.length > 0 && (
        <section className="fr-section">
          <div className="container">
            <SectionHead title={<>Our <span className="fr-accent">Bestsellers</span></>} description="The gifts everyone keeps adding to cart." action="/shop" />
            <ProductRow products={shelves.all.slice(0, 12)} />
          </div>
        </section>
      )}

      {/* Personalise banner */}
      <section className="fr-section fr-section-tight">
        <div className="container">
          <div className="fr-banner">
            <div className="fr-banner-visual" aria-hidden="true">
              {framePhoto && <img src={framePhoto} alt="" loading="lazy" />}
            </div>
            <div className="fr-banner-copy">
              <span className="fr-eyebrow">Make it extra special</span>
              <h2 className="fr-title">Personalise <span className="fr-accent">your gift</span></h2>
              <p>Order a collage frame, wall set or polaroids, then send us your photos on WhatsApp. We share 2 design options before we print.</p>
              <div className="fr-banner-cta">
                <Link className="btn btn-primary" to="/shop?category=photo-frames">Shop photo gifts <ArrowRight size={15} /></Link>
                <a className="btn btn-glass" href={SITE.whatsapp} target="_blank" rel="noreferrer"><MessageCircle size={15} /> DM ‘GIFT’</a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Categories and recipients as photo circles */}
      <section className="fr-section" aria-label="Shop by category and recipient">
        <div className="container">
          <SectionHead title={<>Find the <span className="fr-accent">perfect gift</span></>} description="Browse by gift type, or by the person you are shopping for." action="/categories" actionLabel="All categories" />
          <div className="fr-rails">
            <CircleRail tiles={rails.cats} label="Shop by category" />
            <CircleRail tiles={rails.people} label="Shop by recipient" />
          </div>
        </div>
      </section>

      {/* Why us */}
      <section className="fr-section fr-section-tight">
        <div className="container">
          <div className="fr-head">
            <h2 className="fr-title">Why choose <span className="fr-accent">Preeti &amp; You</span></h2>
          </div>
          <div className="fr-why">
            {whyItems.map(({ icon: Icon, title, text }) => (
              <div className="fr-why-item" key={title}>
                <Icon size={30} strokeWidth={1.4} aria-hidden="true" />
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {shelves.jewellery.length > 0 && (
        <section className="fr-section">
          <div className="container">
            <SectionHead title={<>Trendy <span className="fr-accent">Jewellery</span></>} description="Pendants, bracelets and sets she will wear every day." action="/shop?category=jewellery-accessories" />
            <ProductRow products={shelves.jewellery} />
          </div>
        </section>
      )}

      {/* Hamper banner: copy left, hamper photos right */}
      <section className="fr-section fr-section-tight">
        <div className="container">
          <div className="fr-banner fr-banner-flip">
            <div className="fr-banner-copy">
              <span className="fr-eyebrow">For loved ones &amp; for teams</span>
              <h2 className="fr-title">Build a hamper, <span className="fr-accent">your way</span></h2>
              <p>Pick a box, fill it with the things they love and we pack it beautifully. Ordering many for an office or an event? We do bulk orders too.</p>
              <div className="fr-banner-cta">
                <Link className="btn btn-primary" to="/build-your-hamper">Build your hamper <ArrowRight size={15} /></Link>
                <Link className="btn btn-glass" to="/dropshipping">Bulk &amp; corporate</Link>
              </div>
            </div>
            <div className="fr-banner-visual fr-banner-duo" aria-hidden="true">
              {(hamperPhotos.length ? hamperPhotos : [img(2), img(5)].filter(Boolean)).map((src) => <img key={src} src={src} alt="" loading="lazy" />)}
            </div>
          </div>
        </div>
      </section>

      {shelves.hampers.length > 0 && (
        <section className="fr-section">
          <div className="container">
            <SectionHead title={<>Featured <span className="fr-accent">Hampers</span></>} description="Ready-to-gift boxes, handpicked for every celebration." action="/shop?category=gift-hampers" />
            <ProductRow products={shelves.hampers} />
          </div>
        </section>
      )}

      {shelves.frames.length > 0 && (
        <section className="fr-section">
          <div className="container">
            <SectionHead title={<>Photo Frames &amp; <span className="fr-accent">Polaroids</span></>} description="Custom collage frames, wall sets and polaroid prints." action="/shop?category=photo-frames" />
            <ProductRow products={shelves.frames} />
          </div>
        </section>
      )}

      <RecentWork />
      <RecentWork set="packing" />

      <StoreReviews />

      <ReelsSection />

      {shelves.crochet.length > 0 && (
        <section className="fr-section">
          <div className="container">
            <SectionHead title={<>Crochet <span className="fr-accent">Corner</span></>} description="Forever flowers, mufflers, bags and keychains, made by hand." action="/shop?category=crochet-gifts" />
            <ProductRow products={shelves.crochet} />
          </div>
        </section>
      )}

      {shelves.sketches.length > 0 && (
        <section className="fr-section">
          <div className="container">
            <SectionHead title={<>Hand-drawn <span className="fr-accent">Portraits</span></>} description="Send one photo, get a sketch they will keep forever." action="/shop?category=portrait-sketches" />
            <ProductRow products={shelves.sketches} />
          </div>
        </section>
      )}

      {shelves.all.length > 12 && (
        <section className="fr-section">
          <div className="container">
            <SectionHead title={<>All <span className="fr-accent">Gifts</span></>} description="Everything in the Preeti & You collection." action="/shop" actionLabel="Shop all" />
            <div className="product-grid">
              {shelves.all.slice(12, 24).map((product) => <ProductCard key={product.id} product={product} />)}
            </div>
          </div>
        </section>
      )}

      {/* FAQ: answers for shoppers, search snippets and AI assistants */}
      <section className="fr-section" aria-labelledby="home-faq-title">
        <div className="container fr-faq">
          <div className="fr-faq-head">
            <h2 id="home-faq-title" className="fr-title">Gifting questions, <span className="fr-accent">answered</span></h2>
            <p className="fr-sub">Still unsure? <a className="link" href={SITE.whatsapp} target="_blank" rel="noreferrer">Ask us on WhatsApp</a> or read the <Link className="link" to="/faq">full FAQ</Link>.</p>
          </div>
          <div className="faq-list">
            {STORE_FAQS.slice(0, 6).map(([question, answer], index) => (
              <details className="faq-details" key={question} open={index === 0}>
                <summary>{question}<ChevronDown size={16} aria-hidden="true" /></summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* About text for search engines and AI answers */}
      <section className="fr-section fr-section-tight">
        <div className="container">
          <div className="fr-about">
            <h2>Online gift shop for personalised gifts in India</h2>
            <p>
              <b>Preeti &amp; You</b> is an online gift store based in {SITE.area} that delivers across India. We make
              personalised gifts such as <Link to="/shop?category=photo-frames">custom collage photo frames</Link>, wall-mount
              frame sets and <Link to="/shop?category=personalised-gifts">custom polaroid prints</Link>, along with
              <Link to="/shop?category=gift-hampers"> gift hampers</Link> and <Link to="/shop?category=jewellery-accessories">trendy jewellery</Link> like
              heart pendants, charm bracelets and necklace-and-earring sets.
            </p>
            <p>
              Gifts are pocket-friendly, prices include taxes, and delivery is free on orders of ₹500+. They suit birthdays,
              anniversaries, Raksha Bandhan, friendship days and surprises for her, him or couples. To personalise an
              order, message ‘GIFT’ on WhatsApp at {SITE.phone}.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
