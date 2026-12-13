import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Gift, Heart, Sparkles, Camera, ShieldCheck, Truck, MessageCircle, ArrowRight, BadgeIndianRupee, ChevronDown, ChevronLeft, ChevronRight,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import ProductCard from '../components/ProductCard';
import ProductRow from '../components/ProductRow';
import ReelsSection from '../components/ReelsSection';
import { Sparkle, HeartDoodle, Squiggle, GiftBox, Confetti } from '../components/Decor';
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

// One row of story-style circles that scrolls sideways, with a progress bar and desktop arrows.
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
      <div className="container cat-rail-shell">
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
        <div className="container">
          <div className="cat-rail-track" aria-hidden="true">
            <span style={{ left: `${progress.start * 100}%`, width: `${progress.size * 100}%` }} />
          </div>
        </div>
      )}
    </div>
  );
}

const usps = [
  { icon: Truck, title: 'Free Delivery', text: 'Every order, all over India' },
  { icon: BadgeIndianRupee, title: 'Pocket-friendly', text: 'Prices include all taxes' },
  { icon: Camera, title: 'Your Photos, Your Story', text: 'Personalised frames & polaroids' },
  { icon: ShieldCheck, title: 'Secure Checkout', text: 'Payments protected by Shopify' },
];

// "Pick your vibe": one tile per relationship, each linking to a category that
// has live products, with a photo of a product that fits that relationship.
const vibes = [
  { title: 'For your person', text: 'Song plaques, love frames, teddy & roses', match: ['teddy & roses', 'song plaque', 'heart collage'], link: '/shop?category=gifts-for-couples', tone: 'pink' },
  { title: 'For Mom & Papa', text: 'Say thank you with a frame they will keep', match: ['floral mom', 'pyaare papa', 'mom'], link: '/shop?category=thank-you-gifts', tone: 'peach' },
  { title: 'For your bestie', text: 'BFF frames, film strips & fun hampers', match: ['best friends forever', 'film strip', 'gamer'], link: '/shop?category=friendship-gifts', tone: 'lilac' },
  { title: 'Made by hand', text: 'Crochet roses, mufflers & keychains', match: ['rose bouquet', 'crochet'], link: '/shop?category=crochet-gifts', tone: 'mint' },
];

const occasions = [
  { name: 'Birthday', desc: 'Make their day brighter', link: '/shop?category=birthday-gifts', emoji: '🎂' },
  { name: 'Anniversary', desc: 'Celebrate your story', link: '/shop?category=anniversary-gifts', emoji: '💞' },
  { name: 'Couples', desc: 'Matching keepsakes', link: '/shop?category=gifts-for-couples', emoji: '👩‍❤️‍👨' },
  { name: 'Besties', desc: 'For your forever people', link: '/shop?category=friendship-gifts', emoji: '🤝' },
  { name: 'Rakhi & Festive', desc: 'Hampers for celebrations', link: '/shop?category=festive-gifts', emoji: '🪔' },
  { name: 'Just Because', desc: 'Little surprises', link: '/shop?sort=price_low', emoji: '🎁' },
];

const whyItems = [
  { icon: Heart, title: 'Made with love', text: 'Every gift is checked and packed with care before it ships.' },
  { icon: Sparkles, title: 'Personal touch', text: 'Add your photos, names or a note. You get 2 design options to choose from.' },
  { icon: Gift, title: 'Ready to gift', text: 'Neatly packed so it is ready to hand over the moment it arrives.' },
  { icon: MessageCircle, title: 'Real humans on WhatsApp', text: `Questions before or after you order? Text us at ${SITE.phone}.` },
];

const marqueeA = ['Free delivery on every order', 'Gifts that slay', 'Bestie approved', 'Personalised for your people', 'Main character gifting', 'Made with love in India'];
const marqueeB = ['No cap, just gifts', 'Your pics → their fav gift', 'Wrapped & ready', 'Delivered all over India', 'Rakhi • Birthday • Anniversary', 'DM ‘GIFT’ on WhatsApp'];

const rupees = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const textOf = (p) => `${p.productType || ''} ${p.title || ''} ${(p.tags || []).join(' ')} ${p.homepageSection || ''}`.toLowerCase();
const isAddOn = (p) => /add-on|gift wrapping/.test(textOf(p));

