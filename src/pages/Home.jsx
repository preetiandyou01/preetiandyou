import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Gift, Heart, Sparkles, Frame, Gem, Mail,
  MessageCircle, PackageCheck, ShieldCheck, Truck, Tag, ArrowRight,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useSiteImages } from '../context/SiteImagesContext';
import ProductCard from '../components/ProductCard';
import ProductRow from '../components/ProductRow';
import { SectionHead } from '../components/Common';

const giftCategories = [
  { name: 'Photo Frames', label: 'Framed memories · 2 design options', icon: Frame, link: '/shop?category=photo-frames' },
  { name: 'Personalised Gifts', label: 'Made uniquely for your people', icon: Sparkles, link: '/shop?category=personalised-gifts' },
  { name: 'Gift Hampers', label: 'Thoughtfully curated boxes', icon: Gift, link: '/shop?category=gift-hampers' },
  { name: 'Jewellery & Accessories', label: 'Trendy everyday & festive pieces', icon: Gem, link: '/shop?category=jewellery-accessories' },
  { name: 'Cards & Keepsakes', label: 'Heartfelt notes & tokens', icon: Mail, link: '/shop?category=cards-keepsakes' },
  { name: 'Gifts for Her', label: 'Special picks she’ll adore', icon: Heart, link: '/shop?category=gifts-for-her' },
  { name: 'Gifts for Him', label: 'Meaningful finds for him', icon: PackageCheck, link: '/shop?category=gifts-for-him' },
  { name: 'Under ₹299 Gifts', label: 'Cute & affordable surprises', icon: Tag, link: '/shop?category=under-299-gifts' },
];

const occasions = [
  { name: 'Birthday Gifts', desc: 'Make their special day brighter', link: '/shop?category=birthday-gifts' },
  { name: 'Anniversary Gifts', desc: 'Celebrate milestones together', link: '/shop?category=anniversary-gifts' },
  { name: 'Gifts for Couples', desc: 'Matching keepsakes & hampers', link: '/shop?category=gifts-for-couples' },
  { name: 'Friendship Gifts', desc: 'For your forever people', link: '/shop?category=friendship-gifts' },
  { name: 'Festive Gifts', desc: 'Rakhi, Diwali & celebrations', link: '/shop?category=festive-gifts' },
  { name: 'Thank You Gifts', desc: 'Show appreciation meaningfully', link: '/shop?category=thank-you-gifts' },
  { name: 'Surprise Gifts', desc: 'Just because moments matter', link: '/shop?category=surprise-gifts' },
];

const whyItems = [
  { icon: Heart, title: 'Made With Love', text: 'Every gift is selected with care.' },
  { icon: Sparkles, title: 'Personalized Touch', text: 'Make your gifts unique and memorable.' },
  { icon: Gift, title: 'Beautiful Packaging', text: 'Premium presentation for every special moment.' },
  { icon: ShieldCheck, title: 'Affordable Luxury', text: 'Beautiful gifting without overspending.' },
  { icon: Truck, title: 'Perfect For Every Occasion', text: 'Birthdays, anniversaries, festivals and surprises.' },
];

const HERO_SLOTS = ['home.hero', 'home.hero2', 'home.hero3'];
const HERO_ALT = 'Preeti & You personalized gifts, photo frames, jewellery and gift hampers';

