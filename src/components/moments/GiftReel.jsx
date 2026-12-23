import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { ChevronDown, Music2, PenLine, Play, Share2, X } from 'lucide-react';
import { demoGift } from '../../data/momentDemo';
import { MOMENT_PRICE, MUSIC } from '../../data/moments';
import { reelArt } from './reelArt';

// A digital gift as a short, silent, self-playing reel: a taste of its scenes, made in code
// from the gift's own art and sample words (no video to download, so it starts at once).

// The "you play with it" scene, by what the gift really has inside.
const PLAY = {
  birthday: ['🎈', 'Pop the balloons', 'A message hides in every one'],
  girlfriend: ['💌', 'Scratch to reveal', 'Your secret line is under the foil'],
  bestfriend: ['😂', 'Best friend quiz', 'How well do they really know you?'],
  anniversary: ['💞', 'Your story, step by step', 'Every moment that made you two'],
  proposal: ['💍', 'Open the ring box', 'Then you ask the question'],
  apology: ['🕊️', 'Say it properly', 'Your words, one gentle page at a time'],
  puzzle: ['🧩', 'Solve your photo', 'Finish the puzzle to unlock the secret'],
  newyear: ['🎆', 'Opens at midnight', 'Countdown, then fireworks'],
  valentine: ['💘', 'Little love quiz', 'Then secrets only you two know'],
  christmas: ['🎅', 'Santa has a parcel', 'With your wishes inside'],
  mothersday: ['🌷', 'Reasons you are the best', 'One card for each reason'],
  fathersday: ['🏆', 'Thank you, Papa', 'One card for each thank you'],
  rakhi: ['🎀', 'Sibling quiz', 'Who was the naughty one?'],
  friendshipday: ['🤝', 'Friendship quiz', 'And your funniest memories'],
  justbecause: ['🎁', 'Open the surprise', 'For no reason at all'],
};

// "Photos" in the reel are crops of our own gift art, never anyone's real pictures.
const SNAPS = [
  ['mothersday', '58% 92%', 'Chai for two'],
  ['friendshipday', '40% 88%', 'That picnic'],
  ['bestfriend', '45% 90%', 'Movie night'],
];
// Art with a dark sky in the middle, where the words go: these get light text.
const NIGHT = ['girlfriend', 'valentine', 'anniversary', 'christmas', 'newyear', 'proposal', 'fathersday'];
const snapUrl = (key) => `/images/gift-art/reel/${key}.webp`;

function Snaps() {
  return (
    <div className="gr-snaps">
      {SNAPS.map(([key, pos, cap]) => (
        <figure key={key}><i style={{ backgroundImage: `url("${snapUrl(key)}")`, backgroundPosition: pos }} /><figcaption>{cap}</figcaption></figure>
      ))}
    </div>
  );
}

