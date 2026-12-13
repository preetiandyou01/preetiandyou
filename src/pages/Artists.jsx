import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, BadgeIndianRupee, Brush, Camera, CheckCircle2, Gem, HandHeart, Heart, Mail, Palette,
  PenTool, Scissors, ShieldCheck, Sparkles, Store, Upload, UserPlus,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Seo, breadcrumbSchema } from '../lib/seo';
import { Breadcrumbs } from '../components/Common';
import { ARTIST_PHOTOS } from '../data/artistPhotos';
import '../styles/artists.css';

const CRAFTS = [
  { name: 'Portrait Sketches', note: 'Pencil, charcoal & colour', icon: PenTool, image: ARTIST_PHOTOS.sketch, link: '/shop?category=portrait-sketches' },
  { name: 'Crochet & Knits', note: 'Flowers, toys & keepsakes', icon: Scissors, image: ARTIST_PHOTOS.knit, link: '/shop?search=crochet' },
  { name: 'Handmade Jewellery', note: 'Resin, beads & silver', icon: Gem, image: ARTIST_PHOTOS.jewel, link: '/shop?category=jewellery-accessories' },
  { name: 'Paintings & Art', note: 'Canvas, mandala & lippan', icon: Brush, image: ARTIST_PHOTOS.brushes, link: '/shop?search=painting' },
  { name: 'Textiles & Décor', note: 'Woven, stitched & painted', icon: Palette, image: ARTIST_PHOTOS.weave, link: '/shop?search=handmade' },
];

const PERKS = [
  { icon: UserPlus, title: 'Free to join', text: 'No sign-up fee and no monthly fee. You pay only a small commission when something sells.' },
  { icon: Store, title: 'Your own name on every product', text: 'Your store name shows on your products, so buyers know who made them.' },
  { icon: BadgeIndianRupee, title: 'Payouts on UPI', text: 'Every sale and payout is listed in your dashboard. Your earning comes to your UPI ID.' },
  { icon: Camera, title: 'We help you shine', text: 'Our team checks every listing so your photos and details look their best on the site.' },
  { icon: HandHeart, title: 'Buyers who love handmade', text: 'Our shoppers come looking for personal, made-with-love gifts like yours.' },
  { icon: ShieldCheck, title: 'You stay in control', text: 'Change price and stock any time. Edit or pause your products from your dashboard.' },
];

const STEPS = [
  { icon: UserPlus, title: 'Create an account', text: 'Sign up or log in with your Preeti & You account.' },
  { icon: Mail, title: 'Send the artist form', text: 'Tell us your store name, city, Instagram and UPI ID.' },
  { icon: Upload, title: 'Upload your products', text: 'Once approved, add photos, price and stock. Each product goes live after a quick check.' },
  { icon: BadgeIndianRupee, title: 'Sell & earn', text: 'Track orders and earnings in your dashboard and get paid on UPI.' },
];

const FAQS = [
  ['Who can join?', 'Any maker in India who creates handmade or personalised gifts: sketch artists, crochet makers, jewellery makers, painters, card makers and more.'],
  ['How much does it cost?', 'Joining and listing are free. We keep a small commission on each sale; you see the exact rate and your earning for every order in the dashboard.'],
  ['How long does approval take?', 'Our team usually reviews new artist forms within 2–3 working days. You can check the status any time on your artist page.'],
  ['Can I sell custom or made-to-order pieces?', 'Yes. Write the size, material, personalisation options and making time in the product description.'],
];

/** Artists with live products, found from the artist-<slug> tag and the product's vendor name. */
function useArtists(products) {
  return useMemo(() => {
    const by = new Map();
    for (const p of products) {
      const tag = (p.tags || []).find((t) => String(t).startsWith('artist-'));
      if (!tag) continue;
      const slug = String(tag).slice(7);
      const a = by.get(slug) || { slug, name: p.vendor || slug, count: 0, images: [] };
      a.count += 1;
      if (p.images?.[0] && a.images.length < 3) a.images.push(p.images[0]);
      by.set(slug, a);
    }
    return [...by.values()].sort((a, b) => b.count - a.count);
  }, [products]);
}

export function ArtistCta({ title = 'Ready to share your art with India?', text = 'Join our artist family today. It is free, and our team will help you every step of the way.' }) {
  return (
    <section className="ar-cta">
      <Sparkles className="ar-cta-spark" size={28} aria-hidden="true" />
      <h2>{title}</h2>
      <p>{text}</p>
      <div className="ar-actions ar-actions-center">
        <Link className="btn btn-primary btn-lg" to="/artist">Become an Artist <ArrowRight size={16} /></Link>
        <a className="btn ar-btn-ghost btn-lg" href="https://wa.me/917303757736?text=Hi%2C%20I%20want%20to%20sell%20my%20art%20on%20Preeti%20%26%20You" target="_blank" rel="noreferrer">Ask on WhatsApp</a>
      </div>
    </section>
  );
}

