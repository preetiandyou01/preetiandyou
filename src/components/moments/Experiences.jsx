import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import Fx from './Fx';
import { MOMENT_BY_KEY, celebrationYear, daysSince } from '../../data/moments';

// The eight digital gifts. Each is a short run of full-screen scenes the person taps through.
// `gift` comes from /api/moment (view). `preview` is true for the sender (answers are not saved).

const first = (name) => String(name || '').trim().split(/\s+/)[0];

function Stage({ theme, fx = 'none', palette, burst, step, total, onBack, children }) {
  return (
    <div className={`mo mo-${theme}`}>
      <Fx mode={fx} palette={palette} burst={burst} />
      {total > 1 && (
        <div className="mo-progress" aria-label={`Part ${step + 1} of ${total}`}>
          {Array.from({ length: total }, (_, i) => <span key={i} className={i <= step ? 'on' : ''} />)}
        </div>
      )}
      {step > 0 && onBack && (
        <button type="button" className="mo-back" onClick={onBack} aria-label="Go back"><ChevronLeft size={20} /></button>
      )}
      <div className="mo-scene" key={step}>{children}</div>
    </div>
  );
}

function Next({ children = 'Continue', onClick }) {
  return <button type="button" className="mo-next" onClick={onClick}>{children} <ChevronRight size={18} /></button>;
}

function Photo({ src, alt = '' }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) return <div className="mo-photo-missing" aria-hidden="true">📷</div>;
  return <img src={src} alt={alt} loading="eager" decoding="async" onError={() => setBroken(true)} />;
}

function PhotoReel({ photos, title, onDone }) {
  const [i, setI] = useState(0);
  if (!photos.length) return null;
  const last = i >= photos.length - 1;
  return (
    <div className="mo-reel">
      {title && <h2 className="mo-h2">{title}</h2>}
      <button type="button" className="mo-polaroids" onClick={() => (last ? onDone() : setI(i + 1))} aria-label={last ? 'Continue' : 'Next photo'}>
        {photos.slice(0, i + 1).map((src, n) => (
          <figure key={src + n} className={`mo-polaroid ${n === i ? 'top' : ''}`} style={{ '--r': `${((n * 37) % 13) - 6}deg` }}>
            <Photo src={src} />
          </figure>
        ))}
      </button>
      <p className="mo-hint">{last ? 'That was the last one' : 'Tap the photo for the next one'} · {i + 1} / {photos.length}</p>
      {last && <Next onClick={onDone} />}
    </div>
  );
}

function Letter({ text, from, to, onDone, title }) {
  const paras = String(text || '').split(/\n+/).filter(Boolean);
  return (
    <div className="mo-letter-wrap">
      <article className="mo-letter">
        {title && <p className="mo-letter-title">{title}</p>}
        <p className="mo-letter-to">Dear {first(to)},</p>
        {paras.map((p, n) => <p key={n} style={{ animationDelay: `${0.35 + n * 0.45}s` }}>{p}</p>)}
        <p className="mo-letter-from" style={{ animationDelay: `${0.5 + paras.length * 0.45}s` }}>— {from}</p>
      </article>
      {onDone && <Next onClick={onDone} />}
    </div>
  );
}

function TapReveal({ items, label, render, onDone }) {
  const [n, setN] = useState(1);
  const all = n >= items.length;
  return (
    <div className="mo-reveal">
      <h2 className="mo-h2">{label}</h2>
      <ol className="mo-reveal-list">
        {items.slice(0, n).map((item, i) => <li key={i}>{render(item, i)}</li>)}
      </ol>
      {all ? <Next onClick={onDone} /> : <button type="button" className="mo-tap" onClick={() => setN(n + 1)}>Tap for the next one ({n}/{items.length})</button>}
    </div>
  );
}

function Ending({ line, sub, from, onReplay }) {
  return (
    <div className="mo-end">
      <h2 className="mo-big">{line}</h2>
      {sub && <p className="mo-sub">{sub}</p>}
      <p className="mo-sign">— {from}</p>
      <div className="mo-end-actions">
        <button type="button" className="mo-ghost" onClick={onReplay}><RotateCcw size={16} /> Watch again</button>
        <Link to="/digital-gifts" className="mo-ghost">Make one for someone</Link>
      </div>
      <p className="mo-made">Made with love on <Link to="/">Preeti &amp; You</Link></p>
    </div>
  );
}

