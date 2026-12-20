import { useEffect, useMemo, useRef, useState } from 'react';
import { useRun, photoList, statItems } from '../run';

// Scenes that need nothing from the sender: a story told line by line, numbers, mini-games,
// a spin wheel, sky lanterns, a heart made of photos, hold-to-feel, this-or-that, a fortune cookie.

const Next = ({ label = 'Continue', show = true }) => {
  const run = useRun();
  return show ? <button type="button" className="mo-next" onClick={run.next}>{label} ›</button> : null;
};

// ---------- a story, one line at a time ----------
export function Story({ lines = [] }) {
  const run = useRun();
  const [n, setN] = useState(1);
  const done = n >= lines.length;
  useEffect(() => {
    if (done) return undefined;
    const t = setTimeout(() => { setN((x) => x + 1); run.sfx('sparkle'); }, 2600);
    return () => clearTimeout(t);
  }, [n, done, run]);
  return (
    <button type="button" className="mo-story" onClick={() => (done ? run.next() : setN(lines.length))}>
      {lines.slice(0, n).map((l, i) => <p key={i} className={i === n - 1 ? 'now' : ''}>{run.fill(l)}</p>)}
      <span className="mo-hint">{done ? 'Tap to continue ›' : 'Tap to skip'}</span>
    </button>
  );
}

// ---------- numbers that count up ----------
function CountUp({ to, run }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (v >= to) return undefined;
    const t = setTimeout(() => setV((x) => Math.min(to, x + Math.max(1, Math.ceil(to / 30)))), 30);
    return () => clearTimeout(t);
  }, [v, to]);
  useEffect(() => { if (v === to && to > 0) run.sfx('tick'); }, [v, to, run]);
  return v.toLocaleString('en-IN');
}

export function Stats({ title, items = [] }) {
  const run = useRun();
  const list = statItems(items, run.gift);
  return (
    <div className="mo-intro">
      <h2 className="mo-h2">{run.fill(title)}</h2>
      <div className="mo-stats">
        {list.map(([value, label], i) => (
          <div key={label} style={{ '--i': i }}>
            <b>{typeof value === 'number' ? <CountUp to={value} run={run} /> : /^\d+$/.test(value) ? <CountUp to={Number(value)} run={run} /> : value}</b>
            <span>{run.fill(label)}</span>
          </div>
        ))}
      </div>
      <Next />
    </div>
  );
}

// ---------- catch the falling hearts ----------
export function Catch({ title, item = '💗', goal = 10, reward }) {
  const run = useRun();
  const [drops, setDrops] = useState([]);
  const [score, setScore] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [left, setLeft] = useState(25);
  const id = useRef(0);
  const won = score >= goal;
  const over = won || (playing && left === 0);
  useEffect(() => {
    if (!playing || over) return undefined;
    const spawn = setInterval(() => {
      id.current += 1;
      setDrops((d) => [...d.slice(-14), { id: id.current, x: 6 + Math.random() * 82, dur: 2.6 + Math.random() * 1.8, size: 34 + Math.random() * 18 }]);
    }, 520);
    const clock = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => { clearInterval(spawn); clearInterval(clock); };
  }, [playing, over]);
  useEffect(() => { if (won) { run.sfx('tada'); run.fire(); } }, [won, run]);
  const hit = (d) => {
    if (over) return;
    run.sfx('pop');
    setDrops((list) => list.filter((x) => x.id !== d.id));
    setScore((s) => s + 1);
  };
  if (!playing) {
    return (
      <div className="mo-intro">
        <div className="mo-catch-icon">{item}</div>
        <h2 className="mo-h2">{run.fill(title)}</h2>
        <p className="mo-sub">Tap {goal} of them before they fall. You have 25 seconds!</p>
        <button type="button" className="mo-yes mo-pulse" onClick={() => { setPlaying(true); run.sfx('whoosh'); }}>Start</button>
      </div>
    );
  }
  return (
    <div className="mo-catch-wrap">
      <div className="mo-catch-bar"><span>{item} {Math.min(score, goal)} / {goal}</span><span>⏱ {left}s</span></div>
      <div className="mo-catch">
        {!over && drops.map((d) => (
          <button type="button" key={d.id} className="mo-drop" style={{ left: `${d.x}%`, fontSize: d.size, animationDuration: `${d.dur}s` }}
            onPointerDown={() => hit(d)} onAnimationEnd={() => setDrops((list) => list.filter((x) => x.id !== d.id))} aria-label="Catch">{item}</button>
        ))}
        {over && (
          <div className="mo-catch-end">
            <b>{won ? '🎉' : '😄'}</b>
            <p>{won ? run.fill(reward) : `You caught ${score}! Good try. ${run.fill(reward)}`}</p>
          </div>
        )}
      </div>
      {over ? <Next /> : <span className="mo-hint">Tap them fast!</span>}
    </div>
  );
}

