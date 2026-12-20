import { useEffect, useRef, useState } from 'react';
import { Lightbulb, Mic, RotateCcw } from 'lucide-react';
import { useRun, first, photoList } from '../run';
import { daysSince } from '../../../data/moments';

// Stage 2: things to tap, pop, scratch, flip, drag and solve.

const Next = ({ label = 'Continue', show = true }) => {
  const run = useRun();
  return show ? <button type="button" className="mo-next" onClick={run.next}>{label} ›</button> : null;
};

// ---------- balloons ----------
const BALLOON_COLORS = ['#ff4d6d', '#ffd166', '#06d6a0', '#4cc9f0', '#c77dff', '#ff9f1c', '#f72585', '#80ed99'];
export function Balloons({ section, title }) {
  const run = useRun();
  const items = run.gift.sections[section] || [];
  const [popped, setPopped] = useState([]);
  const [shown, setShown] = useState(null);
  const pop = (i) => {
    if (popped.includes(i)) return;
    run.sfx('pop');
    setPopped([...popped, i]);
    setShown(i);
    if (popped.length + 1 === items.length) setTimeout(() => { run.sfx('tada'); run.fire(); }, 400);
  };
  return (
    <div className="mo-balloons-wrap">
      <h2 className="mo-h2">{title}</h2>
      <p className="mo-hint">Each balloon hides a message · {popped.length}/{items.length}</p>
      <div className="mo-balloons">
        {items.map((_, i) => (
          <button type="button" key={i} className={`mo-balloon ${popped.includes(i) ? 'popped' : ''}`} onClick={() => pop(i)}
            style={{ '--c': BALLOON_COLORS[i % BALLOON_COLORS.length], '--d': `${(i % 4) * 0.6}s`, '--x': `${((i * 41) % 9) - 4}px` }} aria-label={`Pop balloon ${i + 1}`}>
            <span className="b" /><span className="s" />
          </button>
        ))}
      </div>
      <div className="mo-balloon-msg" key={shown}>{shown !== null ? items[shown] : 'Tap a balloon!'}</div>
      <Next show={popped.length > 0} label={popped.length === items.length ? 'Continue' : 'Skip the rest'} />
    </div>
  );
}

// ---------- 3D cake ----------
export function Cake() {
  const run = useRun();
  const age = run.gift.age;
  const count = age && age <= 9 ? age : 5;
  const [out, setOut] = useState([]);
  const [listening, setListening] = useState(false);
  const stopMic = useRef(null);
  const done = out.length === count;

  useEffect(() => () => stopMic.current?.(), []);

  const blow = (list) => {
    const next = [...new Set([...out, ...list])];
    setOut(next);
    run.sfx('blow');
    if (next.length === count) {
      stopMic.current?.();
      setTimeout(() => { run.sfx('tada'); run.fire(); }, 400);
    }
  };
  // Optional: blow into the microphone. Loud air on the mic puts out the candles.
  const useMic = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const AC = window.AudioContext || window.webkitAudioContext;
      const ac = new AC();
      const an = ac.createAnalyser();
      an.fftSize = 512;
      ac.createMediaStreamSource(stream).connect(an);
      const data = new Uint8Array(an.fftSize);
      let raf = 0;
      let lit = Array.from({ length: count }, (_, i) => i).filter((i) => !out.includes(i));
      setListening(true);
      const tick = () => {
        an.getByteTimeDomainData(data);
        let peak = 0;
        for (const v of data) peak = Math.max(peak, Math.abs(v - 128));
        if (peak > 60 && lit.length) {
          const take = lit.slice(0, Math.max(1, Math.ceil(lit.length / 2)));
          lit = lit.slice(take.length);
          blow(take);
        }
        raf = requestAnimationFrame(tick);
      };
      tick();
      stopMic.current = () => { cancelAnimationFrame(raf); stream.getTracks().forEach((t) => t.stop()); ac.close(); setListening(false); stopMic.current = null; };
    } catch {
      setListening(false);
    }
  };

  return (
    <div className="mo-cake-wrap">
      <p className="mo-kicker">{done ? 'Your wish is on its way ✨' : 'Make a wish, then blow out the candles'}</p>
      <div className="mo-cake3d">
        <div className="mo-candles">
          {Array.from({ length: count }, (_, i) => (
            <button type="button" key={i} className={`mo-candle ${out.includes(i) ? 'out' : ''}`} onClick={() => !out.includes(i) && blow([i])} aria-label={`Blow out candle ${i + 1}`}>
              <span className="mo-flame" /><span className="smoke" />
            </button>
          ))}
        </div>
        <div className="tier top"><span className="drip" />{age ? <b>{age}</b> : null}</div>
        <div className="tier bottom"><span className="drip" /></div>
        <div className="plate" />
      </div>
      {!done && (
        <div className="mo-row">
          <span className="mo-hint">Tap each flame · {out.length}/{count}</span>
          {!listening && navigator.mediaDevices?.getUserMedia && <button type="button" className="mo-ghost mo-sm" onClick={useMic}><Mic size={15} /> Blow into the mic</button>}
          {listening && <span className="mo-hint">🎤 Listening… blow!</span>}
        </div>
      )}
      {done && <h2 className="mo-big mo-shine">Happy Birthday, {first(run.gift.toName)}! 🎉</h2>}
      <Next show={done} />
    </div>
  );
}