function Question({ gift, preview, onAnswer, yesLine, laterLine }) {
  const def = MOMENT_BY_KEY[gift.occasion];
  const [picked, setPicked] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const choose = async (value) => {
    setError('');
    if (preview) { setPicked(value); return; }
    setSaving(true);
    try {
      await onAnswer(value);
      setPicked(value);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };
  if (picked) {
    return (
      <div className="mo-answered">
        <h2 className="mo-big">{picked === 'yes' ? yesLine : laterLine}</h2>
        <p className="mo-sub">{preview ? 'Preview: answers are not saved. When they answer, you will see it on your preview link.' : `We let ${first(gift.fromName)} know.`}</p>
      </div>
    );
  }
  return (
    <div className="mo-question">
      <p className="mo-kicker">{first(gift.fromName)} asks</p>
      <h2 className="mo-big">{gift.question || def.fields.question?.default}</h2>
      <div className="mo-answers">
        {def.answers.map(([value, label]) => (
          <button type="button" key={value} className={value === 'yes' ? 'mo-yes' : 'mo-ghost'} disabled={saving} onClick={() => choose(value)}>{label}</button>
        ))}
      </div>
      {error && <p className="mo-error" role="alert">{error}</p>}
    </div>
  );
}

/** Runs a list of scenes; null scenes are skipped. */
function useRun(count) {
  const [step, setStep] = useState(0);
  const [burst, setBurst] = useState(0);
  return {
    step,
    burst,
    fire: () => setBurst((b) => b + 1),
    next: () => setStep((s) => Math.min(s + 1, count - 1)),
    back: () => setStep((s) => Math.max(0, s - 1)),
    replay: () => setStep(0),
  };
}

// ---------- New Year ----------
function Countdown({ onZero }) {
  const [n, setN] = useState(10);
  useEffect(() => {
    if (n === 0) { onZero(); return undefined; }
    const t = setTimeout(() => setN(n - 1), 750);
    return () => clearTimeout(t);
  }, [n, onZero]);
  return <div className="mo-count" key={n}>{n || '🎆'}</div>;
}

function NewYear({ gift }) {
  const year = celebrationYear(gift.opensAt);
  const scenes = [
    (r) => (
      <div className="mo-intro">
        <p className="mo-kicker">A New Year gift for</p>
        <h1 className="mo-name">{gift.toName}</h1>
        <p className="mo-sub">from {gift.fromName}</p>
        <button type="button" className="mo-yes" onClick={r.next}>Start the countdown</button>
      </div>
    ),
    (r) => <Countdown onZero={() => { r.fire(); r.next(); }} />,
    (r) => (
      <div className="mo-intro">
        <p className="mo-kicker">Happy New Year</p>
        <h1 className="mo-year">{year}</h1>
        <p className="mo-name mo-hand">{first(gift.toName)} ✨</p>
        <button type="button" className="mo-ghost" onClick={r.fire}>More fireworks!</button>
        <Next onClick={r.next} />
      </div>
    ),
    gift.photos.length ? (r) => <PhotoReel photos={gift.photos} title={`${year - 1}, in moments`} onDone={r.next} /> : null,
    gift.items.length ? (r) => (
      <TapReveal items={gift.items} label={`My wishes for you in ${year}`} onDone={r.next} render={(w) => <span className="mo-wish">✨ {w}</span>} />
    ) : null,
    (r) => <Letter text={gift.letter} from={gift.fromName} to={gift.toName} onDone={() => { r.fire(); r.next(); }} />,
    (r) => <Ending line={`Here's to ${year}.`} sub="Together." from={gift.fromName} onReplay={r.replay} />,
  ].filter(Boolean);
  return <Run theme="ny" fx={(s) => (s === 0 ? 'stars' : 'fireworks')} scenes={scenes} />;
}

// ---------- Birthday ----------
function Cake({ age, onOut }) {
  const count = age && age <= 10 ? age : 5;
  const [out, setOut] = useState([]);
  const blow = (i) => {
    if (out.includes(i)) return;
    const next = [...out, i];
    setOut(next);
    if (next.length === count) setTimeout(onOut, 500);
  };
  return (
    <div className="mo-cake-wrap">
      <p className="mo-kicker">Make a wish, then tap each flame</p>
      <div className="mo-cake">
        <div className="mo-candles">
          {Array.from({ length: count }, (_, i) => (
            <button type="button" key={i} className={`mo-candle ${out.includes(i) ? 'out' : ''}`} onClick={() => blow(i)} aria-label={`Blow out candle ${i + 1}`}>
              <span className="mo-flame" />
            </button>
          ))}
        </div>
        <div className="mo-cake-top">{age ? <b>{age}</b> : null}</div>
        <div className="mo-cake-body" />
      </div>
      <p className="mo-hint">{out.length} / {count} blown out</p>
    </div>
  );
}

function Birthday({ gift }) {
  const scenes = [
    (r) => (
      <div className="mo-intro">
        <p className="mo-kicker">A birthday gift for</p>
        <h1 className="mo-name">{gift.toName}</h1>
        <button type="button" className="mo-box" onClick={() => { r.fire(); setTimeout(r.next, 700); }} aria-label="Pull the bow to open the gift">
          <span className="mo-box-lid" /><span className="mo-box-bow">🎀</span><span className="mo-box-body" />
        </button>
        <p className="mo-hint">Pull the bow</p>
      </div>
    ),
    (r) => <Cake age={gift.age} onOut={() => { r.fire(); r.next(); }} />,
    (r) => (
      <div className="mo-intro">
        <h1 className="mo-big">Happy Birthday, {first(gift.toName)}! 🎉</h1>
        <button type="button" className="mo-ghost" onClick={r.fire}>More confetti</button>
        <Next onClick={r.next} />
      </div>
    ),
    gift.photos.length ? (r) => <PhotoReel photos={gift.photos} title="A few favourite moments" onDone={r.next} /> : null,
    (r) => <Letter text={gift.letter} from={gift.fromName} to={gift.toName} onDone={() => { r.fire(); r.next(); }} />,
    (r) => <Ending line="Happy birthday!" sub="Have the best year yet." from={gift.fromName} onReplay={r.replay} />,
  ].filter(Boolean);
  return <Run theme="bd" fx={() => 'confetti'} scenes={scenes} />;
}

// ---------- Girlfriend ----------
function Envelope({ to, onOpen }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mo-intro">
      <p className="mo-kicker">For</p>
      <h1 className="mo-name mo-hand">{to}</h1>
      <button type="button" className={`mo-envelope ${open ? 'open' : ''}`} onClick={() => { setOpen(true); setTimeout(onOpen, 900); }} aria-label="Open the envelope">
        <span className="mo-env-flap" /><span className="mo-env-seal">♥</span>
      </button>
      <p className="mo-hint">Tap the seal</p>
    </div>
  );
}

