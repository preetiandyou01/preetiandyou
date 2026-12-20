import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Download, Pause, Play, RotateCcw } from 'lucide-react';
import { useRun, first, photoList } from '../run';
import { duck } from '../sound';
import { downloadMemoryCard } from '../memoryCard';

// Stage 3 and 4: photos, memories, the letter, voice and video, the question, the finale.

const Next = ({ label = 'Continue', show = true, onClick }) => {
  const run = useRun();
  return show ? <button type="button" className="mo-next" onClick={onClick || run.next}>{label} ›</button> : null;
};

function Img({ src, alt = '', className }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) return <div className={`mo-photo-missing ${className || ''}`} aria-hidden="true">📷</div>;
  return <img className={className} src={src} alt={alt} decoding="async" onError={() => setBroken(true)} />;
}

// ---------- galleries ----------
export function Slides({ photos }) {
  const run = useRun();
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const touch = useRef(0);
  useEffect(() => {
    if (paused || photos.length < 2) return undefined;
    const t = setTimeout(() => setI((x) => (x + 1) % photos.length), 3800);
    return () => clearTimeout(t);
  }, [i, paused, photos.length]);
  const go = (d) => { run.sfx('whoosh'); setI((i + d + photos.length) % photos.length); };
  return (
    <div className="mo-slides" onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => { const dx = e.changedTouches[0].clientX - touch.current; if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1); }}>
      <div className="mo-slide" key={i}>
        <Img src={photos[i].url} />
        {photos[i].caption && <p className="mo-caption">{photos[i].caption}</p>}
      </div>
      {photos.length > 1 && (
        <>
          <button type="button" className="mo-arrow l" onClick={() => go(-1)} aria-label="Previous photo"><ChevronLeft /></button>
          <button type="button" className="mo-arrow r" onClick={() => go(1)} aria-label="Next photo"><ChevronRight /></button>
          <div className="mo-dots">
            {photos.map((_, k) => <span key={k} className={k === i ? 'on' : ''} />)}
            <button type="button" onClick={() => setPaused(!paused)} aria-label={paused ? 'Play' : 'Pause'}>{paused ? <Play size={12} /> : <Pause size={12} />}</button>
          </div>
        </>
      )}
    </div>
  );
}

function Polaroids({ photos, onEnd }) {
  const run = useRun();
  const [i, setI] = useState(0);
  const last = i >= photos.length - 1;
  return (
    <>
      <button type="button" className="mo-polaroids" onClick={() => { run.sfx('paper'); if (last) onEnd(); else setI(i + 1); }} aria-label={last ? 'Continue' : 'Next photo'}>
        {photos.slice(0, i + 1).map((p, n) => (
          <figure key={p.url + n} className={`mo-polaroid ${n === i ? 'top' : ''}`} style={{ '--r': `${((n * 37) % 13) - 6}deg` }}>
            <Img src={p.url} />
            <figcaption>{p.caption}</figcaption>
          </figure>
        ))}
      </button>
      <p className="mo-hint">{last ? 'That was the last one' : 'Tap the photo for the next one'} · {i + 1} / {photos.length}</p>
    </>
  );
}

function Flipbook({ photos }) {
  const run = useRun();
  const [page, setPage] = useState(0);
  return (
    <div className="mo-book">
      <div className="mo-pages">
        {photos.map((p, k) => (
          <button type="button" key={k} className={`mo-page ${k < page ? 'turned' : ''}`} style={{ zIndex: photos.length - k }}
            onClick={() => { if (k === page && page < photos.length - 1) { run.sfx('paper'); setPage(page + 1); } else if (k === page - 1) { run.sfx('paper'); setPage(page - 1); } }}>
            <Img src={p.url} />
            {p.caption && <span className="mo-caption">{p.caption}</span>}
          </button>
        ))}
      </div>
      <p className="mo-hint">Tap the page to turn it · {page + 1} / {photos.length}</p>
    </div>
  );
}

function Funny({ photos }) {
  const run = useRun();
  const [n, setN] = useState(1);
  const [zoom, setZoom] = useState(null);
  const STICKERS = ['😂', '🤪', '💀', '🙈', '😎', '🔥'];
  return (
    <>
      <div className="mo-funny">
        {photos.slice(0, n).map((p, k) => (
          <button type="button" key={k} className="mo-funny-item" style={{ '--r': `${((k * 53) % 15) - 7}deg` }} onClick={() => setZoom(k)}>
            <span className="tape" /><Img src={p.url} /><span className="sticker">{STICKERS[k % STICKERS.length]}</span>
            {p.caption && <small>{p.caption}</small>}
          </button>
        ))}
      </div>
      {n < photos.length && <button type="button" className="mo-tap" onClick={() => { run.sfx('pop'); setN(n + 1); }}>Next photo ({n}/{photos.length})</button>}
      {zoom !== null && <button type="button" className="mo-zoom" onClick={() => setZoom(null)}><Img src={photos[zoom].url} /></button>}
    </>
  );
}