// ---------- quiz ----------
export function Quiz({ section, title }) {
  const run = useRun();
  const qs = run.gift.sections[section] || [];
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState(null);
  const [score, setScore] = useState(0);
  const q = qs[i];
  if (!q) {
    return (
      <div className="mo-intro">
        <h2 className="mo-big">{score} / {qs.length}</h2>
        <p className="mo-sub">{score === qs.length ? 'Perfect score! 🏆' : score >= qs.length / 2 ? 'Not bad at all! 😄' : 'We need to spend more time together 😜'}</p>
        <Next />
      </div>
    );
  }
  const choose = (k) => {
    if (picked !== null) return;
    setPicked(k);
    const right = k === q.answer;
    run.sfx(right ? 'correct' : 'wrong');
    if (right) { setScore(score + 1); run.fire(); }
  };
  return (
    <div className="mo-quiz">
      <p className="mo-kicker">{run.fill(title)} {first(run.gift.toName)}? · {i + 1}/{qs.length}</p>
      <h2 className="mo-h2 mo-q">{q.q}</h2>
      <div className="mo-options">
        {q.options.map((o, k) => (
          <button type="button" key={k} onClick={() => choose(k)}
            className={`mo-option ${picked === null ? '' : k === q.answer ? 'right' : k === picked ? 'wrong' : 'dim'}`}>{o}</button>
        ))}
      </div>
      {picked !== null && (
        <>
          <p className="mo-reveal-note">{picked === q.answer ? '✅ Correct!' : `❌ It was "${q.options[q.answer]}"`}{q.reveal ? ` ${q.reveal}` : ''}</p>
          <button type="button" className="mo-next" onClick={() => { setI(i + 1); setPicked(null); }}>{i + 1 < qs.length ? 'Next question' : 'See my score'} ›</button>
        </>
      )}
    </div>
  );
}

// ---------- scratch card ----------
export function Scratch({ section, title }) {
  const run = useRun();
  const text = run.gift.sections[section] || '';
  const photos = photoList(run.gift);
  const photo = photos[photos.length - 1]?.url || photos[0]?.url;
  const canvas = useRef(null);
  const [done, setDone] = useState(false);
  const last = useRef(0);
  const checked = useRef(0);
  const prev = useRef(null);

  useEffect(() => {
    const c = canvas.current;
    const ctx = c.getContext('2d');
    const r = c.getBoundingClientRect();
    c.width = r.width;
    c.height = r.height;
    const g = ctx.createLinearGradient(0, 0, r.width, r.height);
    g.addColorStop(0, '#c9c9d6');
    g.addColorStop(0.5, '#f1f1f6');
    g.addColorStop(1, '#a9a9bb');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, r.width, r.height);
    ctx.fillStyle = '#6b6b80';
    ctx.font = '600 20px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✨ Scratch here ✨', r.width / 2, r.height / 2);
  }, []);

  const scratch = (e) => {
    if (done) return;
    if (e.type === 'pointermove' && e.buttons === 0 && e.pointerType === 'mouse') { prev.current = null; return; }
    const c = canvas.current;
    const r = c.getBoundingClientRect();
    const ctx = c.getContext('2d');
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineCap = 'round';
    ctx.lineWidth = 52;
    ctx.beginPath();
    // A stroke from the last point, so a fast swipe clears a line, not dots.
    const from = e.type === 'pointerdown' || !prev.current ? { x, y } : prev.current;
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(x + 0.01, y);
    ctx.stroke();
    prev.current = e.type === 'pointerup' ? null : { x, y };
    const now = Date.now();
    if (now - last.current > 90) { run.sfx('scratch'); last.current = now; }
    if (now - checked.current > 250 || e.type === 'pointerup') {
      checked.current = now;
      const data = ctx.getImageData(0, 0, c.width, c.height).data;
      let clear = 0;
      for (let k = 3; k < data.length; k += 64) if (data[k] === 0) clear += 1;
      if (clear / (data.length / 64) > 0.5) { setDone(true); run.sfx('reveal'); run.fire(); }
    }
  };

  return (
    <div className="mo-scratch-wrap">
      <h2 className="mo-h2">{title}</h2>
      <div className="mo-scratch">
        <div className="under" style={photo ? { backgroundImage: `url("${photo}")` } : undefined}>
          <p>{text}</p>
        </div>
        <canvas ref={canvas} className={done ? 'gone' : ''} onPointerDown={scratch} onPointerMove={scratch} onPointerUp={scratch} style={{ touchAction: 'none' }} />
      </div>
      <p className="mo-hint">{done ? 'Revealed! 💫' : 'Use your finger to scratch'}</p>
      <Next show={done} />
    </div>
  );
}