function beatsFor(def) {
  const g = demoGift(def);
  const art = reelArt(def);
  const dark = NIGHT.includes(def.key);
  if (def.invite) {
    const w = (n) => `/images/wedding/${n}.webp`;
    const door = { backgroundImage: `url("${w('six/makhmal-closed')}")` };
    const names = [g.toName.split(' ')[0], g.fromName.split(' ')[0]];
    return [
      { id: 'doors', img: w('six/makhmal-open'), cap: 'The velvet curtains part…', body: <><div className="gr-door l" style={door} /><div className="gr-door r" style={door} /><div className="gr-names"><small>We're getting married</small><b>{names[0]}</b><em>weds</em><b>{names[1]}</b></div></> },
      { id: 'haldi', img: w('rajasthani/haldi'), cap: 'A page for every function', body: <div className="gr-top"><small>Celebrations</small><b>Haldi</b><span>Fri, 12 Feb · 11:00 am</span></div> },
      { id: 'sangeet', img: w('rajasthani/sangeet'), light: true, cap: 'Each guest sees only their functions', body: <div className="gr-top gr-top-low"><small>Celebrations</small><b>Sangeet</b><span>Sat, 13 Feb · 6:00 pm</span></div> },
      { id: 'mandap', img: w('rajasthani/wedding'), cap: 'Map and calendar in one tap', body: <div className="gr-top"><small>Celebrations</small><b>Shubh Vivah</b><span>Sun, 14 Feb · 7:30 pm</span></div> },
      { id: 'rsvp', img: w('rajasthani/dark'), light: true, cap: 'Guests reply, you see the count', body: <div className="gr-mid"><b className="gr-serif">Will you join us?</b><span className="gr-reply on">Yes, we will be there</span><span className="gr-reply">Sorry, cannot come</span></div> },
    ];
  }
  const [emoji, title, line] = PLAY[def.key] || ['🎁', def.inside[0], ''];
  return [
    { id: 'open', img: art, light: dark, cap: 'They open your link…', body: <div className="gr-top"><small>{def.scenes[0]?.kicker || 'A surprise for'}</small><b className="gr-hand">{g.toName}</b><span className="gr-tap">Tap to open</span></div> },
    { id: 'play', img: art, light: dark, dim: true, cap: 'They play, not just read', body: <div className="gr-mid"><span className="gr-emoji" aria-hidden="true">{emoji}</span><b>{title}</b><span>{line}</span></div> },
    { id: 'photos', img: art, light: dark, dim: true, cap: 'Your photos, your captions', body: <Snaps /> },
    { id: 'letter', img: art, light: dark, dim: true, cap: 'Your words, your voice', body: <div className="gr-letter">{g.letter.split('\n').slice(0, 2).map((x, i) => <p key={x} style={{ animationDelay: `${0.3 + i * 0.9}s` }}>{x}</p>)}<b>{g.fromName}</b></div> },
    { id: 'end', img: art, light: dark, cap: 'A moment they will keep', body: <><div className="gr-pop" aria-hidden="true">{Array.from({ length: 16 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 8) * 0.16}s`, background: ['#ffd36e', '#ff6f91', '#fff', '#8fd3f4'][i % 4] }} />)}</div><div className="gr-top"><small>Now make yours</small><b className="gr-hand">Your turn</b><span className="gr-tap">₹{MOMENT_PRICE} · free preview</span></div></> },
  ];
}

const stillWanted = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * One reel. Plays while it is on screen; tap the right or left side to move on or back.
 * `onDemo` opens the full demo, `onMake` (or a link) starts the form.
 */
export default function GiftReel({ def, onDemo, onMake, frame = false, active = true, children }) {
  const beats = beatsFor(def);
  const box = useRef(null);
  const [beat, setBeat] = useState(0);
  const [seen, setSeen] = useState(false);
  const [note, setNote] = useState('');
  const still = stillWanted();
  const run = active && seen && !still;
  const b = beats[beat];
  const go = (d) => setBeat((x) => (x + d + beats.length) % beats.length);

  useEffect(() => {
    if (!('IntersectionObserver' in window)) { setSeen(true); return undefined; } // eslint-disable-line react-hooks/set-state-in-effect
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.35 });
    io.observe(box.current);
    return () => io.disconnect();
  }, []);

  // Have the next picture ready before its turn.
  const nextImg = beats[(beat + 1) % beats.length].img;
  useEffect(() => { if (run) new Image().src = nextImg; }, [run, nextImg]);

  const share = async () => {
    const url = `${window.location.origin}/digital-gifts/${def.slug}`;
    try {
      if (navigator.share) await navigator.share({ title: def.title, url });
      else { await navigator.clipboard.writeText(url); setNote('Link copied'); setTimeout(() => setNote(''), 1800); }
    } catch { /* closed the share sheet */ }
  };
  const song = MUSIC.find((m) => m.id === def.music)?.name;

  return (
    <div ref={box} className={`gr ${frame ? 'gr-frame' : ''} ${run ? 'run' : 'hold'}`} aria-label={`${def.name} preview`} role="group">
      <div className={`gr-beat gr-b-${b.id} ${b.light ? 'light' : 'dark'} ${b.dim ? 'dim' : ''}`} key={`${beat}`}>
        <div className="gr-img" style={{ backgroundImage: `url("${b.img}")` }} />
        {b.body}
      </div>
      <button type="button" className="gr-nav prev" onClick={() => go(-1)} aria-label="Previous scene" />
      <button type="button" className="gr-nav next" onClick={() => go(1)} aria-label="Next scene" />
      <div className="gr-bars" aria-hidden="true">
        {beats.map((x, i) => <span key={x.id} className={i < beat ? 'done' : ''}>{i === beat && <i key={beat} onAnimationEnd={() => go(1)} />}</span>)}
      </div>
      <div className="gr-rail">
        <button type="button" onClick={() => onDemo(def)}><span><Play size={20} /></span>Watch</button>
        {onMake ? <button type="button" onClick={onMake}><span><PenLine size={20} /></span>Make</button>
          : <Link to={`/digital-gifts/${def.slug}`}><span><PenLine size={20} /></span>Make</Link>}
        <button type="button" onClick={share}><span><Share2 size={20} /></span>{note || 'Share'}</button>
      </div>
      <div className="gr-foot">
        <b>{def.name}</b>
        <p key={beat}>{b.cap}</p>
        {song && <small><Music2 size={12} /> {song}</small>}
        {children}
      </div>
    </div>
  );
}

/** Every gift as a full-screen feed: swipe up for the next one. */
export function ReelFeed({ list, start, onClose, onDemo, paused }) {
  const feed = useRef(null);
  const [hint, setHint] = useState(true);
  const [first] = useState(start);
  useEffect(() => {
    const el = feed.current;
    el.scrollTop = Math.max(0, list.findIndex((d) => d.key === first)) * el.clientHeight;
    el.focus({ preventScroll: true });
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [list, first]);
  useEffect(() => {
    if (paused) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [paused, onClose]);
  return createPortal(
    <div className="gr-feed-wrap" role="dialog" aria-modal="true" aria-label="Digital gift reels">
      <button type="button" className="gr-feed-x" onClick={onClose} aria-label="Close"><X size={22} /></button>
      <div className="gr-feed" ref={feed} tabIndex={-1} onScroll={() => hint && setHint(false)}>
        {list.map((def) => (
          <section key={def.key}>
            <GiftReel def={def} onDemo={onDemo} active={!paused}>
              <Link className="gr-make" to={`/digital-gifts/${def.slug}`}>Make this · ₹{MOMENT_PRICE}</Link>
            </GiftReel>
          </section>
        ))}
      </div>
      {hint && <span className="gr-hint" aria-hidden="true"><ChevronDown size={18} /> Swipe for more</span>}
    </div>,
    document.body,
  );
}