function Marquee({ items, dark = false, tilt = -1.5 }) {
  const group = (hidden) => (
    <div className="mq-group" aria-hidden={hidden}>
      {items.map((item) => (
        <span key={item}>{item}<Sparkle size={14} color={dark ? '#FA5B56' : '#fff'} /></span>
      ))}
    </div>
  );
  return (
    <div className={`mq ${dark ? 'mq-dark' : ''}`} style={{ '--tilt': `${tilt}deg` }} role="marquee" aria-label={items.join(', ')}>
      <div className="mq-track">{group(false)}{group(true)}</div>
    </div>
  );
}

function Hero({ picks, fromPrice }) {
  return (
    <section className="hero2">
      <span className="hero2-blob hero2-blob-1" aria-hidden="true" />
      <span className="hero2-blob hero2-blob-2" aria-hidden="true" />
      <div className="container hero2-inner">
        <div className="hero2-copy">
          <span className="hero2-pill"><Sparkle size={12} color="#FA5B56" /> New drops every week</span>
          <span className="script-kicker">main character gifting ✨</span>
          <h1>
            Gifts that say <span className="hero2-hl">“I love you”</span> <span className="no-cap">no cap.</span>
          </h1>
          <p>
            Personalised photo frames, polaroids, jewellery and gift hampers your people will actually post about.
            {fromPrice ? <> Starting at <b className="price-pop sm">{rupees(fromPrice)}</b></> : null} Free delivery on every order across India.
          </p>
          <div className="hero2-cta">
            <Link className="btn btn-primary btn-lg" to="/shop">Shop the drop <ArrowRight size={16} /></Link>
            <a className="btn btn-outline btn-lg" href={SITE.whatsapp} target="_blank" rel="noreferrer"><MessageCircle size={16} /> Customise on WhatsApp</a>
          </div>
          <ul className="hero2-trust">
            <li><Truck size={16} /> Free delivery</li>
            <li><Camera size={16} /> Your photos</li>
            <li><ShieldCheck size={16} /> Secure checkout</li>
          </ul>
        </div>

        <div className="hero2-visual">
          <Confetti />
          {picks.length ? (
            <div className={`hero-collage hero-collage-${picks.length}`}>
              {picks.map((p, index) => (
                <Link key={p.id} to={`/products/${p.handle}`} className={`polaroid polaroid-${index + 1}`}>
                  <span className="polaroid-img">
                    <img src={p.images?.[0]} alt={p.title} fetchPriority={index === 0 ? 'high' : undefined} loading={index === 0 ? undefined : 'lazy'} />
                  </span>
                  <span className="polaroid-caption">
                    <b>{p.title}</b>
                    <small>{rupees(p.price)}</small>
                  </span>
                </Link>
              ))}
              <span className="collage-tape collage-tape-1" aria-hidden="true" />
              <span className="collage-tape collage-tape-2" aria-hidden="true" />
              <HeartDoodle size={34} color="#FA5B56" className="collage-heart" />
            </div>
          ) : <div className="hero2-empty"><GiftBox size={140} /></div>}
        </div>
      </div>
    </section>
  );
}

function FancyHead({ kicker, title, description, action, actionLabel = 'View all' }) {
  return (
    <div className="fancy-head">
      <div>
        {kicker && <span className="script-kicker">{kicker}</span>}
        <h2 className="section-title fancy-title">
          {title}
          <Squiggle color="#FA5B56" />
        </h2>
        {description && <p className="section-desc">{description}</p>}
      </div>
      {action && <Link className="view-all" to={action}>{actionLabel} <ArrowRight size={15} /></Link>}
    </div>
  );
}

