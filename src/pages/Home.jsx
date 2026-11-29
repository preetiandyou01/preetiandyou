import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Truck, RefreshCcw, ShieldCheck, Headphones } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import ProductCard from '../components/ProductCard';
import ProductRow from '../components/ProductRow';
import { SectionHead } from '../components/Common';

const heroSlides = [
  {
    image: '/images/homepage/herobanner/hero-1.png',
    eyebrow: 'The New Season Edit',
    title: <>Style that <em>speaks</em><br />for itself.</>,
    sub: 'Fresh silhouettes, expressive prints and everyday comfort. Your next favourite outfit is one click away.',
    offers: [['EXTRA 20% OFF', 'On everything'], ['FREE DELIVERY', 'Above ₹499'], ['NEW100', '₹100 off your first order']],
    cta: 'Shop New Arrivals',
    link: '/shop?section=new-arrivals',
  },
  {
    image: '/images/homepage/herobanner/hero-2.png',
    eyebrow: 'Party Wear Edit',
    title: <>Dress up.<br /><em>Stand out.</em></>,
    sub: 'Statement dresses, co-ord sets and sparkling details made for the moments that matter.',
    offers: [['TRENDING NOW', 'Party wear'], ['20% OFF', 'On all styles'], ['EASY RETURNS', 'Within 14 days']],
    cta: 'Explore Party Wear',
    link: '/shop?category=dresses',
  },
  {
    image: '/images/homepage/herobanner/hero-3.png',
    eyebrow: 'Everyday Essentials',
    title: <>Cool basics.<br /><em>Better prices.</em></>,
    sub: 'Washed tees, statement graphics and easy layers. Built for your everyday rotation.',
    offers: [['FROM ₹499', 'Everyday picks'], ['NEW100', 'First order offer'], ['SECURE CHECKOUT', 'Shop confidently']],
    cta: 'Shop All Products',
    link: '/shop',
  },
];

const categoryTiles = [
  { name: 'T-Shirts', label: 'Everyday essentials', image: '/images/homepage/category/tshirt.png', link: '/shop?category=all-t-shirts' },
  { name: 'Dresses', label: 'Statement styles', image: '/images/homepage/category/dresses.png', link: '/shop?category=dresses' },
  { name: 'Co-ord Sets', label: 'Matching moments', image: '/images/homepage/category/co-ord-set.png', link: '/shop?category=co-ord-sets' },
  { name: 'Denim', label: 'Cool classics', image: '/images/homepage/category/DENIM.png', link: '/shop?category=jeans' },
  { name: 'Long Skirts', label: 'Flowy favourites', image: '/images/homepage/category/dresses.png', link: '/shop?category=long-skirts' },
  { name: 'Shirts', label: 'Polished looks', image: '/images/homepage/category/shirts.png', link: '/shop?category=all-shirts' },
  { name: 'Trousers', label: 'Easy fits', image: '/images/homepage/category/trouser.png', link: '/shop?category=trousers' },
  { name: 'Accessories', label: 'Finishing touches', image: '/images/homepage/category/chain-1.png', link: '/shop?category=accessories' },
];

const discountTiles = [
  { image: '/images/homepage/discounts/20-off.png', label: '20% Off', link: '/shop?sort=discount' },
  { image: '/images/homepage/discounts/30-acc.png', label: '30% Off Accessories', link: '/shop?category=accessories' },
  { image: '/images/homepage/discounts/Buy1Get1.png', label: 'Buy 1 Get 1', link: '/shop?sort=discount' },
  { image: '/images/homepage/discounts/diwali-offer.png', label: 'Festive Offers', link: '/shop?sort=discount' },
];

const values = [
  { icon: <Truck size={19} />, title: 'Free Delivery', text: 'On all orders above ₹499' },
  { icon: <RefreshCcw size={19} />, title: 'Easy Exchange', text: 'Hassle-free within 14 days' },
  { icon: <ShieldCheck size={19} />, title: 'Secure Payments', text: 'Powered by Shopify Payments' },
  { icon: <Headphones size={19} />, title: '24/7 Support', text: 'We are always here to help' },
];

function inSection(product, section) {
  const sections = `${product.homepageSection || ''} ${(product.tags || []).join(' ')}`.toLowerCase();
  return sections.includes(section.toLowerCase());
}