function HeroCarousel({ slides }) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = slides.length;

  useEffect(() => {
    if (count < 2 || paused) return undefined;
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (reduceMotion) return undefined;
    const timer = window.setInterval(() => setActive((index) => (index + 1) % count), 6000);
    return () => window.clearInterval(timer);
  }, [count, paused]);

  if (!count) return null;

  const current = Math.min(active, count - 1);

  if (count === 1) {
    return (
      <section className="hero">
        <img className="hero-banner-img" src={slides[0]} alt={HERO_ALT} />
      </section>
    );
  }

  const go = (step) => setActive((index) => (Math.min(index, count - 1) + step + count) % count);

  return (
    <section
      className="hero hero-carousel"
      aria-roledescription="carousel"
      aria-label="Homepage highlights"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {slides.map((src, index) => (
        <div
          key={index}
          className={`hero-slide ${index === current ? 'active' : ''}`}
          style={{ backgroundImage: `url(${JSON.stringify(src)})` }}
          role="img"
          aria-label={`Banner ${index + 1} of ${count}: ${HERO_ALT}`}
          aria-hidden={index !== current}
        />
      ))}
      <button type="button" className="hero-arrow prev" onClick={() => go(-1)} aria-label="Previous banner">‹</button>
      <button type="button" className="hero-arrow next" onClick={() => go(1)} aria-label="Next banner">›</button>
      <div className="hero-dots">
        {slides.map((src, index) => (
          <button
            key={index}
            type="button"
            className={`hero-dot ${index === current ? 'active' : ''}`}
            onClick={() => setActive(index)}
            aria-label={`Show banner ${index + 1}`}
            aria-current={index === current ? 'true' : undefined}
          />
        ))}
      </div>
    </section>
  );
}

function matchesTag(product, needle) {
  const haystack = `${product.homepageSection || ''} ${product.productType || ''} ${(product.tags || []).join(' ')}`.toLowerCase();
  return haystack.includes(needle.toLowerCase());
}

