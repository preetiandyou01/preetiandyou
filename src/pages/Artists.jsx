import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, AtSign, ChevronLeft, ChevronRight, CheckCircle2, Heart, MapPin, Palette } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Seo, breadcrumbSchema } from '../lib/seo';
import { Breadcrumbs } from '../components/Common';
import { ArtistCrafts, ArtistCta, ArtistFaq, ArtistPerks, ArtistSteps } from '../components/ArtistBlocks';
import { publicArtists } from '../lib/artistApi';
import { ARTIST_PHOTOS } from '../data/artistPhotos';

// A sideways slider: arrows, dots, swipe, and an auto-slide that stops for good
// once the shopper touches it (and never runs for reduced-motion users).
function ArtistSlider({ children }) {
  const track = useRef(null);
  const [page, setPage] = useState(0);
  const [pages, setPages] = useState(1);
  const touched = useRef(false);
  const count = Array.isArray(children) ? children.flat().filter(Boolean).length : 1;

  const measure = useCallback(() => {
    const el = track.current;
    if (!el) return;
    const n = Math.max(1, Math.ceil((el.scrollWidth - 4) / el.clientWidth));
    setPages(n);
    setPage(Math.min(n - 1, Math.round(el.scrollLeft / el.clientWidth)));
  }, []);

  useEffect(() => {
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [measure, count]);

  const go = useCallback((dir) => {
    const el = track.current;
    if (!el) return;
    const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
    const atStart = el.scrollLeft <= 4;
    let left = el.scrollLeft + dir * el.clientWidth;
    if (dir > 0 && atEnd) left = 0;
    if (dir < 0 && atStart) left = el.scrollWidth;
    el.scrollTo({ left, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    if (pages < 2 || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const t = setInterval(() => { if (!touched.current && document.visibilityState === 'visible') go(1); }, 3500);
    return () => clearInterval(t);
  }, [pages, go]);

  const stop = () => { touched.current = true; };
  const jump = (i) => { stop(); track.current?.scrollTo({ left: i * track.current.clientWidth, behavior: 'smooth' }); };

  return (
    <div className="ar-slider" onPointerDown={stop} onWheel={stop}>
      {pages > 1 && (
        <button type="button" className="ar-slide-btn ar-slide-prev" aria-label="Previous artists" onClick={() => { stop(); go(-1); }}>
          <ChevronLeft size={20} />
        </button>
      )}
      <div className="ar-artists" ref={track} onScroll={measure}>{children}</div>
      {pages > 1 && (
        <button type="button" className="ar-slide-btn ar-slide-next" aria-label="Next artists" onClick={() => { stop(); go(1); }}>
          <ChevronRight size={20} />
        </button>
      )}
      {pages > 1 && (
        <div className="ar-slide-dots" role="tablist" aria-label="Artist pages">
          {Array.from({ length: pages }, (_, i) => (
            <button key={i} type="button" role="tab" aria-selected={i === page} aria-label={`Page ${i + 1}`}
              className={i === page ? 'active' : undefined} onClick={() => jump(i)} />
          ))}
        </div>
      )}
    </div>
  );
}

const titleCase = (s) => String(s || '').replace(/\b\p{L}/gu, (c) => c.toUpperCase());
const instaHandle = (v) => String(v || '').trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/\/.*$/, '');

/**
 * Approved artists (from the artist API) joined with their live products (artist-<slug> tag).
 * Artists with products come first.
 */
function useArtists(products) {
  const [approved, setApproved] = useState([]);
  useEffect(() => {
    let alive = true;
    publicArtists().then((list) => alive && setApproved(list)).catch(() => {});
    return () => { alive = false; };
  }, []);

  return useMemo(() => {
    const by = new Map();
    const get = (slug, name) => {
      if (!by.has(slug)) by.set(slug, { slug, name: name || slug, city: '', bio: '', instagram: '', count: 0, images: [] });
      return by.get(slug);
    };
    for (const a of approved) Object.assign(get(a.slug, a.storeName), { name: a.storeName || a.slug, city: a.city, bio: a.bio, instagram: a.instagram });
    for (const p of products) {
      const tag = (p.tags || []).find((t) => String(t).startsWith('artist-'));
      if (!tag) continue;
      const a = get(String(tag).slice(7), p.vendor);
      a.count += 1;
      if (p.images?.[0] && a.images.length < 1) a.images.push(p.images[0]);
    }
    return [...by.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }, [approved, products]);
}

function ArtistCard({ a }) {
  const handle = instaHandle(a.instagram);
  const bio = a.bio && a.bio.trim().length > 8 ? a.bio.trim() : 'Handmade gifts, made with love.';
  return (
    <div className="ar-artist">
      <span className="ar-artist-pics">
        {a.images[0] ? <img src={a.images[0]} alt="" loading="lazy" /> : <span className="ar-monogram">{a.name.trim().charAt(0).toUpperCase()}</span>}
      </span>
      <b>{a.name}</b>
      {a.city && <small className="ar-artist-city"><MapPin size={12} /> {titleCase(a.city)}, India</small>}
      <p className="ar-artist-bio">{bio}</p>
      {handle && (
        <a className="ar-artist-insta" href={`https://instagram.com/${handle}`} target="_blank" rel="noreferrer"><AtSign size={13} />{handle}</a>
      )}
      {a.count > 0 ? (
        <Link className="ar-artist-link" to={`/shop?search=${encodeURIComponent(a.name)}`}>View {a.count} product{a.count === 1 ? '' : 's'} <ArrowRight size={14} /></Link>
      ) : (
        <span className="ar-artist-soon">Products coming soon</span>
      )}
    </div>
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

      <ArtistCrafts />

      <section id="ar-artists" className="container ar-section" aria-labelledby="ar-all">
        <div className="ar-head">
          <span className="ar-eyebrow">Meet the makers</span>
          <h2 id="ar-all">All Artists</h2>
        </div>
        <ArtistSlider>
          {artists.map((a) => <ArtistCard key={a.slug} a={a} />)}
          <Link to="/artist" className="ar-artist ar-artist-you">
            <span className="ar-artist-pics"><img src={ARTIST_PHOTOS.studio} alt="" loading="lazy" /></span>
            <b>{artists.length ? 'Your name here' : 'Be our first featured artist'}</b>
            <p className="ar-artist-bio">Sketches, crochet, jewellery, paintings and more</p>
            <span className="ar-artist-link">Become an Artist <ArrowRight size={14} /></span>
          </Link>
        </ArtistSlider>
      </section>

      <ArtistPerks />
      <ArtistSteps />
      <ArtistFaq />
      <ArtistCta />
    </div>
  );
}