// ---------- spin the wheel ----------
const WHEEL_COLORS = ['#ff6b9a', '#ffd166', '#06d6a0', '#4cc9f0', '#c77dff', '#ff9f1c', '#f72585', '#80ed99'];
export function Wheel({ title, items = [] }) {
  const run = useRun();
  const [angle, setAngle] = useState(0);
  const [won, setWon] = useState(null);
  const [spinning, setSpinning] = useState(false);
  const n = items.length;
  const seg = 360 / n;
  const spin = () => {
    if (spinning) return;
    const pick = Math.floor(Math.random() * n);
    // The pointer is at the top: land the middle of segment `pick` there.
    const target = angle - (angle % 360) + 360 * 5 + (360 - (pick * seg + seg / 2));
    setSpinning(true);
    setWon(null);
    setAngle(target);
    run.sfx('whoosh');
    let k = 0;
    const tick = setInterval(() => { run.sfx('tick'); k += 1; if (k > 18) clearInterval(tick); }, 170);
    setTimeout(() => { setSpinning(false); setWon(pick); run.sfx('tada'); run.fire(); }, 4200);
  };
  const r = 120;
  const path = (i) => {
    const a0 = ((i * seg - 90) * Math.PI) / 180;
    const a1 = (((i + 1) * seg - 90) * Math.PI) / 180;
    return `M${r},${r} L${r + r * Math.cos(a0)},${r + r * Math.sin(a0)} A${r},${r} 0 0 1 ${r + r * Math.cos(a1)},${r + r * Math.sin(a1)} Z`;
  };
  return (
    <div className="mo-intro">
      <h2 className="mo-h2">{run.fill(title)}</h2>
      <div className="mo-wheel">
        <span className="mo-wheel-pin">▼</span>
        <svg viewBox="0 0 240 240" style={{ transform: `rotate(${angle}deg)` }} aria-hidden="true">
          {items.map((it, i) => (
            <g key={i}>
              <path d={path(i)} fill={WHEEL_COLORS[i % WHEEL_COLORS.length]} stroke="#fff" strokeWidth="2" />
              <text transform={`rotate(${i * seg + seg / 2} 120 120) translate(120 34)`} textAnchor="middle" fontSize="20">{['🎁', '💝', '⭐', '🎉', '🍰', '🌸', '✨', '💌'][i % 8]}</text>
            </g>
          ))}
          <circle cx="120" cy="120" r="22" fill="#fff" />
        </svg>
        <button type="button" className="mo-wheel-btn" onClick={spin} disabled={spinning}>{spinning ? '…' : 'SPIN'}</button>
      </div>
      {won !== null && (
        <div className="mo-coupon" key={angle}>
          <small>COUPON · VALID FOREVER</small>
          <b>{run.fill(items[won])}</b>
          <span>From {run.gift.fromName}, with love</span>
        </div>
      )}
      {won === null && !spinning && <p className="mo-hint">Tap SPIN</p>}
      <Next show={won !== null} />
    </div>
  );
}

// ---------- sky lanterns ----------
export function Lanterns({ title, section, wishes = [] }) {
  const run = useRun();
  const list = (section ? run.gift.sections[section] : null) || wishes;
  const [up, setUp] = useState([]);
  const release = (i) => {
    if (up.includes(i)) return;
    run.sfx('chime');
    setUp((list2) => (list2.includes(i) ? list2 : [...list2, i]));
  };
  const all = up.length === list.length;
  useEffect(() => {
    if (!all) return undefined;
    const t = setTimeout(() => { run.sfx('tada'); run.fire(); }, 900);
    return () => clearTimeout(t);
  }, [all, run]);
  return (
    <div className="mo-lanterns-wrap">
      <h2 className="mo-h2">{run.fill(title)}</h2>
      <p className="mo-hint">Tap each lantern to send a wish to the sky · {up.length}/{list.length}</p>
      <div className="mo-lanterns">
        {list.map((w, i) => (
          <button type="button" key={i} className={`mo-lantern ${up.includes(i) ? 'up' : ''}`} style={{ '--i': i, left: `${(i + 0.5) * (100 / list.length)}%` }} onClick={() => release(i)}>
            <span className="l">🏮</span>
            <span className="w">{run.fill(w)}</span>
          </button>
        ))}
      </div>
      <Next show={up.length > 0} label={up.length === list.length ? 'Continue' : 'Skip'} />
    </div>
  );
}