// ---------- flip cards ----------
export function Cards({ section, title, label }) {
  const run = useRun();
  const items = run.gift.sections[section] || [];
  const [flipped, setFlipped] = useState([]);
  const flip = (i) => {
    if (flipped.includes(i)) return;
    run.sfx('paper');
    setFlipped((list) => (list.includes(i) ? list : [...list, i]));
    if (flipped.length + 1 === items.length) setTimeout(() => { run.sfx('chime'); run.fire(); }, 500);
  };
  return (
    <div className="mo-cards-wrap">
      <h2 className="mo-h2">{title}</h2>
      <p className="mo-hint">Tap each card to flip it</p>
      <div className={`mo-cards n${Math.min(items.length, 6)}`}>
        {items.map((x, i) => (
          <button type="button" key={i} className={`mo-flip ${flipped.includes(i) ? 'on' : ''}`} onClick={() => flip(i)} style={{ '--i': i }}>
            <span className="front"><small>{label}</small><b>#{i + 1}</b></span>
            <span className="back">{x}</span>
          </button>
        ))}
      </div>
      <Next show={flipped.length > 0} label={flipped.length === items.length ? 'Continue' : 'Skip'} />
    </div>
  );
}

// ---------- secret messages ----------
export function Secrets({ section, title, icon = '💗' }) {
  const run = useRun();
  const items = run.gift.sections[section] || [];
  const [opened, setOpened] = useState([]);
  const [shown, setShown] = useState(null);
  const open = (i) => {
    run.sfx(opened.includes(i) ? 'tap' : 'sparkle');
    if (!opened.includes(i)) setOpened([...opened, i]);
    setShown(i);
  };
  return (
    <div className="mo-secrets-wrap">
      <h2 className="mo-h2">{title}</h2>
      <p className="mo-hint">{opened.length}/{items.length} found</p>
      <div className="mo-secrets">
        {items.map((_, i) => (
          <button type="button" key={i} className={`mo-secret ${opened.includes(i) ? 'seen' : ''}`} style={{ '--i': i }} onClick={() => open(i)} aria-label={`Secret ${i + 1}`}>{icon}</button>
        ))}
      </div>
      {shown !== null && (
        <div className="mo-secret-card" key={shown} role="dialog">
          <p>{items[shown]}</p>
          <button type="button" className="mo-ghost mo-sm" onClick={() => setShown(null)}>Close</button>
        </div>
      )}
      <Next show={opened.length > 0} label={opened.length === items.length ? 'Continue' : 'Skip the rest'} />
    </div>
  );
}

