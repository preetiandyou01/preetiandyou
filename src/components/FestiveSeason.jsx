import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Gift, PartyPopper, TreePine } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { giftLink } from '../data/giftFinder';

/*
 * Christmas & New Year decoration for the home page.
 *
 * It switches itself on and off by date, every year: from 1 December to the end
 * of 2 January (the visitor's local time). Outside that window nothing renders,
 * so no code needs removing after the season.
 *
 * To preview another date, open the site with ?festive=2027-01-03 (or any
 * YYYY-MM-DD). ?festive=off hides it.
 *
 * Everything decorative is aria-hidden with pointer-events: none, and all motion
 * stops under prefers-reduced-motion (see .fx-* rules in styles/festive.css).
 */

// Always-on chips to the two biggest festive picks.
const COLLECTIONS = [
  { to: '/collections/gift-hampers', label: '🎁 Gift hampers' },
  { to: '/collections/photo-frames', label: '🖼️ Photo frames' },
];

const FEATURED = [
  { handle: 'personalised-christmas-tree-pop-up-card', label: 'Christmas tree pop-up card' },
  { handle: 'photo-bauble-christmas-ornament-set', label: 'Photo bauble ornaments' },
];

function previewDate() {
  if (typeof window === 'undefined') return null;
  const value = new URLSearchParams(window.location.search).get('festive');
  if (!value) return null;
  if (value === 'off') return 'off';
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12) : null;
}

/** Season facts for a date, or null when the decoration should not show. */
function festiveSeason(date) {
  const month = date.getMonth();
  const day = date.getDate();
  const inDecember = month === 11;
  const earlyJanuary = month === 0 && day <= 2;
  if (!inDecember && !earlyJanuary) return null;
  const newYear = inDecember ? date.getFullYear() + 1 : date.getFullYear();
  return {
    newYear,
    target: new Date(newYear, 0, 1, 0, 0, 0),
    // Christmas leads until the 25th; after that the New Year takes over.
    phase: inDecember && day <= 25 ? 'christmas' : 'newyear',
  };
}

const startDate = () => {
  const preview = previewDate();
  return preview instanceof Date ? preview : new Date();
};

// Current time, ticking once a second (fixed in preview mode). Read on the first render,
// so the banner is there from the first paint and nothing shifts later.
function useNow() {
  const [now, setNow] = useState(startDate);
  useEffect(() => {
    if (previewDate()) return undefined;
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

function Countdown({ now, target }) {
  const ms = Math.max(0, target - now);
  const parts = [
    ['days', Math.floor(ms / 86400000)],
    ['hrs', Math.floor(ms / 3600000) % 24],
    ['min', Math.floor(ms / 60000) % 60],
    ['sec', Math.floor(ms / 1000) % 60],
  ];
  return (
    <div className="fx-count" role="timer" aria-label={`${parts[0][1]} days ${parts[1][1]} hours left`}>
      {parts.map(([label, n]) => (
        <span key={label}><b>{String(n).padStart(2, '0')}</b><small>{label}</small></span>
      ))}
    </div>
  );
}

// Gentle snow + gold sparkles across the top of the page. CSS-only animation.
export function FestiveSnow() {
  // The snow only needs the date, so it does not tick.
  const [now] = useState(startDate);
  const flakes = useMemo(() => Array.from({ length: 22 }, (_, i) => {
    const r = (n) => ((Math.sin((i + 1) * n) + 1) / 2); // stable pseudo-random, same every render
    return {
      left: `${(r(12.9) * 100).toFixed(1)}%`,
      size: `${(6 + r(78.2) * 8).toFixed(1)}px`,
      duration: `${(9 + r(37.7) * 9).toFixed(1)}s`,
      delay: `-${(r(4.1) * 18).toFixed(1)}s`,
      drift: `${(r(9.3) * 60 - 30).toFixed(0)}px`,
      gold: i % 4 === 0,
    };
  }), []);
  if (previewDate() === 'off' || !festiveSeason(now)) return null;
  return (
    <div className="fx-snow" aria-hidden="true">
      {flakes.map((f, i) => (
        <i
          key={i}
          className={f.gold ? 'fx-spark' : 'fx-flake'}
          style={{ left: f.left, '--s': f.size, '--d': f.duration, '--delay': f.delay, '--x': f.drift }}
        />
      ))}
    </div>
  );
}

export default function FestiveBanner() {
  const now = useNow();
  const { products } = useStore();
  const season = previewDate() !== 'off' ? festiveSeason(now) : null;
  if (!season) return null;

  const isNewYear = season.phase === 'newyear';
  const arrived = now >= season.target;
  // Only link products the store actually has, so a chip never leads to a 404.
  const featured = FEATURED.filter((f) => products.some((p) => p.handle === f.handle));

  return (
    <section className="fx-banner-wrap" aria-labelledby="fx-title">
      <div className="container">
        <div className="fx-banner">
          <ul className="fx-lights" aria-hidden="true">
            {Array.from({ length: 18 }, (_, i) => <li key={i} />)}
          </ul>
          <span className="fx-ornament fx-ornament-a" aria-hidden="true" />
          <span className="fx-ornament fx-ornament-b" aria-hidden="true" />

          <div className="fx-copy">
            <span className="fx-eyebrow">
              {isNewYear ? <PartyPopper size={15} aria-hidden="true" /> : <TreePine size={15} aria-hidden="true" />}
              {arrived ? `Happy New Year ${season.newYear}!` : isNewYear ? 'Merry Christmas & a happy New Year' : 'Merry Christmas from Preeti & You'}
            </span>
            <h2 id="fx-title">
              Christmas &amp; New Year <span>gifts</span>
            </h2>
            <p>Photo frames, hampers, photo ornaments and pop-up cards, personalised and wrapped for the season.</p>
            <div className="fx-cta">
              <Link className="btn btn-primary" to={giftLink(isNewYear ? 'new-year' : 'christmas')}>
                {isNewYear ? 'New Year gifts' : 'Christmas gifts'} <ArrowRight size={15} />
              </Link>
              <Link className="btn btn-glass" to="/build-your-hamper">Build a festive hamper <Gift size={15} /></Link>
            </div>
            <div className="fx-chips">
              {COLLECTIONS.map((c) => <Link key={c.to} to={c.to}>{c.label}</Link>)}
              {featured.map((f) => <Link key={f.handle} to={`/products/${f.handle}`}>{f.label}</Link>)}
            </div>
          </div>

          <div className="fx-side">
            {arrived ? (
              <p className="fx-hny">Cheers to {season.newYear}!</p>
            ) : (
              <>
                <small>Countdown to {season.newYear}</small>
                <Countdown now={now} target={season.target} />
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