export function Gallery({ variant = 'slides', title, skipFirst }) {
  const run = useRun();
  const photos = photoList(run.gift).slice(skipFirst ? 1 : 0);
  const [seen, setSeen] = useState(variant !== 'polaroid');
  return (
    <div className="mo-gallery">
      {title && <h2 className="mo-h2">{run.fill(title)}</h2>}
      {variant === 'slides' && <Slides photos={photos} />}
      {variant === 'polaroid' && <Polaroids photos={photos} onEnd={() => setSeen(true)} />}
      {variant === 'flipbook' && <Flipbook photos={photos} />}
      {variant === 'funny' && <Funny photos={photos} />}
      <Next show={seen || photos.length === 1} />
    </div>
  );
}

// ---------- timeline ----------
export function Timeline({ section, title, gold }) {
  const run = useRun();
  const items = run.gift.sections[section] || [];
  const [n, setN] = useState(1);
  return (
    <div className="mo-timeline-wrap">
      <h2 className="mo-h2">{title}</h2>
      <ol className={`mo-timeline ${gold ? 'gold' : ''}`}>
        {items.slice(0, n).map((x, i) => (
          <li key={i}>
            {x.when && <small>{x.when}</small>}
            <b>{x.title}</b>
            {x.text && <p>{x.text}</p>}
          </li>
        ))}
      </ol>
      {n < items.length ? <button type="button" className="mo-tap" onClick={() => { run.sfx('chime'); setN(n + 1); }}>Next memory ({n}/{items.length})</button> : <Next />}
    </div>
  );
}

// ---------- letter ----------
export function Letter({ variant = 'handwritten', title }) {
  const run = useRun();
  const text = String(run.gift.letter || '');
  const [open, setOpen] = useState(variant !== 'handwritten');
  const [shown, setShown] = useState(variant === 'typewriter' ? 0 : text.length);
  const typing = variant === 'typewriter' && shown < text.length;
  useEffect(() => {
    if (!typing) return undefined;
    const t = setTimeout(() => { setShown((s) => Math.min(text.length, s + 2)); if (shown % 12 === 0) run.sfx('tick'); }, 32);
    return () => clearTimeout(t);
  }, [typing, shown, text.length, run]);
  const body = text.slice(0, shown);
  if (!open) {
    return (
      <div className="mo-intro">
        <h2 className="mo-h2">{title || 'A letter for you'}</h2>
        <button type="button" className="mo-folded" onClick={() => { setOpen(true); run.sfx('paper'); }} aria-label="Unfold the letter"><span>💌</span></button>
        <p className="mo-hint">Tap to unfold</p>
      </div>
    );
  }
  return (
    <div className="mo-letter-wrap">
      <article className={`mo-letter ${variant}`} onClick={() => typing && setShown(text.length)}>
        {title && <p className="mo-letter-title">{title}</p>}
        <p className="mo-letter-to">Dear {first(run.gift.toName)},</p>
        {body.split(/\n+/).map((p, n) => <p key={n} style={variant === 'handwritten' ? { animationDelay: `${0.3 + n * 0.5}s` } : undefined}>{p}</p>)}
        {typing ? <span className="mo-caret" /> : <p className="mo-letter-from">— {run.gift.fromName}</p>}
      </article>
      {typing ? <p className="mo-hint">Tap the letter to show it all</p> : <Next />}
    </div>
  );
}

// ---------- voice and video ----------
export function Voice({ bare }) {
  const run = useRun();
  const audio = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  useEffect(() => () => duck(false), []);
  const toggle = () => {
    const a = audio.current;
    if (a.paused) { a.play(); duck(true); } else { a.pause(); duck(false); }
  };
  return (
    <div className="mo-intro">
      <p className="mo-kicker">A voice message from</p>
      <h2 className="mo-big">{first(run.gift.fromName)} 🎙️</h2>
      <button type="button" className={`mo-voice ${playing ? 'on' : ''}`} onClick={toggle} aria-label={playing ? 'Pause' : 'Play the voice message'}>
        {playing ? <Pause size={34} /> : <Play size={34} />}
      </button>
      <div className={`mo-wave ${playing ? 'on' : ''}`} aria-hidden="true">{Array.from({ length: 24 }, (_, i) => <span key={i} style={{ '--i': i }} />)}</div>
      <p className="mo-hint">{playing ? `${Math.floor(t)}s` : 'Tap to listen'}</p>
      <audio ref={audio} src={run.gift.voice.url} preload="auto" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
        onEnded={() => { setPlaying(false); duck(false); }} onTimeUpdate={(e) => setT(e.currentTarget.currentTime)} />
      {!bare && <Next />}
    </div>
  );
}