const occasionColors = ['#FFE4E1', '#FDE7F3', '#EDE7FF', '#E3F4EC', '#FFF1D6', '#E2F1FB'];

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

  const heroPicks = useMemo(() => {
    const used = new Set();
    return [['teddy', 'hamper'], ['wall mount', 'frame'], ['heart', 'pendant'], ['polaroid'], ['bracelet']]
      .map((words) => {
        const found = pick(words, used);
        if (found) used.add(found.id);
        return found;
      })
      .filter(Boolean);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- pick only reads shelves
  }, [shelves]);

  // Circles: categories, and occasions ordered so this month's and next month's come first.
  // Each circle gets a different product photo, so neighbours never repeat.
  const rails = useMemo(() => {
    const used = new Set();
    const take = (found) => {
      if (found) used.add(found.id);
      return found?.images?.[0];
    };
    const cats = categoryTiles.map((tile) => ({ ...tile, badge: tile.hot ? 'New' : null, image: take(pick(tile.match, used)) }));
    const occasions = occasionsByMonth().map((o) => {
      const matches = productsForGift(shelves.live, o);
      const found = matches.find((p) => !used.has(p.id)) || matches[0] || pick([], used);
      return {
        key: `occ-${o.slug}`,
        name: o.name,
        link: giftLink(o.slug),
        soon: o.soon,
        badge: o.soon ? shortDate(o.when) : null,
        image: take(found),
      };
    });
    // Desktop shows one row: occasions and categories taking turns, upcoming occasions leading.
    const mixed = [];
    for (let i = 0; i < Math.max(cats.length, occasions.length); i += 1) {
      if (occasions[i]) mixed.push(occasions[i]);
      if (cats[i]) mixed.push(cats[i]);
    }
    // Recipients: one circle per person, photo from the best-matching gift.
    const people = RECIPIENTS.map((r) => {
      const matches = productsForGift(shelves.live, r);
      const found = matches.find((p) => !used.has(p.id)) || matches[0] || pick([], used);
      return { key: `for-${r.slug}`, name: r.name, link: giftLink(r.slug), image: take(found) };
    });
    return { cats, occasions, mixed, people };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- pick only reads shelves
  }, [shelves]);
  const vibeTiles = vibes.map((v) => ({ ...v, image: pick(v.match)?.images?.[0] }));
  const gallery = shelves.live.slice(0, 8).map((p) => p.images[0]);
  const img = (i) => gallery.length ? gallery[i % gallery.length] : '';

  const schema = [faqSchema(STORE_FAQS.slice(0, 6)), shelves.all.length ? itemListSchema(shelves.all, 'Bestselling gifts') : null];

  return (
    <>
      <Seo
        path="/"
        description="Shop personalised gifts online at Preeti & You: custom photo frames, polaroids, gift hampers and jewellery with free delivery on every order across India."
        schema={schema}
      />

      {/* Category circles first, then the hero banner: shoppers can jump straight to a category. */}
      <section className="cat-rail-wrap" aria-label="Shop by category and occasion">
        <div className="rail-mobile">
          <CircleRail tiles={rails.cats} label="Shop by category" />
          <CircleRail tiles={rails.occasions} label="Shop by occasion" />
          <CircleRail tiles={rails.people} label="Shop by recipient" />
        </div>
        <div className="rail-desktop">
          <CircleRail tiles={rails.mixed} label="Shop by category and occasion" />
          <CircleRail tiles={rails.people} label="Shop by recipient" />
        </div>
      </section>

      <Hero picks={heroPicks} fromPrice={fromPrice} />

      <Marquee items={marqueeA} />

      <div className="usp-strip">
        <div className="container usp-grid">
          {usps.map(({ icon: Icon, title, text }) => (
            <div className="usp" key={title}>
              <span className="usp-icon" aria-hidden="true"><Icon size={20} /></span>
              <span><b>{title}</b><small>{text}</small></span>
            </div>
          ))}
        </div>
      </div>

      {loading && !products.length && <div className="container"><div className="spinner" /></div>}

      {shelves.all.length > 0 && (
        <section className="section">
          <div className="container">
            <FancyHead kicker="everyone's obsessed" title="Bestsellers 🔥" description="The gifts everyone keeps adding to cart" action="/shop" />
            <ProductRow products={shelves.all.slice(0, 12)} />
          </div>
        </section>
      )}

      {/* Who is it for: bento of real product photos */}
      {vibeTiles.some((v) => v.image) && (
        <section className="section-sm">
          <div className="container">
            <FancyHead kicker="not sure what to get?" title="Who is it for?" description="Pick the person, we'll show the gifts that fit" />
            <div className="vibe-bento">
              {vibeTiles.map((v, i) => (
                <Link key={v.title} to={v.link} className={`vibe-tile vibe-${v.tone} vibe-${i + 1}`}>
                  {v.image && <img src={v.image} alt="" loading="lazy" />}
                  <span className="vibe-copy">
                    <b>{v.title}</b>
                    <small>{v.text}</small>
                    <span className="vibe-go">Shop <ArrowRight size={14} /></span>
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Free delivery banner (no fixed price, so it never goes stale) */}
      <section className="section-sm">
        <div className="container">
          <Link to="/shop" className="offer-banner">
            <Confetti light />
            <div className="offer-tag" aria-hidden="true">
              <span>Delivery</span>
              <b>FREE</b>
            </div>
            <div className="offer-copy">
              <span className="script-kicker light">gifting made easy</span>
              <h2>Free delivery. Zero stress. All the feels.</h2>
              <p>Jewellery, photo frames, polaroids and hampers — delivered free anywhere in India, no minimum order.</p>
              <span className="btn btn-light btn-lg">Shop now <ArrowRight size={16} /></span>
            </div>
            <div className="offer-pics" aria-hidden="true">
              {[img(1), img(4), img(6)].filter(Boolean).map((src, i) => <img key={i} src={src} alt="" loading="lazy" />)}
            </div>
          </Link>
        </div>
      </section>

      {shelves.jewellery.length > 0 && (
        <section className="section section-tint">
          <div className="container">
            <FancyHead kicker="for her" title="Trendy Jewellery" description="Pendants, bracelets and sets she will wear every day" action="/shop?category=jewellery-accessories" />
            <ProductRow products={shelves.jewellery} />
          </div>
        </section>
      )}

      <ReelsSection />

      {/* Personalise banner */}
      <section className="section-sm">
        <div className="container">
          <div className="personalise-banner">
            <Confetti light />
            <div className="personalise-copy">
              <span className="script-kicker light">make it personal</span>
              <h2>Your camera roll deserves better than your phone 📸</h2>
              <p>Order a collage frame, wall frame set or polaroids, then send us your photos on WhatsApp. We share 2 design options before we print.</p>
              <div className="personalise-actions">
                <Link className="btn btn-light btn-lg" to="/shop?category=photo-frames">Shop photo gifts</Link>
                <a className="btn btn-ghost-light btn-lg" href={SITE.whatsapp} target="_blank" rel="noreferrer"><MessageCircle size={16} /> DM ‘GIFT’</a>
              </div>
            </div>
            <div className="personalise-pics" aria-hidden="true">
              {shelves.frames.filter((p) => p.images?.[0]).slice(0, 3).map((p) => <img key={p.id} src={p.images[0]} alt="" loading="lazy" />)}
            </div>
          </div>
        </div>
      </section>

      {shelves.frames.length > 0 && (
        <section className="section">
          <div className="container">
            <FancyHead kicker="your memories" title="Photo Frames & Polaroids" description="Custom collage frames, wall sets and polaroid prints" action="/shop?category=photo-frames" />
            <ProductRow products={shelves.frames} />
          </div>
        </section>
      )}

      {shelves.hampers.length > 0 && (
        <section className="section section-tint">
          <div className="container">
            <FancyHead kicker="ready to gift" title="Gift Hampers" description="Ready-to-gift boxes for every celebration" action="/shop?category=gift-hampers" />
            <ProductRow products={shelves.hampers} />
          </div>
        </section>
      )}

      {shelves.crochet.length > 0 && (
        <section className="section">
          <div className="container">
            <FancyHead kicker="handmade with love" title="Crochet Corner 🧶" description="Forever flowers, mufflers, bags and cute keychains, made by hand" action="/shop?category=crochet-gifts" />
            <ProductRow products={shelves.crochet} />
          </div>
        </section>
      )}

      {shelves.sketches.length > 0 && (
        <section className="section section-tint">
          <div className="container">
            <FancyHead kicker="art from your photo" title="Hand-drawn Portraits ✏️" description="Send one photo, get a sketch they will keep forever" action="/shop?category=portrait-sketches" />
            <ProductRow products={shelves.sketches} />
          </div>
        </section>
      )}

      <Marquee items={marqueeB} dark tilt={1.2} />

      {/* Occasions */}
      <section className="section">
        <div className="container">
          <FancyHead kicker="every moment" title="Shop by Occasion" description="Find the right gift for the moment" action="/categories" actionLabel="All categories" />
          <div className="occasion-tiles">
            {occasions.map((item, index) => (
              <Link className="occasion-tile" to={item.link} key={item.name} style={{ '--tile': occasionColors[index % occasionColors.length] }}>
                <span className="occasion-emoji" aria-hidden="true">{item.emoji}</span>
                <b>{item.name}</b>
                <small>{item.desc}</small>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {shelves.all.length > 12 && (
        <section className="section section-tint">
          <div className="container">
            <FancyHead kicker="the full collection" title="All Gifts" description="Everything in the Preeti & You collection" action="/shop" actionLabel="Shop all" />
            <div className="product-grid">
              {shelves.all.slice(12, 24).map((product) => <ProductCard key={product.id} product={product} />)}
            </div>
          </div>
        </section>
      )}

      {/* Why us, with a photo column so there is no empty space */}
      <section className="section">
        <div className="container">
          <FancyHead kicker="made with love" title="Why Preeti & You?" description="Because the best gifts are not just given, they are felt" action="/about" actionLabel="Our story" />
          <div className="why-layout">
            <div className="why-photo" aria-hidden="true">
              {img(2) && <img className="why-photo-main" src={img(2)} alt="" loading="lazy" />}
              {img(5) && <img className="why-photo-small" src={img(5)} alt="" loading="lazy" />}
              <span className="why-sticker">packed with ❤️</span>
            </div>
            <div className="why-cards">
              {whyItems.map(({ icon: Icon, title, text }) => (
                <div className="why-card" key={title}>
                  <span className="why-icon"><Icon size={20} /></span>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* FAQ: answers for shoppers, search snippets and AI assistants */}
      <section className="section section-tint" aria-labelledby="home-faq-title">
        <div className="container home-faq">
          <div className="home-faq-head">
            <span className="script-kicker">real questions, real answers</span>
            <h2 id="home-faq-title" className="section-title">Gifting questions, answered</h2>
            <p className="section-desc">Still unsure? <a className="link" href={SITE.whatsapp} target="_blank" rel="noreferrer">Ask us on WhatsApp</a> or read the <Link className="link" to="/faq">full FAQ</Link>.</p>
            {gallery.length > 2 && (
              <div className="faq-stack" aria-hidden="true">
                <img src={img(3)} alt="" loading="lazy" />
                <img src={img(0)} alt="" loading="lazy" />
                <img src={img(7)} alt="" loading="lazy" />
              </div>
            )}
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
      <section className="section-sm">
        <div className="container seo-block">
          <div className="seo-copy">
            <h2>Online gift shop for personalised gifts in India</h2>
            <p>
              <b>Preeti &amp; You</b> is an online gift store based in {SITE.area} that delivers across India. We make
              personalised gifts such as <Link to="/shop?category=photo-frames">custom collage photo frames</Link>, wall-mount
              frame sets and <Link to="/shop?category=personalised-gifts">custom polaroid prints</Link>, along with
              <Link to="/shop?category=gift-hampers"> gift hampers</Link> and <Link to="/shop?category=jewellery-accessories">trendy jewellery</Link> like
              heart pendants, charm bracelets and necklace-and-earring sets.
            </p>
            <p>
              Gifts are pocket-friendly, prices include taxes, and delivery is free on every order. They suit birthdays,
              anniversaries, Raksha Bandhan, friendship days and surprises for her, him or couples. To personalise an
              order, message ‘GIFT’ on WhatsApp at {SITE.phone}.
            </p>
          </div>
          {gallery.length > 3 && (
            <div className="seo-mosaic" aria-hidden="true">
              {[img(1), img(3), img(5), img(6)].map((src, i) => <img key={i} src={src} alt="" loading="lazy" />)}
            </div>
          )}
        </div>
      </section>

      <section className="section-sm">
        <div className="container">
          <div className="smile-banner">
            <Confetti light />
            <div className="smile-text">
              <span className="script-kicker light">let&apos;s talk</span>
              <h2>Let&apos;s make someone smile!</h2>
              <p>Need help choosing, or want something custom? We reply on WhatsApp.</p>
              <div className="smile-actions">
                <a className="btn btn-primary" href={SITE.whatsapp} target="_blank" rel="noreferrer"><MessageCircle size={15} /> WhatsApp Us</a>
                <a className="btn hero-btn-secondary" href={SITE.instagram} target="_blank" rel="noreferrer">Instagram @preetiandyou</a>
              </div>
            </div>
            {gallery.length > 1 && (
              <div className="smile-pics" aria-hidden="true">
                <img src={img(0)} alt="" loading="lazy" />
                <img src={img(4)} alt="" loading="lazy" />
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
