import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Gift, Heart, Sparkles, Camera, ShieldCheck, Truck, MessageCircle, ArrowRight, BadgeIndianRupee, ChevronDown,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useSiteImages } from '../context/SiteImagesContext';
import ProductCard from '../components/ProductCard';
import ProductRow from '../components/ProductRow';
import { Sparkle, HeartDoodle, Squiggle, GiftBox, Confetti } from '../components/Decor';
import { Seo, SITE, STORE_FAQS, faqSchema, itemListSchema } from '../lib/seo';

const HERO_SLOTS = ['home.hero', 'home.hero2', 'home.hero3'];
const HERO_ALT = 'Preeti & You personalised gifts: photo frames, jewellery and gift hampers';

// Each tile borrows a real product photo from its category, so the row is never empty.
const categoryTiles = [
  { name: 'Jewellery', link: '/shop?category=jewellery-accessories', match: ['jewellery'] },
  { name: 'Photo Frames', link: '/shop?category=photo-frames', match: ['photo frames', 'frame'] },
  { name: 'Polaroids', link: '/shop?category=personalised-gifts', match: ['polaroid'] },
  { name: 'Gift Hampers', link: '/shop?category=gift-hampers', match: ['hamper'] },
  { name: 'Gifts for Her', link: '/shop?category=gifts-for-her', match: ['bracelet', 'necklace'] },
  { name: 'Under ₹299', link: '/shop?category=under-299-gifts', match: ['set', 'pendant'] },
];

const usps = [
  { icon: Truck, title: 'Free Delivery', text: 'On every order, all over India' },
  { icon: BadgeIndianRupee, title: 'Gifts at ₹299', text: 'Prices include all taxes' },
  { icon: Camera, title: 'Your Photos, Your Story', text: 'Personalised frames & polaroids' },
  { icon: ShieldCheck, title: 'Secure Checkout', text: 'Payments protected by Shopify' },
];

const occasions = [
  { name: 'Birthday', desc: 'Make their day brighter', link: '/shop?category=birthday-gifts', emoji: '🎂' },
  { name: 'Anniversary', desc: 'Celebrate your story', link: '/shop?category=anniversary-gifts', emoji: '💞' },
  { name: 'Couples', desc: 'Matching keepsakes', link: '/shop?category=gifts-for-couples', emoji: '👩‍❤️‍👨' },
  { name: 'Friendship', desc: 'For your forever people', link: '/shop?category=friendship-gifts', emoji: '🤝' },
  { name: 'Rakhi & Festive', desc: 'Hampers for celebrations', link: '/shop?category=festive-gifts', emoji: '🪔' },
  { name: 'Just Because', desc: 'Little surprises', link: '/shop?category=under-299-gifts', emoji: '🎁' },
];

const whyItems = [
  { icon: Heart, title: 'Made with love', text: 'Every gift is checked and packed with care before it ships.' },
  { icon: Sparkles, title: 'Personal touch', text: 'Add your photos, names or a note. You get 2 design options to choose from.' },
  { icon: Gift, title: 'Ready to gift', text: 'Neatly packed so it is ready to hand over the moment it arrives.' },
  { icon: MessageCircle, title: 'Real people on WhatsApp', text: `Questions before or after you order? Message us at ${SITE.phone}.` },
];