export default function Artists() {
  const { products } = useStore();
  const artists = useArtists(products);

  return (
    <div className="ar-page">
      <Seo
        title="Our Artists · Become an Artist"
        description="Meet the artists behind Preeti & You and join our artist family. Sell your handmade sketches, crochet, jewellery, paintings and personalised gifts across India."
        path="/artists"
        schema={breadcrumbSchema([{ name: 'Home', path: '/' }, { name: 'Our Artists', path: '/artists' }])}
      />
      <div className="container"><Breadcrumbs items={[{ label: 'Our Artists' }]} /></div>

      <header className="container ar-hero">
        <div className="ar-hero-copy">
          <span className="ar-kicker"><Heart size={14} /> Made by hand, given with love</span>
          <h1>Our Dream <em>Artist</em> Family</h1>
          <p>
            Behind every Preeti &amp; You gift is a maker who pours their heart into it. Sketch artists, crochet makers,
            jewellery designers and painters from across India create with us, and we are always looking for new talent.
          </p>
          <div className="ar-actions">
            <Link className="btn btn-primary btn-lg" to="/artist">Become an Artist <ArrowRight size={16} /></Link>
            <a className="btn ar-btn-ghost btn-lg" href="#ar-artists">Meet the artists</a>
          </div>
          <ul className="ar-ticks">
            <li><CheckCircle2 size={15} /> Free to join</li>
            <li><CheckCircle2 size={15} /> Your name on your products</li>
            <li><CheckCircle2 size={15} /> Payouts on UPI</li>
          </ul>
        </div>
        <div className="ar-hero-art" aria-hidden="true">
          <img className="ar-hero-main" src={ARTIST_PHOTOS.hero} alt="" width="560" height="640" />
          <img className="ar-hero-side ar-hero-side-1" src={ARTIST_PHOTOS.sketch} alt="" loading="lazy" />
          <img className="ar-hero-side ar-hero-side-2" src={ARTIST_PHOTOS.knit} alt="" loading="lazy" />
          <span className="ar-hero-badge"><Palette size={16} /> Handmade in India</span>
        </div>
      </header>

      <section className="container ar-section" aria-labelledby="ar-crafts">
        <div className="ar-head">
          <span className="ar-eyebrow">What our artists make</span>
          <h2 id="ar-crafts">Crafts we love</h2>
        </div>
        <div className="ar-crafts">
          {CRAFTS.map(({ name, note, icon: Icon, image, link }) => (
            <Link key={name} to={link} className="ar-craft">
              <img src={image} alt={name} loading="lazy" />
              <span className="ar-craft-body"><Icon size={16} /><b>{name}</b><small>{note}</small></span>
            </Link>
          ))}
        </div>
      </section>

      <section id="ar-artists" className="container ar-section" aria-labelledby="ar-all">
        <div className="ar-head">
          <span className="ar-eyebrow">Meet the makers</span>
          <h2 id="ar-all">All Artists</h2>
        </div>
        <div className="ar-artists">
          {artists.map((a) => (
            <Link key={a.slug} to={`/shop?search=${encodeURIComponent(a.name)}`} className="ar-artist">
              <span className="ar-artist-pics">
                {a.images.length ? a.images.map((src) => <img key={src} src={src} alt="" loading="lazy" />) : <Palette size={32} />}
              </span>
              <b>{a.name}</b>
              <small>{a.count} handmade product{a.count === 1 ? '' : 's'}</small>
              <span className="ar-artist-link">View their work <ArrowRight size={14} /></span>
            </Link>
          ))}
          <Link to="/artist" className="ar-artist ar-artist-you">
            <span className="ar-artist-pics"><img src={ARTIST_PHOTOS.studio} alt="" loading="lazy" /></span>
            <b>{artists.length ? 'Your name here' : 'Be our first featured artist'}</b>
            <small>Sketches, crochet, jewellery, paintings and more</small>
            <span className="ar-artist-link">Become an Artist <ArrowRight size={14} /></span>
          </Link>
        </div>
      </section>

      <section className="ar-band">
        <div className="container ar-section">
          <div className="ar-head">
            <span className="ar-eyebrow">Why sell with Preeti &amp; You</span>
            <h2>Made for makers</h2>
          </div>
          <div className="ar-perks">
            {PERKS.map(({ icon: Icon, title, text }) => (
              <div key={title} className="ar-perk"><span><Icon size={20} /></span><b>{title}</b><p>{text}</p></div>
            ))}
          </div>
        </div>
      </section>

      <section className="container ar-section" aria-labelledby="ar-how">
        <div className="ar-head">
          <span className="ar-eyebrow">4 simple steps</span>
          <h2 id="ar-how">How it works</h2>
        </div>
        <ol className="ar-steps">
          {STEPS.map(({ icon: Icon, title, text }, i) => (
            <li key={title}><span className="ar-step-num">{i + 1}</span><Icon size={20} /><b>{title}</b><p>{text}</p></li>
          ))}
        </ol>
      </section>

      <section className="container ar-section ar-faq" aria-labelledby="ar-faq">
        <div className="ar-head">
          <span className="ar-eyebrow">Good to know</span>
          <h2 id="ar-faq">Questions artists ask</h2>
        </div>
        {FAQS.map(([q, a]) => (
          <details key={q}><summary>{q}</summary><p>{a}</p></details>
        ))}
      </section>

      <div className="container"><ArtistCta /></div>
    </div>
  );
}