export function Video({ bare }) {
  const run = useRun();
  useEffect(() => () => duck(false), []);
  return (
    <div className="mo-intro">
      <p className="mo-kicker">A video from {first(run.gift.fromName)}</p>
      <video className="mo-video" src={run.gift.video.url} controls playsInline preload="metadata"
        onPlay={() => duck(true)} onPause={() => duck(false)} onEnded={() => duck(false)} />
      {!bare && <Next />}
    </div>
  );
}

// ---------- single notes ----------
export function Note({ section, title, big, envelope }) {
  const run = useRun();
  const text = run.gift.sections[section] || '';
  const [open, setOpen] = useState(!envelope);
  if (!open) {
    return (
      <div className="mo-intro">
        <h2 className="mo-h2">{title}</h2>
        <button type="button" className="mo-object" onClick={() => { setOpen(true); run.sfx('paper'); run.sfx('reveal', 0.2); }} aria-label="Open the envelope">
          <div className="mo-env"><span className="back" /><span className="flap" /><span className="seal">✉</span></div>
        </button>
        <p className="mo-hint">Tap to open</p>
      </div>
    );
  }
  return (
    <div className="mo-intro">
      <h2 className="mo-h2">{title}</h2>
      <div className={`mo-note ${big ? 'big' : ''}`}><p>{text}</p></div>
      <Next />
    </div>
  );
}

// ---------- the question ----------
export function Question({ yesLine, laterLine }) {
  const run = useRun();
  const { gift, def } = run;
  const [picked, setPicked] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const choose = async (value) => {
    setError('');
    if (!run.preview) {
      setSaving(true);
      try { await run.onAnswer(value); } catch (err) { setError(err.message); setSaving(false); return; }
      setSaving(false);
    }
    setPicked(value);
    if (value === 'yes') { run.sfx('tada'); run.sfx('boom', 0.3); run.fire(); setTimeout(run.fire, 700); }
    else run.sfx('chime');
  };
  if (picked) {
    return (
      <div className="mo-answered">
        <h2 className="mo-big mo-shine">{picked === 'yes' ? yesLine : laterLine}</h2>
        <p className="mo-sub">{run.preview ? 'Preview: answers are not saved. When they answer, you will see it on your preview link.' : `${first(gift.fromName)} will see your answer.`}</p>
        <Next />
      </div>
    );
  }
  return (
    <div className="mo-question">
      <p className="mo-kicker">{first(gift.fromName)} asks</p>
      <h2 className="mo-big mo-q-big">{gift.question || def.question?.default}</h2>
      <div className="mo-answers">
        {def.answers.map(([value, label]) => (
          <button type="button" key={value} className={value === 'yes' ? 'mo-yes mo-pulse' : 'mo-ghost'} disabled={saving} onClick={() => choose(value)}>{label}</button>
        ))}
      </div>
      {error && <p className="mo-error" role="alert">{error}</p>}
    </div>
  );
}

// ---------- finale ----------
export function Final({ line, sub }) {
  const run = useRun();
  const { gift } = run;
  const photos = photoList(gift);
  const photo = photos[photos.length - 1]?.url;
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    run.sfx('tada');
    run.fire();
    const t = setTimeout(run.fire, 1200);
    return () => clearTimeout(t);
  }, [run]);
  const download = async () => {
    setSaving(true);
    try { await downloadMemoryCard({ gift, line: run.fill(line), photo, theme: run.theme }); } finally { setSaving(false); }
  };
  return (
    <div className="mo-end">
      {photo && <div className="mo-final-photo"><Img src={photo} /></div>}
      <h2 className="mo-big mo-shine">{run.fill(line)}</h2>
      {sub && <p className="mo-sub">{run.fill(sub)}</p>}
      {gift.finalLine && <p className="mo-final-line">{gift.finalLine}</p>}
      <p className="mo-sign">— {gift.fromName}</p>
      <div className="mo-end-actions">
        <button type="button" className="mo-yes" onClick={download} disabled={saving}><Download size={16} /> {saving ? 'Making it…' : 'Save memory card'}</button>
        <button type="button" className="mo-ghost" onClick={run.replay}><RotateCcw size={16} /> Watch again</button>
      </div>
      <Link to="/digital-gifts" className="mo-made-cta">Make one for someone 💝</Link>
      <p className="mo-made">Made with love on <Link to="/">Preeti &amp; You</Link> · Turn your feelings into beautiful surprises</p>
    </div>
  );
}