function Girlfriend({ gift }) {
  const scenes = [
    (r) => <Envelope to={gift.toName} onOpen={() => { r.fire(); r.next(); }} />,
    gift.items.length ? (r) => (
      <TapReveal items={gift.items} label="Reasons I love you" onDone={r.next} render={(x, i) => <span className="mo-card-reason"><small>#{i + 1}</small>{x}</span>} />
    ) : null,
    gift.photos.length ? (r) => <PhotoReel photos={gift.photos} title="Us" onDone={r.next} /> : null,
    (r) => <Letter text={gift.letter} from={gift.fromName} to={gift.toName} onDone={() => { r.fire(); r.next(); }} />,
    (r) => <Ending line={`I love you, ${first(gift.toName)}.`} from={gift.fromName} onReplay={r.replay} />,
  ].filter(Boolean);
  return <Run theme="gf" fx={() => 'hearts'} scenes={scenes} />;
}

// ---------- Best friend ----------
function FriendCard({ gift, onDone }) {
  const [stamped, setStamped] = useState(false);
  return (
    <div className="mo-intro">
      <div className="mo-idcard">
        <div className="mo-id-head">OFFICIAL BEST FRIEND CARD</div>
        <div className="mo-id-body">
          <div className="mo-id-photo"><Photo src={gift.photos[0]} alt={gift.toName} /></div>
          <dl>
            <dt>Name</dt><dd>{gift.toName}</dd>
            <dt>Issued by</dt><dd>{gift.fromName}</dd>
            <dt>Friends since</dt><dd>{gift.date ? new Date(`${gift.date}T00:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) : 'Forever ago'}</dd>
            <dt>Valid till</dt><dd>Forever</dd>
          </dl>
        </div>
        {stamped && <span className="mo-stamp">APPROVED</span>}
      </div>
      {stamped ? <Next onClick={onDone} /> : <button type="button" className="mo-yes" onClick={() => setStamped(true)}>Stamp it</button>}
    </div>
  );
}

function BestFriend({ gift }) {
  const scenes = [
    (r) => <FriendCard gift={gift} onDone={() => { r.fire(); r.next(); }} />,
    gift.items.length ? (r) => (
      <TapReveal items={gift.items} label="Things only we get" onDone={r.next} render={(x, i) => <span className="mo-sticky" style={{ '--r': `${(i % 2 ? 2 : -2)}deg` }}>{x}</span>} />
    ) : null,
    gift.photos.length > 1 ? (r) => <PhotoReel photos={gift.photos.slice(1)} title="The evidence" onDone={r.next} /> : null,
    (r) => <Letter text={gift.letter} from={gift.fromName} to={gift.toName} onDone={() => { r.fire(); r.next(); }} />,
    (r) => <Ending line="Best friends. Forever." sub="No returns, no refunds." from={gift.fromName} onReplay={r.replay} />,
  ].filter(Boolean);
  return <Run theme="bf" fx={() => 'confetti'} scenes={scenes} />;
}

// ---------- Anniversary ----------
function Together({ gift, onDone }) {
  const total = daysSince(gift.date);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (n >= total) return undefined;
    const t = setTimeout(() => setN(Math.min(total, n + Math.max(1, Math.ceil(total / 60)))), 25);
    return () => clearTimeout(t);
  }, [n, total]);
  const years = Math.floor(total / 365.25);
  return (
    <div className="mo-intro">
      <p className="mo-kicker">{gift.toName} &amp; {gift.fromName}</p>
      <h1 className="mo-days">{n.toLocaleString('en-IN')}</h1>
      <p className="mo-sub">days together{years >= 1 ? `, that's ${years} year${years > 1 ? 's' : ''} and counting` : ''}</p>
      {n >= total && <Next onClick={onDone} />}
    </div>
  );
}

function Anniversary({ gift }) {
  const scenes = [
    (r) => <Together gift={gift} onDone={r.next} />,
    gift.items.length ? (r) => (
      <TapReveal items={gift.items} label="Our story" onDone={r.next} render={(x) => {
        const [when, ...what] = x.split(/\s[–-]\s/);
        return <span className="mo-tl">{what.length ? <><small>{when}</small>{what.join(' – ')}</> : x}</span>;
      }} />
    ) : null,
    gift.photos.length ? (r) => <PhotoReel photos={gift.photos} title="Through the years" onDone={r.next} /> : null,
    (r) => <Letter text={gift.letter} from={gift.fromName} to={gift.toName} onDone={() => { r.fire(); r.next(); }} />,
    (r) => <Ending line="Happy anniversary." sub="Here's to all the days still to come." from={gift.fromName} onReplay={r.replay} />,
  ].filter(Boolean);
  return <Run theme="an" fx={(s) => (s === 0 ? 'stars' : 'fireworks')} palette="gold" scenes={scenes} />;
}

// ---------- Proposal ----------
function SlowLines({ lines, onDone }) {
  const [n, setN] = useState(1);
  return (
    <button type="button" className="mo-slow" onClick={() => (n < lines.length ? setN(n + 1) : onDone())}>
      {lines.slice(0, n).map((l, i) => <p key={i} className={i === 0 ? 'mo-name mo-hand' : 'mo-sub'}>{l}</p>)}
      <span className="mo-hint">Tap to continue</span>
    </button>
  );
}

function Proposal({ gift, preview, onAnswer }) {
  const scenes = [
    (r) => <SlowLines lines={[`${first(gift.toName)}…`, 'There is something I have wanted to tell you.', 'So I made you this.']} onDone={r.next} />,
    gift.photos.length ? (r) => <PhotoReel photos={gift.photos} onDone={r.next} /> : null,
    (r) => <Letter text={gift.letter} from={gift.fromName} to={gift.toName} onDone={r.next} />,
    (r) => (
      <Question gift={gift} preview={preview} onAnswer={async (v) => { await onAnswer(v); if (v === 'yes') r.fire(); }}
        yesLine="Yes! 💗" laterLine="Take your time. They will wait." />
    ),
  ].filter(Boolean);
  return <Run theme="pr" fx={(s, total) => (s === total - 1 ? 'hearts' : 'stars')} palette="hearts" scenes={scenes} />;
}

// ---------- Apology ----------
function Cloud({ onClear }) {
  const [taps, setTaps] = useState(0);
  const tap = () => {
    const t = taps + 1;
    setTaps(t);
    if (t >= 3) setTimeout(onClear, 600);
  };
  return (
    <div className="mo-intro">
      <button type="button" className="mo-cloud" style={{ '--s': 1 - taps * 0.25 }} onClick={tap} aria-label="Tap the cloud to clear it">☁️</button>
      <p className="mo-sub">{taps < 3 ? 'I know things feel grey right now. Tap the cloud to clear it.' : '☀️'}</p>
      <p className="mo-hint">{Math.max(0, 3 - taps)} more tap{3 - taps === 1 ? '' : 's'}</p>
    </div>
  );
}

function Apology({ gift, preview, onAnswer }) {
  const scenes = [
    (r) => <Cloud onClear={r.next} />,
    (r) => <Letter title="I'm sorry" text={gift.letter} from={gift.fromName} to={gift.toName} onDone={r.next} />,
    gift.photos.length ? (r) => <PhotoReel photos={gift.photos} title="Us, on better days" onDone={r.next} /> : null,
    (r) => (
      <Question gift={gift} preview={preview} onAnswer={async (v) => { await onAnswer(v); if (v === 'yes') r.fire(); }}
        yesLine="Thank you. 🤍" laterLine="That's okay. Take the time you need." />
    ),
  ].filter(Boolean);
  return <Run theme="ap" fx={(s) => (s === 0 ? 'rain' : 'none')} scenes={scenes} />;
}

// ---------- Photo puzzle ----------
function shuffled(n) {
  const a = Array.from({ length: n }, (_, i) => i);
  do {
    for (let i = a.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
  } while (a.every((x, i) => x === i));
  return a;
}

function Puzzle({ src, onSolved }) {
  const [tiles, setTiles] = useState(() => shuffled(9));
  const [pick, setPick] = useState(null);
  const [moves, setMoves] = useState(0);
  const solved = tiles.every((x, i) => x === i);
  const tap = (i) => {
    if (solved) return;
    if (pick === null) { setPick(i); return; }
    if (pick !== i) {
      const next = [...tiles];
      [next[pick], next[i]] = [next[i], next[pick]];
      setTiles(next);
      setMoves(moves + 1);
      if (next.every((x, k) => x === k)) setTimeout(onSolved, 900);
    }
    setPick(null);
  };
  return (
    <div className="mo-puzzle-wrap">
      <p className="mo-kicker">{solved ? 'Solved!' : 'Tap two pieces to swap them'}</p>
      <div className={`mo-puzzle ${solved ? 'solved' : ''}`}>
        {tiles.map((t, i) => (
          <button type="button" key={i} className={`mo-tile ${pick === i ? 'picked' : ''}`} onClick={() => tap(i)} aria-label={`Piece ${i + 1}`}
            style={{ backgroundImage: `url("${src}")`, backgroundPosition: `${(t % 3) * 50}% ${Math.floor(t / 3) * 50}%` }} />
        ))}
      </div>
      <p className="mo-hint">{moves} moves</p>
    </div>
  );
}

function PhotoPuzzle({ gift }) {
  const scenes = [
    (r) => (
      <div className="mo-intro">
        <p className="mo-kicker">A puzzle for</p>
        <h1 className="mo-name">{gift.toName}</h1>
        <p className="mo-sub">{first(gift.fromName)} hid a note inside this photo. Put it back together to read it.</p>
        <button type="button" className="mo-yes" onClick={r.next}>Start</button>
      </div>
    ),
    (r) => <Puzzle src={gift.photos[0]} onSolved={() => { r.fire(); r.next(); }} />,
    (r) => <Letter text={gift.letter} from={gift.fromName} to={gift.toName} onDone={r.next} />,
    gift.photos.length > 1 ? (r) => <PhotoReel photos={gift.photos.slice(1)} onDone={r.next} /> : null,
    (r) => <Ending line="You did it! 🧩" from={gift.fromName} onReplay={r.replay} />,
  ].filter(Boolean);
  return <Run theme="pz" fx={(s) => (s === 0 ? 'none' : 'confetti')} scenes={scenes} />;
}

function Run({ theme, fx, palette, scenes }) {
  const r = useRun(scenes.length);
  return (
    <Stage theme={theme} fx={fx(r.step, scenes.length)} palette={palette} burst={r.burst} step={r.step} total={scenes.length} onBack={r.back}>
      {scenes[r.step](r)}
    </Stage>
  );
}

const BY_OCCASION = {
  newyear: NewYear, birthday: Birthday, girlfriend: Girlfriend, bestfriend: BestFriend,
  anniversary: Anniversary, proposal: Proposal, apology: Apology, puzzle: PhotoPuzzle,
};

export default function Experience({ gift, preview = false, onAnswer = async () => {} }) {
  // Load every photo up front so scenes do not wait on the network.
  const photos = useMemo(() => gift.photos || [], [gift.photos]);
  useEffect(() => { photos.forEach((src) => { const img = new Image(); img.src = src; }); }, [photos]);
  const View = BY_OCCASION[gift.occasion] || NewYear;
  return <View gift={{ ...gift, photos, items: gift.items || [] }} preview={preview} onAnswer={onAnswer} />;
}

export { Stage };
