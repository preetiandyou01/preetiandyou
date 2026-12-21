import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Play, X } from 'lucide-react';
import '../styles/recent-work.css';

/*
 * "Our recent work": photos and short clips of real orders. One strip per
 * set: frames (the default), jewellery, hampers and packing.
 * Photos: public/images/recent-work/ (900px, metadata stripped).
 * Clips: public/videos/recent-work/ (480px H.264, no sound, up to 12s, with a .jpg poster).
 */
const PHOTOS = [
  ['sunflower-birthday', 'Sunflower birthday collage'],
  ['couple-today-tomorrows', 'Couple frame with a love note'],
  ['mumma', 'MUMMA family collage'],
  ['friends-forever', 'Friends forever group frame'],
  ['bhawana-floral', 'Floral name frame'],
  ['couple-desires', 'Couple memories collage'],
  ['black-white-grid', 'Black & white photo grid'],
  ['riyansh-riya', 'Anniversary collage with names'],
  ['maa-and-baby', 'Maa and baby frame'],
  ['chaos-and-love', 'Besties black & white frame'],
  ['sisters', 'Sisters collage'],
  ['bloom-facing-the-sun', 'Single portrait with flowers'],
  ['seven-lifetimes', 'Couple promise collage'],
  ['colour-memories', 'Colour memories collage'],
  ['little-sunshine', 'Baby Krishna frame'],
].map(([id, title]) => ({ id, title, src: `/images/recent-work/${id}.jpg` }));

const CLIPS = [
  ['family-collage-frame', 'Family collage frame'],
  ['frames-collection', 'A batch ready to pack'],
  ['couple-frame-in-hand', 'Couple frame, up close'],
  ['bhawana-sunset', 'Floral name frame at sunset'],
  ['frames-row', 'Fresh off the print table'],
  ['couple-memories-in-hand', 'Couple memories collage'],
  ['photo-grid-pearls', 'Photo grid, finished'],
  ['couple-frame-sunset', 'Love note frame at sunset'],
  ['frames-wall', 'Frames laid out for delivery'],
  ['bhawana-in-hand', 'Name frame in hand'],
  ['friends-forever-closeup', 'Friends forever, up close'],
  ['family-frame-unboxing', 'Family frame, unboxed'],
].map(([id, title]) => clip(id, title));

function clip(id, title) {
  return { id, title, video: `/videos/recent-work/${id}.mp4`, src: `/videos/recent-work/${id}.jpg` };
}
const photo = (id, title) => ({ id, title, src: `/images/recent-work/${id}.jpg` });

// A clip after every photo or two, so the strip moves as soon as it is seen.
function mix(photos, clips) {
  const out = [];
  for (let p = 0, c = 0; p < photos.length || c < clips.length;) {
    if (c < clips.length) out.push(clips[c++]);
    if (p < photos.length) out.push(photos[p++]);
    if (p < photos.length && p % 3 === 0) out.push(photos[p++]);
  }
  return out;
}

const SETS = {
  frames: {
    kicker: 'made for real customers',
    title: <>Our <span className="fr-accent">Recent Work</span></>,
    text: 'Frames we designed and printed for our customers. Yours could be next.',
    items: mix(PHOTOS, CLIPS),
  },
  jewellery: {
    kicker: 'real pieces, real packing',
    title: <>Jewellery, <span className="fr-accent">Up Close</span></>,
    text: 'Every piece comes on our Preeti & You gift card, ready to give. Shot by us, not stock photos.',
    items: mix([
      photo('jw-hand-chain-card', 'Hand chain on our gift card'),
      photo('jw-bow-set-card', 'Bow pendant and earrings'),
      photo('jw-green-pendant-card', 'Green stone pendant'),
      photo('jw-heart-pendant-card', 'Heart pendant'),
      photo('jw-charm-hand-chain-card', 'Charm hand chain'),
      photo('jw-bow-pendant-card', 'Bow pendant, ready to gift'),
      photo('jw-heart-chain-card', 'Heart chain'),
    ], [
      clip('jw-cherry-set', 'Cherry earrings set'),
      clip('jw-green-heart', 'Green heart pendant'),
      clip('jw-butterfly-set', 'Butterfly necklace set'),
      clip('jw-bangle', 'Rose gold bangle'),
      clip('jw-hand-chain', 'Hand chain, up close'),
      clip('jw-bow-set', 'Bow necklace set'),
      clip('jw-clover-pendant', 'Clover pendant'),
      clip('jw-necklace-set', 'Necklace and earrings set'),
    ]),
  },
  hampers: {
    kicker: 'opened on camera',
    title: <>Hampers <span className="fr-accent">We Packed</span></>,
    text: 'Real hampers for real birthdays: chocolates, jewellery, a photo and a card, all in one box.',
    items: [
      clip('hp-birthday-reveal', 'Happy Birthday hamper'),
      clip('hp-chocolate-box', 'Golden chocolate hamper'),
      clip('hp-birthday-open', 'Chocolates, bracelet and a photo'),
      clip('hp-gift-box', 'Gift box, packed with love'),
      clip('pk-packing-timelapse', 'One order, packed by hand'),
    ],
  },
  packing: {
    kicker: 'packed by hand',
    title: <>How We <span className="fr-accent">Pack Your Gift</span></>,
    text: 'Box, tissue, the little extras and a red ribbon. Every order is packed by hand, gift-ready.',
    items: [
      clip('pk-packing-timelapse', 'One order, packed in 14 seconds'),
      clip('pk-ribbon', 'Tied with a red ribbon'),
      clip('pk-scrunchie', 'Little extras inside'),
      clip('pk-wrapped', 'Wrapped and ready'),
      clip('pk-panda-wrap', 'Gift wrap, done'),
    ],
  },
};