// ---------- lists: wishes, rules, moments ----------
export function List({ section, title, numbered, sticky, sparkle }) {
  const run = useRun();
  const items = run.gift.sections[section] || [];
  const [n, setN] = useState(1);
  const more = () => { run.sfx(sparkle ? 'sparkle' : 'paper'); setN(n + 1); };
  return (
    <div className="mo-reveal">
      <h2 className="mo-h2">{run.fill(title)}</h2>
      <ol className={`mo-reveal-list ${sticky ? 'sticky' : ''} ${numbered ? 'numbered' : ''}`}>
        {items.slice(0, n).map((item, i) => (
          <li key={i} style={{ '--r': `${i % 2 ? 2 : -2}deg` }}>{numbered && <b>Rule {i + 1}</b>}{sparkle && '✨ '}{item}</li>
        ))}
      </ol>
      {n < items.length ? <button type="button" className="mo-tap" onClick={more}>Tap for the next one ({n}/{items.length})</button> : <Next />}
    </div>
  );
}

// ---------- counter ----------
export function Counter({ label, detailed }) {
  const run = useRun();
  const total = daysSince(run.gift.date);
  const [n, setN] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (n >= total) return undefined;
    const t = setTimeout(() => { setN(Math.min(total, n + Math.max(1, Math.ceil(total / 50)))); if (n % 5 === 0) run.sfx('tick'); }, 28);
    return () => clearTimeout(t);
  }, [n, total, run]);
  useEffect(() => {
    if (!detailed) return undefined;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [detailed]);
  const since = new Date(`${run.gift.date}T00:00:00`);
  const ms = now - since.getTime();
  const years = Math.floor(total / 365.25);
  const parts = [[years, 'years'], [Math.floor((total % 365.25) / 30.44), 'months'], [Math.floor(total % 30.44), 'days'], [Math.floor(ms / 3600000) % 24, 'hours'], [Math.floor(ms / 60000) % 60, 'min'], [Math.floor(ms / 1000) % 60, 'sec']];
  return (
    <div className="mo-intro">
      <p className="mo-kicker">{run.gift.toName} &amp; {run.gift.fromName}</p>
      <h1 className="mo-days">{n.toLocaleString('en-IN')}</h1>
      <p className="mo-sub">days {label}</p>
      {detailed && n >= total && (
        <div className="mo-clock">{parts.map(([v, l]) => <span key={l}><b>{v}</b><small>{l}</small></span>)}</div>
      )}
      <Next show={n >= total} />
    </div>
  );
}