// ---------- a heart made of photos ----------
const HEART = [[2, 0], [3, 0], [5, 0], [6, 0], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [7, 1], [1, 2], [2, 2], [3, 2], [4, 2], [5, 2], [6, 2], [7, 2], [2, 3], [3, 3], [4, 3], [5, 3], [6, 3], [3, 4], [4, 4], [5, 4], [4, 5]];
export function PhotoHeart({ title }) {
  const run = useRun();
  const photos = photoList(run.gift);
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (shown >= HEART.length) { run.sfx('reveal'); run.fire(); return undefined; }
    const t = setTimeout(() => setShown((s) => s + 1), 90);
    return () => clearTimeout(t);
  }, [shown, run]);
  return (
    <div className="mo-intro">
      <h2 className="mo-h2">{run.fill(title)}</h2>
      <div className="mo-pheart">
        {HEART.slice(0, shown).map(([x, y], i) => (
          <span key={i} style={{ left: `${(x / 8) * 100}%`, top: `${(y / 6) * 100}%`, backgroundImage: `url("${photos[i % photos.length].url}")` }} />
        ))}
      </div>
      <Next show={shown >= HEART.length} />
    </div>
  );
}

// ---------- press and hold ----------
export function Hold({ title, icon = '❤️', line }) {
  const run = useRun();
  const [p, setP] = useState(0);
  const [done, setDone] = useState(false);
  const timer = useRef(null);
  const level = useRef(0);
  const start = () => {
    if (done) return;
    clearInterval(timer.current);
    timer.current = setInterval(() => {
      level.current = Math.min(100, level.current + 3.4);
      setP(level.current);
      if (Math.floor(level.current / 25) !== Math.floor((level.current - 3.4) / 25)) run.sfx('heartbeat');
      if (level.current >= 100) { clearInterval(timer.current); setDone(true); run.sfx('tada'); run.fire(); }
    }, 100);
  };
  const stop = () => {
    clearInterval(timer.current);
    if (done) return;
    level.current = Math.max(0, level.current - 15);
    setP(level.current);
  };
  useEffect(() => () => clearInterval(timer.current), []);
  return (
    <div className="mo-intro">
      <h2 className="mo-h2">{run.fill(title)}</h2>
      <button type="button" className={`mo-hold ${done ? 'done' : ''}`} style={{ '--p': `${p}%` }}
        onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onContextMenu={(e) => e.preventDefault()} aria-label="Press and hold">
        <span className="fill" /><span className="icon">{icon}</span>
      </button>
      <p className="mo-sub">{done ? run.fill(line) : p > 0 ? 'Keep holding…' : 'Press and hold'}</p>
      <Next show={done} />
    </div>
  );
}

// ---------- this or that ----------
const REACTIONS = ['Good choice! 😄', 'Knew it! 😎', 'Same here! 💯', 'Of course! ✨', 'Perfect pick! 💗'];
export function ThisThat({ title, pairs = [], line }) {
  const run = useRun();
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState(null);
  const reaction = useMemo(() => REACTIONS[i % REACTIONS.length], [i]);
  if (i >= pairs.length) {
    return (
      <div className="mo-intro">
        <h2 className="mo-big">{run.fill(line)}</h2>
        <Next />
      </div>
    );
  }
  const choose = (k) => {
    if (picked !== null) return;
    setPicked(k);
    run.sfx('pop');
    setTimeout(() => { setPicked(null); setI(i + 1); }, 900);
  };
  return (
    <div className="mo-intro">
      <p className="mo-kicker">{run.fill(title)} · {i + 1}/{pairs.length}</p>
      <div className="mo-thisthat" key={i}>
        <button type="button" className={picked === 0 ? 'on' : picked === 1 ? 'off' : ''} onClick={() => choose(0)}>{pairs[i][0]}</button>
        <span>or</span>
        <button type="button" className={picked === 1 ? 'on' : picked === 0 ? 'off' : ''} onClick={() => choose(1)}>{pairs[i][1]}</button>
      </div>
      <p className="mo-sub" style={{ visibility: picked === null ? 'hidden' : 'visible' }}>{reaction}</p>
    </div>
  );
}

// ---------- fortune cookie ----------
export function Fortune({ title, messages = [] }) {
  const run = useRun();
  const [msg, setMsg] = useState('');
  const crack = () => {
    if (msg) return;
    run.sfx('snap');
    run.sfx('reveal', 0.2);
    setMsg(messages[Math.floor(Math.random() * messages.length)]);
  };
  return (
    <div className="mo-intro">
      <h2 className="mo-h2">{run.fill(title)}</h2>
      <button type="button" className={`mo-cookie ${msg ? 'open' : ''}`} onClick={crack} aria-label="Crack the cookie">
        <span className="a">🥠</span><span className="b">🥠</span>
      </button>
      {msg ? <div className="mo-fortune">{run.fill(msg)}</div> : <p className="mo-hint">Tap to crack it</p>}
      <Next show={Boolean(msg)} />
    </div>
  );
}