export default function Home() {
  const { products, loading } = useStore();
  const { images } = useSiteImages();
  const heroSlides = HERO_SLOTS.map((key) => images[key]).filter(Boolean);
  const [tab, setTab] = useState('all');
  const [visible, setVisible] = useState(12);

  const grouped = useMemo(() => ({
    all: products,
    frames: products.filter((p) => matchesTag(p, 'photo-frames') || matchesTag(p, 'frame')),
    hampers: products.filter((p) => matchesTag(p, 'gift-hampers') || matchesTag(p, 'hamper')),
    under299: products.filter((p) => p.price > 0 && p.price <= 299),
  }), [products]);

  const tabProducts = (grouped[tab]?.length ? grouped[tab] : products).slice(0, 12);

  return (
    <>
      {/* Hero */}
      <HeroCarousel slides={heroSlides} />

      {/* Promo strip */}
      <div className="promo-strip">
        <div className="container promo-strip-inner">
          <span>💝 <b>Frames • Hampers • Keepsakes</b></span>
          <span className="hide-md">|</span>
          <span className="hide-md"><b>2 Design Options</b> on personalized gifts</span>
          <span className="hide-md">|</span>
          <span>DM <b>‘GIFT’</b> on WhatsApp: <b>+91 73037 57736</b></span>
        </div>
      </div>

      {/* Shop by Category */}
      <section className="section" style={{ background: '#FFFFFF' }}>
        <div className="container">
          <SectionHead
            title="Shop by Gift Category"
            description="Find the perfect gift for every person and every occasion"
            action="/categories"
            actionLabel="Browse Categories"
          />
          <div className="gift-cat-grid">
            {giftCategories.map(({ name, label, icon: Icon, link }) => (
              <Link className="gift-cat-card" to={link} key={name}>
                <span className="gift-cat-icon" aria-hidden="true"><Icon size={22} /></span>
                <div>
                  <h3>{name}</h3>
                  <p>{label}</p>
                </div>
                <ArrowRight className="gift-cat-arrow" size={16} />
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Gifts */}
      {products.length > 0 && (
        <section className="section" style={{ background: 'rgba(233, 219, 228, 0.45)' }}>
          <div className="container">
            <SectionHead title="Featured Gifts" description="Personalized photo frames, hampers, jewellery & keepsakes" action="/shop" actionLabel="Shop All Gifts" />
            <div className="tabs" style={{ marginBottom: 22 }}>
              {[
                ['all', 'All Gifts'],
                ['frames', 'Photo Frames'],
                ['hampers', 'Gift Hampers'],
                ['under299', 'Under ₹299'],
              ].map(([key, label]) => (
                <button className={`tab-btn ${tab === key ? 'active' : ''}`} key={key} onClick={() => setTab(key)}>{label}</button>
              ))}
            </div>
            <ProductRow products={tabProducts} />
          </div>
        </section>
      )}

      {/* Gifts For Every Occasion */}
      <section className="section" style={{ background: 'rgba(224, 193, 169, 0.2)' }}>
        <div className="container">
          <SectionHead
            title="Gifts For Every Occasion"
            description="Every occasion deserves a special celebration — make someone's ordinary day extraordinary"
            action="/shop"
            actionLabel="Shop All Gifts"
          />
          <div className="occasion-grid">
            {occasions.map((item) => (
              <Link className="occasion-card" to={item.link} key={item.name}>
                <b>{item.name}</b>
                <span>{item.desc}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Why Preeti & You */}
      <section className="section" style={{ background: '#FFFFFF' }}>
        <div className="container">
          <SectionHead
            title="Why Preeti & You?"
            description="Because the best gifts aren't just given, they're felt — your happiness is our favourite gift!"
            action="/about"
            actionLabel="Our Story"
          />
          <div className="why-grid">
            {whyItems.map(({ icon: Icon, title, text }) => (
              <div className="value-card" key={title}>
                <span className="value-icon"><Icon size={19} /></span>
                <span><b>{title}</b><span>{text}</span></span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* All Products */}
      <section className="section" style={{ background: 'rgba(233, 219, 228, 0.35)' }}>
        <div className="container">
          <SectionHead title="Explore Our Collection" description="Curated gifts from Preeti & You" action="/shop" actionLabel="Shop All Gifts" />
          {loading && <div className="spinner" />}
          {!loading && products.length === 0 ? (
            <div className="empty-state" style={{ border: '1px solid var(--line)' }}>
              <Gift size={38} style={{ color: 'var(--primary)' }} />
              <h3 style={{ marginTop: 12 }}>Custom Gifts Ready to Order</h3>
              <p>Our online catalogue is being updated. DM ‘GIFT’ on WhatsApp to customize frames, hampers &amp; keepsakes with 2 design options.</p>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
                <a className="btn btn-primary" href="https://wa.me/917303757736?text=GIFT" target="_blank" rel="noreferrer">
                  <MessageCircle size={15} /> DM ‘GIFT’ on WhatsApp
                </a>
                <a className="btn btn-outline" href="https://www.instagram.com/preetiandyou" target="_blank" rel="noreferrer">
                  Follow @preetiandyou
                </a>
              </div>
            </div>
          ) : (
            <>
              <div className="product-grid">
                {products.slice(0, visible).map((product) => <ProductCard key={product.id} product={product} />)}
              </div>
              {visible < products.length && (
                <div className="text-center" style={{ marginTop: 28 }}>
                  <button className="btn btn-outline" onClick={() => setVisible((v) => v + 12)}>Load More Gifts</button>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* Let's Make Someone Smile CTA */}
      <section className="section-sm">
        <div className="container">
          <div className="smile-banner">
            <div>
              <span className="badge badge-dark" style={{ marginBottom: 12 }}>Delhi NCR, India · @preetiandyou</span>
              <h2>Let&apos;s Make Someone Smile!</h2>
              <p>Looking for a special gift or want to customize something unique? We would love to help you find the perfect gift.</p>
            </div>
            <div className="smile-actions">
              <Link className="btn btn-primary" to="/contact">Contact Us</Link>
              <a className="btn hero-btn-secondary" href="https://wa.me/917303757736?text=GIFT" target="_blank" rel="noreferrer">
                <MessageCircle size={15} /> WhatsApp Us
              </a>
              <a className="btn hero-btn-secondary" href="https://www.instagram.com/preetiandyou" target="_blank" rel="noreferrer">
                Follow Us on Instagram
              </a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