// ---------- certificate ----------
export function Certificate({ title }) {
  const run = useRun();
  const { gift } = run;
  const [sealed, setSealed] = useState(false);
  const since = gift.date ? new Date(`${gift.date}T00:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) : '';
  return (
    <div className="mo-intro">
      <div className="mo-cert">
        <small>PREETIANDYOU.COM</small>
        <h2>{title}</h2>
        <p>This certifies that</p>
        <b className="mo-hand">{gift.toName}</b>
        <p>is officially the best friend of <b>{gift.fromName}</b>{since ? `, since ${since}` : ''}. Valid forever. No returns.</p>
        {sealed && <span className="mo-seal">✔ APPROVED</span>}
      </div>
      {sealed ? <Next /> : <button type="button" className="mo-yes" onClick={() => { setSealed(true); run.sfx('snap'); run.sfx('tada', 0.2); run.fire(); }}>Stamp it</button>}
    </div>
  );
}

// ---------- gift box (surprise / Christmas gift) ----------
export function GiftBox({ section, title, photoReveal }) {
  const run = useRun();
  const text = section ? run.gift.sections[section] : '';
  const photos = photoList(run.gift);
  const photo = photoReveal ? photos[photos.length - 1]?.url : '';
  const [open, setOpen] = useState(false);
  return (
    <div className="mo-intro">
      <h2 className="mo-h2">{title}</h2>
      {!open ? (
        <button type="button" className="mo-object" onClick={() => { setOpen(true); run.sfx('whoosh'); run.sfx('reveal', 0.3); run.fire(); }} aria-label="Open the gift">
          <div className="mo-gbox shake"><span className="glow" /><span className="lid"><span className="bow">🎀</span></span><span className="box" /><span className="ribbon" /></div>
        </button>
      ) : (
        <div className="mo-surprise">
          <span className="rays" />
          {photo && <img src={photo} alt="" />}
          {text && <p>{text}</p>}
          {!photo && !text && <p>🎁</p>}
        </div>
      )}
      {!open ? <p className="mo-hint">Tap the box</p> : <Next />}
    </div>
  );
}

// ---------- rose ----------
export function Rose() {
  const run = useRun();
  const [bloom, setBloom] = useState(false);
  return (
    <div className="mo-intro">
      <button type="button" className={`mo-rose ${bloom ? 'open' : ''}`} onClick={() => { setBloom(true); run.sfx('sparkle'); run.fire(); }} aria-label="Let the rose bloom">
        {Array.from({ length: 10 }, (_, i) => <span key={i} style={{ '--i': i }} />)}<b /><i className="stem" />
      </button>
      <p className="mo-sub">{bloom ? `A rose for you, ${first(run.gift.toName)} 🌹` : 'Tap the bud'}</p>
      <Next show={bloom} />
    </div>
  );
}

// ---------- Santa ----------
export function Santa() {
  const run = useRun();
  const [dropped, setDropped] = useState(false);
  useEffect(() => {
    run.sfx('sparkle', 0.5);
    const t = setTimeout(() => setDropped(true), 3200);
    return () => clearTimeout(t);
  }, [run]);
  return (
    <div className="mo-santa-wrap">
      <span className="mo-moon" />
      <span className="mo-sleigh">🛷🦌🦌</span>
      <p className="mo-sub">{dropped ? 'Santa left something for you…' : 'Look up! 🎅'}</p>
      {dropped && <button type="button" className="mo-dropgift" onClick={() => { run.sfx('chime'); run.next(); }} aria-label="Pick up the gift">🎁</button>}
    </div>
  );
}

// ---------- ring (proposal) ----------
export function Ring() {
  const run = useRun();
  const [phase, setPhase] = useState('beat'); // beat -> box -> open -> count
  const [n, setN] = useState(3);
  useEffect(() => {
    if (phase !== 'beat') return undefined;
    const t = setInterval(() => run.sfx('heartbeat'), 1000);
    return () => clearInterval(t);
  }, [phase, run]);
  useEffect(() => {
    if (phase !== 'count') return undefined;
    if (n === 0) { const t = setTimeout(run.next, 300); return () => clearTimeout(t); }
    run.sfx('heartbeat');
    const t = setTimeout(() => setN(n - 1), 1000);
    return () => clearTimeout(t);
  }, [phase, n, run]);
  return (
    <div className="mo-intro">
      {phase === 'beat' && (
        <>
          <div className="mo-heartbeat">❤</div>
          <p className="mo-sub">My heart has been beating like this for days…</p>
          <button type="button" className="mo-yes" onClick={() => { setPhase('box'); run.sfx('whoosh'); }}>Because…</button>
        </>
      )}
      {(phase === 'box' || phase === 'open') && (
        <>
          <button type="button" className={`mo-ringbox ${phase === 'open' ? 'open' : ''}`} onClick={() => { if (phase === 'box') { setPhase('open'); run.sfx('reveal'); run.fire(); } }} aria-label="Open the ring box">
            <span className="lid" /><span className="base" /><span className="ring">💍</span>
          </button>
          <p className="mo-sub">{phase === 'box' ? 'Open the box' : 'There is one question left…'}</p>
          {phase === 'open' && <button type="button" className="mo-yes" onClick={() => setPhase('count')}>I'm ready</button>}
        </>
      )}
      {phase === 'count' && <div className="mo-count" key={n}>{n || '💖'}</div>}
    </div>
  );
}

// ---------- random surprise ----------
export function Random({ section, title }) {
  const run = useRun();
  const items = run.gift.sections[section] || [];
  const [shown, setShown] = useState('');
  const [spins, setSpins] = useState(0);
  const roll = () => {
    run.sfx('sparkle');
    let k = 0;
    const t = setInterval(() => {
      setShown(items[Math.floor(Math.random() * items.length)]);
      run.sfx('tick');
      k += 1;
      if (k > 9) { clearInterval(t); setSpins((s) => s + 1); run.sfx('chime'); run.fire(); }
    }, 90);
  };
  return (
    <div className="mo-intro">
      <h2 className="mo-h2">{title}</h2>
      <div className="mo-random">{shown || '🎲'}</div>
      <button type="button" className="mo-yes" onClick={roll}>{spins ? 'Another one!' : 'Surprise me'}</button>
      <Next show={spins > 0} />
    </div>
  );
}

// ---------- photo puzzle: drag & drop (or tap two pieces) ----------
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

export function Puzzle() {
  const run = useRun();
  const src = photoList(run.gift)[0]?.url;
  const [size, setSize] = useState(0);
  const [tiles, setTiles] = useState([]);
  const [pick, setPick] = useState(null);
  const [moves, setMoves] = useState(0);
  const [start, setStart] = useState(0);
  const [now, setNow] = useState(0);
  const [hint, setHint] = useState(false);
  const [drag, setDrag] = useState(null); // { from, x, y }
  const board = useRef(null);
  const solved = size > 0 && tiles.every((x, i) => x === i);

  useEffect(() => {
    if (!size || solved) return undefined;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [size, solved]);

  const begin = (n) => { run.sfx('tap'); setSize(n); setTiles(shuffled(n * n)); setMoves(0); setPick(null); const t = Date.now(); setStart(t); setNow(t); };
  const swap = (a, b) => {
    if (a === b) return;
    const next = [...tiles];
    [next[a], next[b]] = [next[b], next[a]];
    setTiles(next);
    setMoves((m) => m + 1);
    run.sfx('snap');
    if (next.every((x, k) => x === k)) setTimeout(() => { run.sfx('tada'); run.fire(); }, 300);
  };
  const tap = (i) => {
    if (solved) return;
    if (pick === null) { setPick(i); run.sfx('tap'); return; }
    swap(pick, i);
    setPick(null);
  };
  const cellAt = (x, y) => {
    const r = board.current.getBoundingClientRect();
    const c = Math.floor(((x - r.left) / r.width) * size);
    const rr = Math.floor(((y - r.top) / r.height) * size);
    return c >= 0 && c < size && rr >= 0 && rr < size ? rr * size + c : -1;
  };
  const down = (i, e) => { if (!solved) setDrag({ from: i, x: e.clientX, y: e.clientY, moved: false }); };
  const move = (e) => { if (drag) setDrag({ ...drag, x: e.clientX, y: e.clientY, moved: drag.moved || Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8 }); };
  const up = (e) => {
    if (!drag) return;
    const to = cellAt(e.clientX, e.clientY);
    if (drag.moved && to >= 0) swap(drag.from, to);
    else tap(drag.from);
    setDrag(null);
  };
  const secs = Math.max(0, Math.floor((now - start) / 1000));
  const time = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  const bg = (t) => ({ backgroundImage: `url("${src}")`, backgroundSize: `${size * 100}% ${size * 100}%`, backgroundPosition: `${(t % size) * (100 / (size - 1))}% ${Math.floor(t / size) * (100 / (size - 1))}%` });

  if (!size) {
    return (
      <div className="mo-intro">
        <h2 className="mo-h2">Choose your level</h2>
        <div className="mo-levels">
          {[[3, 'Easy'], [4, 'Medium'], [5, 'Hard']].map(([n, l]) => (
            <button type="button" key={n} className="mo-level" onClick={() => begin(n)}><b>{n}×{n}</b><small>{l}</small></button>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className="mo-puzzle-wrap">
      <div className="mo-pzbar"><span>⏱ {time}</span><span>🔀 {moves} moves</span></div>
      <div ref={board} className={`mo-puzzle ${solved ? 'solved' : ''}`} style={{ gridTemplateColumns: `repeat(${size}, 1fr)` }} onPointerMove={move} onPointerUp={up} onPointerLeave={() => setDrag(null)}>
        {tiles.map((t, i) => (
          <button type="button" key={i} className={`mo-tile ${pick === i ? 'picked' : ''} ${drag?.from === i && drag.moved ? 'dragging' : ''}`}
            onPointerDown={(e) => down(i, e)} style={{ ...bg(t), touchAction: 'none' }} aria-label={`Piece ${i + 1}`} />
        ))}
        {hint && <img className="mo-pzhint" src={src} alt="" />}
      </div>
      {drag?.moved && <span className="mo-pzghost" style={{ left: drag.x, top: drag.y, ...bg(tiles[drag.from]), width: 70, height: 70 }} />}
      {solved ? (
        <>
          <h2 className="mo-big mo-shine">Solved in {time}! 🎉</h2>
          <Next label="Unlock my message" />
        </>
      ) : (
        <div className="mo-row">
          <button type="button" className="mo-ghost mo-sm" onClick={() => { setHint(true); run.sfx('sparkle'); setTimeout(() => setHint(false), 1500); }}><Lightbulb size={15} /> Hint</button>
          <button type="button" className="mo-ghost mo-sm" onClick={() => begin(size)}><RotateCcw size={15} /> Restart</button>
          <span className="mo-hint">Drag a piece onto another, or tap two pieces</span>
        </div>
      )}
    </div>
  );
}