/* Muted looping clip that only plays while it is on screen. */
function Clip({ item }) {
  const ref = useRef(null);
  useEffect(() => {
    const node = ref.current;
    if (!node || !('IntersectionObserver' in window)) return undefined;
    node.muted = true;
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) node.play().catch(() => {});
      else node.pause();
    }, { threshold: 0.5 });
    io.observe(node);
    return () => io.disconnect();
  }, []);
  return <video ref={ref} src={item.video} poster={item.src} muted loop playsInline preload="none" aria-label={item.title} />;
}

export default function RecentWork({ compact = false, set = 'frames' }) {
  const { kicker, title, text, items: WORK } = SETS[set] || SETS.frames;
  // The home page links to #rw-title (the frames strip).
  const titleId = `rw-title${set === 'frames' ? '' : `-${set}`}${compact ? '-pdp' : ''}`;
  const rowRef = useRef(null);
  const [open, setOpen] = useState(-1);

  useEffect(() => {
    if (open < 0) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(-1);
      if (e.key === 'ArrowRight') setOpen((i) => (i + 1) % WORK.length);
      if (e.key === 'ArrowLeft') setOpen((i) => (i - 1 + WORK.length) % WORK.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, WORK.length]);

  const scroll = (dir) => rowRef.current?.scrollBy({ left: dir * rowRef.current.clientWidth * 0.8, behavior: 'smooth' });
  const item = WORK[open];

  return (
    <section className={`rw ${compact ? 'rw-compact' : 'fr-section'}`} aria-labelledby={titleId}>
      <div className={compact ? '' : 'container'}>
        <div className="rw-head">
          <div>
            {!compact && <span className="rw-kicker">{kicker}</span>}
            <h2 id={titleId}>{title}</h2>
            <p>{text}</p>
          </div>
          <div className="rw-arrows">
            <button type="button" onClick={() => scroll(-1)} aria-label="Previous"><ChevronLeft size={19} /></button>
            <button type="button" onClick={() => scroll(1)} aria-label="More"><ChevronRight size={19} /></button>
          </div>
        </div>
        <ul className="rw-row" ref={rowRef}>
          {WORK.map((w, i) => (
            <li key={w.id}>
              <button type="button" className={`rw-card ${w.video ? 'rw-card-video' : ''}`} onClick={() => setOpen(i)} aria-label={`${w.video ? 'Play' : 'View larger'}: ${w.title}`}>
                {w.video ? <Clip item={w} /> : <img src={w.src} alt={w.title} loading="lazy" />}
                {w.video && <i className="rw-play" aria-hidden="true"><Play size={14} fill="currentColor" /></i>}
                <span>{w.title}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      {item && (
        <div className="rw-light" role="dialog" aria-modal="true" aria-label={item.title} onClick={() => setOpen(-1)}>
          <button type="button" className="rw-close" onClick={() => setOpen(-1)} aria-label="Close"><X size={22} /></button>
          <button type="button" className="rw-nav rw-prev" onClick={(e) => { e.stopPropagation(); setOpen((open - 1 + WORK.length) % WORK.length); }} aria-label="Previous"><ChevronLeft size={26} /></button>
          <figure onClick={(e) => e.stopPropagation()}>
            {item.video
              ? <video key={item.id} src={item.video} poster={item.src} autoPlay muted loop playsInline controls />
              : <img src={item.src} alt={item.title} />}
            <figcaption>{item.title}</figcaption>
          </figure>
          <button type="button" className="rw-nav rw-next" onClick={(e) => { e.stopPropagation(); setOpen((open + 1) % WORK.length); }} aria-label="Next"><ChevronRight size={26} /></button>
        </div>
      )}
    </section>
  );
}