export default function Home() {
  const { products, loading } = useStore();
  const [slide, setSlide] = useState(0);
  const [tab, setTab] = useState('new-arrivals');
  const [visible, setVisible] = useState(12);

  useEffect(() => {
    const timer = setInterval(() => setSlide((prev) => (prev + 1) % heroSlides.length), 6000);
    return () => clearInterval(timer);
  }, []);

  const grouped = useMemo(() => ({
    'new-arrivals': products.filter((p) => inSection(p, 'new_arrivals')),
    trending: products.filter((p) => p.isTrending || inSection(p, 'trending')),
    best: products.filter((p) => inSection(p, 'best_sellers') || inSection(p, 'best_deals')),
  }), [products]);

  const tabProducts = (grouped[tab]?.length ? grouped[tab] : products).slice(0, 12);
  const sectionProducts = (section) => {
    const list = products.filter((p) => inSection(p, section));
    return list.length ? list : products.slice(0, 10);
  };

  const current = heroSlides[slide];

  return (
    <>
      {/* Hero */}
      <section className="hero">
        {heroSlides.map((item, index) => (
          <div
            key={item.image}
            className={`hero-slide ${index === slide ? 'active' : ''}`}
            style={{ backgroundImage: `url("${item.image}")` }}
          />
        ))}
        <div className="hero-overlay" />
        <div className="container hero-content">
          <span className="hero-eyebrow">✦ {current.eyebrow}</span>
          <h1 className="hero-title">{current.title}</h1>
          <p className="hero-sub">{current.sub}</p>
          <div className="hero-offers">
            {current.offers.map(([bold, text]) => (
              <span className="hero-chip" key={bold}><b>{bold}</b> · {text}</span>
            ))}
          </div>
          <div className="hero-actions">
            <Link className="btn btn-primary" to={current.link}>{current.cta} →</Link>
            <Link className="btn hero-btn-secondary" to="/shop?sort=discount">Shop the Deals</Link>
          </div>
        </div>
        <button className="hero-arrow prev" onClick={() => setSlide((slide + heroSlides.length - 1) % heroSlides.length)} aria-label="Previous slide"><ChevronLeft /></button>
        <button className="hero-arrow next" onClick={() => setSlide((slide + 1) % heroSlides.length)} aria-label="Next slide"><ChevronRight /></button>
        <div className="hero-dots">
          {heroSlides.map((_, index) => (
            <button key={index} className={`hero-dot ${index === slide ? 'active' : ''}`} onClick={() => setSlide(index)} aria-label={`Slide ${index + 1}`} />
          ))}
        </div>
      </section>

      {/* Promo strip */}
      <div className="promo-strip">
        <div className="container promo-strip-inner">
          <span>✨ <b>NEW100</b> — Flat ₹100 off your first order</span>
          <span className="hide-md">|</span>
          <span className="hide-md">Free delivery above <b>₹499</b></span>
          <span className="hide-md">|</span>
          <span>Easy returns within <b>14 days</b></span>
        </div>
      </div>

      {/* Offer banner slider */}
      <section className="section-sm">
        <div className="container">
          <div className="offer-slider">
            <Link to="/shop?sort=discount"><img src="/images/homepage/offer-slider-wrap.png" alt="preetiandyou offers" /></Link>
          </div>
        </div>
      </section>

      {/* Featured collections */}
      <section className="section">
        <div className="container">
          <SectionHead title="Featured Collections" description="The pieces everyone is loving right now" action="/shop" actionLabel="Shop All" />
          <div className="tabs" style={{ marginBottom: 22 }}>
            {[['new-arrivals', 'New Arrivals'], ['trending', 'Trending Now'], ['best', 'Best Sellers']].map(([key, label]) => (
              <button className={`tab-btn ${tab === key ? 'active' : ''}`} key={key} onClick={() => setTab(key)}>{label}</button>
            ))}
          </div>
          <ProductRow products={tabProducts} />
        </div>
      </section>

      {/* Shop by category */}
      <section className="section" style={{ background: '#fff' }}>
        <div className="container">
          <SectionHead title="Shop by Category" description="Find your next favourite, whatever your mood" action="/categories" actionLabel="All Categories" />
          <div className="cat-grid">
            {categoryTiles.map((cat) => (
              <Link className="cat-card" to={cat.link} key={cat.name}>
                <img src={cat.image} alt={cat.name} loading="lazy" />
                <span className="cat-label">{cat.name}<small>{cat.label}</small></span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Value props */}
      <section className="section-sm">
        <div className="container value-grid">
          {values.map((value) => (
            <div className="value-card" key={value.title}>
              <span className="value-icon">{value.icon}</span>
              <span><b>{value.title}</b><span>{value.text}</span></span>
            </div>
          ))}
        </div>
      </section>

      {/* Full width banner */}
      <section className="section-sm">
        <div className="container">
          <div className="banner-img">
            <Link to="/shop?sort=discount"><img src="/images/homepage/offer-slider-wrap.png" alt="preetiandyou special offer" loading="lazy" /></Link>
          </div>
        </div>
      </section>

      {/* Section rows */}
      <section className="section">
        <div className="container">
          <SectionHead title="Accessories you don't want to miss!" description="The little extras that change everything" action="/shop?category=accessories" />
          <ProductRow products={sectionProducts('accessories')} />
        </div>
      </section>

      <section className="section" style={{ background: '#fff' }}>
        <div className="container">
          <SectionHead title="Deal of the Week" description="A limited-time favourite at a price you'll love" action="/shop?sort=discount" />
          <ProductRow products={sectionProducts('deal_of_week')} />
        </div>
      </section>

      <section className="section">
        <div className="container">
          <SectionHead title="Trending Casual Wear" description="Off-duty looks that never miss" action="/shop?category=all-t-shirts" />
          <ProductRow products={sectionProducts('trending_casual')} />
        </div>
      </section>

      <section className="section" style={{ background: '#fff' }}>
        <div className="container">
          <SectionHead title="Trending Party Wear" description="Made for your next big night out" action="/shop?category=party-wear-tops" />
          <ProductRow products={sectionProducts('trending_party')} />
        </div>
      </section>

      <section className="section">
        <div className="container">
          <SectionHead title="Trending Dresses" description="From brunch to the after-party" action="/shop?category=dresses" />
          <ProductRow products={sectionProducts('trending_dresses')} />
        </div>
      </section>

      {/* Discount tiles */}
      <section className="section-sm">
        <div className="container">
          <div className="discount-grid">
            {discountTiles.map((tile) => (
              <Link className="discount-tile" to={tile.link} key={tile.label}>
                <img src={tile.image} alt={tile.label} loading="lazy" />
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* All products */}
      <section className="section" style={{ background: '#fff' }}>
        <div className="container">
          <SectionHead title="All Products" description="Explore the complete preetiandyou collection" />
          {loading && <div className="spinner" />}
          <div className="product-grid">
            {products.slice(0, visible).map((product) => <ProductCard key={product.id} product={product} />)}
          </div>
          {visible < products.length && (
            <div className="text-center" style={{ marginTop: 28 }}>
              <button className="btn btn-outline" onClick={() => setVisible((v) => v + 12)}>Load More Products</button>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