function Hero({ slides, picks }) {
  const [active, setActive] = useState(0);
  const count = slides.length;

  useEffect(() => {
    if (count < 2) return undefined;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return undefined;
    const timer = window.setInterval(() => setActive((index) => (index + 1) % count), 5000);
    return () => window.clearInterval(timer);
  }, [count]);

  return (
    <section className="hero2">
      <span className="hero2-blob hero2-blob-1" aria-hidden="true" />
      <span className="hero2-blob hero2-blob-2" aria-hidden="true" />
      <div className="container hero2-inner">
        <div className="hero2-copy">
          <span className="hero2-pill"><Sparkle size={12} color="#FA5B56" /> New gifts every week</span>
          <span className="script-kicker">{SITE.tagline}</span>
          <h1>
            Gifts that say <span className="hero2-hl">“I love you”</span> — all at <span className="price-pop">₹299</span>
          </h1>
          <p>Personalised photo frames, polaroids, jewellery and gift hampers for birthdays, anniversaries and Rakhi. Free delivery on every order across India.</p>
          <div className="hero2-cta">
            <Link className="btn btn-primary btn-lg" to="/shop">Shop All Gifts <ArrowRight size={16} /></Link>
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
          <div className="hero2-frame">
            {count > 0 ? slides.map((src, index) => (
              <img
                key={src}
                src={src}
                alt={index === 0 ? HERO_ALT : ''}
                className={index === active % count ? 'is-active' : ''}
                fetchPriority={index === 0 ? 'high' : undefined}
                width="1376"
                height="768"
              />
            )) : <div className="hero2-empty"><GiftBox size={140} /></div>}
          </div>
          {picks.length > 0 && (
            <div className="hero2-chips">
            {picks.map((p, index) => (
              <Link key={p.id} to={`/products/${p.handle}`} className={`hero2-chip hero2-chip-${index + 1}`}>
                <img src={p.images?.[0]} alt="" loading="lazy" />
                <span>
                  <b>{p.title}</b>
                  <small>₹{Math.round(p.price)} · Free delivery</small>
                </span>
              </Link>
            ))}
            </div>
          )}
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

const textOf = (p) => `${p.productType || ''} ${p.title || ''} ${(p.tags || []).join(' ')} ${p.homepageSection || ''}`.toLowerCase();
const isAddOn = (p) => /add-on|gift wrapping/.test(textOf(p));

export default function Home() {
  const { products, loading } = useStore();
  const { images } = useSiteImages();
  const heroSlides = HERO_SLOTS.map((key) => images[key]).filter(Boolean);

  const shelves = useMemo(() => {
    const sellable = products.filter((p) => !isAddOn(p));
    const sorted = [...sellable].sort((a, b) => Number(b.available !== false) - Number(a.available !== false));
    const by = (...words) => sorted.filter((p) => words.some((w) => textOf(p).includes(w)));
    return {
      all: sorted,
      jewellery: by('jewellery', 'necklace', 'bracelet', 'pendant', 'earring'),
      frames: by('frame', 'polaroid'),
      hampers: by('hamper'),
    };
  }, [products]);

  const tiles = useMemo(() => {
    const used = new Set();
    return categoryTiles.map((tile) => {
      const pick = shelves.all.find((p) => p.images?.[0] && !used.has(p.id) && tile.match.some((w) => textOf(p).includes(w)))
        || shelves.all.find((p) => p.images?.[0] && !used.has(p.id));
      if (pick) used.add(pick.id);
      return { ...tile, image: pick?.images?.[0] };
    });
  }, [shelves]);

  const heroPicks = [shelves.jewellery[0], shelves.frames.find((p) => p.images?.[0] && p.available !== false && p.price <= 299)].filter((p) => p?.images?.[0]);

  const schema = [faqSchema(STORE_FAQS.slice(0, 6)), shelves.all.length ? itemListSchema(shelves.all, 'Bestselling gifts') : null];

  return (
    <>
      <Seo
        path="/"
        description="Shop personalised gifts online at Preeti & You: custom photo frames, polaroids, gift hampers and jewellery at ₹299 with free delivery across India."
        schema={schema}
      />

      <Hero slides={heroSlides} picks={heroPicks} />

      {/* Category bubbles */}
      <section className="section-sm home-cats" aria-labelledby="home-cats-title">
        <div className="container">
          <div className="cats-title">
            <Sparkle size={16} color="#FA5B56" />
            <h2 id="home-cats-title">Shop by Category</h2>
            <Sparkle size={16} color="#FA5B56" />
          </div>
          <div className="cat-bubbles">
            {tiles.map((tile) => (
              <Link className="cat-bubble" to={tile.link} key={tile.name}>
                <span className="cat-bubble-img">
                  {tile.image ? <img src={tile.image} alt="" loading="lazy" width="96" height="96" /> : <Gift size={28} />}
                </span>
                <span className="cat-bubble-name">{tile.name}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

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
            <FancyHead kicker="Most loved" title="Bestsellers" description="Our most-loved gifts right now" action="/shop" />
            <ProductRow products={shelves.all.slice(0, 12)} />
          </div>
        </section>
      )}

      <section className="section-sm">
        <div className="container">
          <Link to="/shop" className="offer-banner">
            <Confetti light />
            <div className="offer-tag" aria-hidden="true">
              <span>Every gift</span>
              <b>₹299</b>
            </div>
            <div className="offer-copy">
              <span className="script-kicker light">Gifting made easy</span>
              <h2>One price. Free delivery. Zero stress.</h2>
              <p>Jewellery, photo frames, polaroids and hampers — all at ₹299 with free delivery anywhere in India.</p>
              <span className="btn btn-light btn-lg">Shop the ₹299 Store <ArrowRight size={16} /></span>
            </div>
            <GiftBox size={150} className="offer-gift" />
          </Link>
        </div>
      </section>

      {shelves.jewellery.length > 0 && (
        <section className="section section-tint">
          <div className="container">
            <FancyHead kicker="For her" title="Trendy Jewellery" description="Pendants, bracelets and sets she will wear every day" action="/shop?category=jewellery-accessories" />
            <ProductRow products={shelves.jewellery} />
          </div>
        </section>
      )}

      {/* Personalise banner */}
      <section className="section-sm">
        <div className="container">
          <div className="personalise-banner">
            <Confetti light />
            <div className="personalise-copy">
              <span className="eyebrow eyebrow-light">Make it personal</span>
              <h2>Turn your favourite photos into a gift they will keep forever</h2>
              <p>Order a collage frame, wall frame set or polaroids, then send us your photos on WhatsApp. We share 2 design options before we print.</p>
              <div className="personalise-actions">
                <Link className="btn btn-light btn-lg" to="/shop?category=photo-frames">Shop Photo Gifts</Link>
                <a className="btn btn-ghost-light btn-lg" href={SITE.whatsapp} target="_blank" rel="noreferrer"><MessageCircle size={16} /> DM ‘GIFT’</a>
              </div>
            </div>
            <div className="personalise-pics" aria-hidden="true">
              {shelves.frames.slice(0, 3).map((p) => <img key={p.id} src={p.images?.[0]} alt="" loading="lazy" />)}
            </div>
          </div>
        </div>
      </section>

      {shelves.frames.length > 0 && (
        <section className="section">
          <div className="container">
            <FancyHead kicker="Your memories" title="Photo Frames & Polaroids" description="Custom collage frames, wall sets and polaroid prints" action="/shop?category=photo-frames" />
            <ProductRow products={shelves.frames} />
          </div>
        </section>
      )}

      {shelves.hampers.length > 0 && (
        <section className="section section-tint">
          <div className="container">
            <FancyHead kicker="Ready to gift" title="Gift Hampers" description="Ready-to-gift boxes for every celebration" action="/shop?category=gift-hampers" />
            <ProductRow products={shelves.hampers} />
          </div>
        </section>
      )}

      {/* Occasions */}
      <section className="section">
        <div className="container">
          <FancyHead kicker="Every moment" title="Shop by Occasion" description="Find the right gift for the moment" action="/categories" actionLabel="All categories" />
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
            <FancyHead kicker="The full collection" title="All Gifts" description="Everything in the Preeti & You collection" action="/shop" actionLabel="Shop all" />
            <div className="product-grid">
              {shelves.all.slice(12, 24).map((product) => <ProductCard key={product.id} product={product} />)}
            </div>
          </div>
        </section>
      )}

      {/* Why us */}
      <section className="section">
        <div className="container">
          <FancyHead kicker="Made with love" title="Why Preeti & You?" description="Because the best gifts are not just given, they are felt" action="/about" actionLabel="Our story" />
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
      </section>

      {/* FAQ: answers for shoppers, search snippets and AI assistants */}
      <section className="section section-tint" aria-labelledby="home-faq-title">
        <div className="container home-faq">
          <div className="home-faq-head">
            <h2 id="home-faq-title" className="section-title">Gifting questions, answered</h2>
            <p className="section-desc">Still unsure? <a className="link" href={SITE.whatsapp} target="_blank" rel="noreferrer">Ask us on WhatsApp</a> or read the <Link className="link" to="/faq">full FAQ</Link>.</p>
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
        <div className="container seo-copy">
          <h2>Online gift shop for personalised gifts in India</h2>
          <p>
            <b>Preeti &amp; You</b> is an online gift store based in {SITE.area} that delivers across India. We make
            personalised gifts such as <Link to="/shop?category=photo-frames">custom collage photo frames</Link>, wall-mount
            frame sets and <Link to="/shop?category=personalised-gifts">custom polaroid prints</Link>, along with
            <Link to="/shop?category=gift-hampers"> gift hampers</Link> and <Link to="/shop?category=jewellery-accessories">trendy jewellery</Link> like
            gold heart pendants, charm bracelets and necklace-and-earring sets.
          </p>
          <p>
            Most gifts cost ₹299 including taxes, and delivery is free on every order. They suit birthdays, anniversaries,
            Raksha Bandhan, friendship days and surprises for her, him or couples. To personalise an order, message
            ‘GIFT’ on WhatsApp at {SITE.phone}.
          </p>
        </div>
      </section>

      {shelves.all.length >= 4 && (
        <section className="section-sm">
          <div className="container">
            <div className="insta-strip">
              <div className="insta-copy">
                <HeartDoodle size={30} color="#FA5B56" />
                <h2>Follow our gifting moments</h2>
                <p>New gifts, behind-the-scenes and gift ideas on Instagram.</p>
                <a className="btn btn-insta" href={SITE.instagram} target="_blank" rel="noreferrer">@preetiandyou</a>
              </div>
              <div className="insta-grid">
                {shelves.all.slice(0, 6).map((p) => (
                  <Link key={p.id} to={`/products/${p.handle}`} className="insta-tile" aria-label={p.title}>
                    <img src={p.images?.[0]} alt="" loading="lazy" />
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      <section className="section-sm">
        <div className="container">
          <div className="smile-banner">
            <Confetti light />
            <div>
              <h2>Let&apos;s make someone smile!</h2>
              <p>Need help choosing, or want something custom? We reply on WhatsApp.</p>
            </div>
            <div className="smile-actions">
              <a className="btn btn-primary" href={SITE.whatsapp} target="_blank" rel="noreferrer"><MessageCircle size={15} /> WhatsApp Us</a>
              <a className="btn hero-btn-secondary" href={SITE.instagram} target="_blank" rel="noreferrer">Instagram @preetiandyou</a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
