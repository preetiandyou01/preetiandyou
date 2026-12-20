import { useEffect, useState } from 'react';
import { useRun, first } from '../run';

// Stage 1: the opening. Every gift has its own object to tap open, then the music starts.

const HINTS = {
  giftbox: 'Pull the ribbon', envelope: 'Tap the seal', badge: 'Tap the badge', rings: 'Tap the rings',
  cinematic: 'Tap to begin', sorry: 'Tap to open', puzzle: 'Tap to start', clock: 'Start the countdown',
  heart: 'Tap the heart', tree: 'Light up the tree', bloom: 'Tap to let them bloom', dad: 'Tap the medal',
  rakhi: 'Tap to tie the rakhi', band: 'Tap to tie the band', mystery: 'Tap the box 3 times',
};

function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  // The hands sweep towards midnight: minute near 12, seconds ticking.
  const s = now.getSeconds();
  return (
    <div className="mo-clockface" aria-hidden="true">
      {Array.from({ length: 12 }, (_, i) => <i key={i} style={{ transform: `rotate(${i * 30}deg) translateY(-82px)` }} />)}
      <b className="h" style={{ transform: 'rotate(-6deg)' }} />
      <b className="m" style={{ transform: `rotate(${-30 + s / 2}deg)` }} />
      <b className="s" style={{ transform: `rotate(${s * 6}deg)` }} />
      <span className="dot" />
    </div>
  );
}

function ObjectFor({ variant, gift, open, taps }) {
  switch (variant) {
    case 'giftbox':
      return (
        <div className={`mo-gbox ${open ? 'open' : ''}`}>
          <span className="glow" /><span className="lid"><span className="bow">🎀</span></span><span className="box" /><span className="ribbon" />
        </div>
      );
    case 'envelope': case 'sorry':
      return (
        <div className={`mo-env ${open ? 'open' : ''} ${variant}`}>
          <span className="paper">{variant === 'sorry' ? 'I\'m sorry 🥺' : `For ${first(gift.toName)} 💌`}</span>
          <span className="back" /><span className="flap" /><span className="seal">{variant === 'sorry' ? '🥺' : '♥'}</span>
        </div>
      );
    case 'heart':
      return <div className={`mo-heartenv ${open ? 'open' : ''}`}><span className="h" /><span className="note">💌</span></div>;
    case 'badge':
      return (
        <div className={`mo-badge ${open ? 'open' : ''}`}>
          <div className="face"><small>BEST FRIEND</small><b>{first(gift.toName)}</b><small>× {first(gift.fromName)}</small></div>
        </div>
      );
    case 'band':
      return (
        <div className={`mo-band ${open ? 'open' : ''}`}>
          {['#ff3d7f', '#ffd166', '#06d6a0', '#118ab2', '#c77dff', '#ff9f1c', '#ff3d7f'].map((c, i) => <span key={i} style={{ background: c, '--i': i }} />)}
        </div>
      );
    case 'rings':
      return <div className={`mo-rings ${open ? 'open' : ''}`}><span className="r1" /><span className="r2" /><span className="gem">💎</span></div>;
    case 'cinematic':
      return <div className={`mo-glowheart ${open ? 'open' : ''}`}>❤</div>;
    case 'puzzle':
      return <div className={`mo-pzintro ${open ? 'open' : ''}`}>{['🧩', '🧩', '🧩', '🧩'].map((x, i) => <span key={i} style={{ '--i': i }}>{x}</span>)}</div>;
    case 'clock':
      return <div className={`mo-clockwrap ${open ? 'open' : ''}`}><Clock /></div>;
    case 'tree':
      return (
        <div className={`mo-tree ${open ? 'lit' : ''}`}>
          <span className="star">★</span>
          {[0, 1, 2].map((i) => <span key={i} className={`tier t${i}`} />)}
          {Array.from({ length: 14 }, (_, i) => <i key={i} style={{ '--i': i, left: `${20 + ((i * 37) % 60)}%`, top: `${18 + i * 5.5}%` }} />)}
          <span className="trunk" />
        </div>
      );
    case 'bloom':
      return (
        <div className={`mo-bloom ${open ? 'open' : ''}`}>
          {[0, 1, 2].map((f) => (
            <div key={f} className={`flower f${f}`}>{Array.from({ length: 8 }, (_, i) => <span key={i} style={{ '--i': i }} />)}<b /></div>
          ))}
        </div>
      );
    case 'dad':
      return <div className={`mo-medal ${open ? 'open' : ''}`}><span className="strap" /><span className="coin">#1<small>DAD</small></span></div>;
    case 'rakhi':
      return (
        <div className={`mo-rakhi ${open ? 'tied' : ''}`}>
          <span className="wrist" /><span className="thread" /><span className="flower">🌼</span>
        </div>
      );
    case 'mystery':
      return <div className={`mo-mystery ${open ? 'open' : ''}`} style={{ '--t': taps }}><span className="lid">?</span><span className="box">? ? ?</span><span className="glow" /></div>;
    default:
      return null;
  }
}

export function Welcome({ variant, kicker }) {
  const run = useRun();
  const { gift } = run;
  const [open, setOpen] = useState(false);
  const [taps, setTaps] = useState(0);
  const need = variant === 'mystery' ? 3 : 1;
  const tap = () => {
    if (open) return;
    run.start(); // unlocks sound (must happen inside the tap)
    const t = taps + 1;
    setTaps(t);
    if (t < need) { run.sfx('tap'); return; }
    setOpen(true);
    run.sfx(variant === 'cinematic' ? 'heartbeat' : variant === 'envelope' || variant === 'sorry' || variant === 'heart' ? 'paper' : 'whoosh');
    run.sfx('reveal', 0.3);
    run.fire();
    setTimeout(run.next, 1400);
  };
  return (
    <div className={`mo-welcome mo-w-${variant}`}>
      <p className="mo-kicker">{kicker}</p>
      <h1 className="mo-name">{gift.toName}</h1>
      <button type="button" className="mo-object" onClick={tap} aria-label={HINTS[variant] || 'Open'}>
        <ObjectFor variant={variant} gift={gift} open={open} taps={taps} />
      </button>
      <button type="button" className="mo-yes mo-pulse" onClick={tap}>{HINTS[variant] || 'Open'}</button>
      <p className="mo-hint">from {gift.fromName} · turn your sound on 🔊</p>
    </div>
  );
}

export function Countdown({ from = 3, line }) {
  const run = useRun();
  const [n, setN] = useState(from);
  useEffect(() => {
    if (n === 0) {
      run.sfx('boom');
      run.fire();
      const t = setTimeout(run.next, 500);
      return () => clearTimeout(t);
    }
    run.sfx('tick');
    const t = setTimeout(() => setN(n - 1), from > 5 ? 800 : 1000);
    return () => clearTimeout(t);
  }, [n, from, run]);
  return (
    <div className="mo-countwrap">
      {line && <p className="mo-kicker">{line}</p>}
      <div className="mo-count" key={n}>{n || '✨'}</div>
    </div>
  );
}

export function Celebrate({ line, year: showYear }) {
  const run = useRun();
  useEffect(() => {
    run.sfx('tada');
    run.fire();
    const t = setTimeout(() => run.fire(), 900);
    return () => clearTimeout(t);
  }, [run]);
  return (
    <div className="mo-intro">
      <p className="mo-kicker">{showYear ? run.fill(line) : ''}</p>
      {showYear ? <h1 className="mo-year">{run.year}</h1> : <h1 className="mo-big mo-shine">{run.fill(line)}</h1>}
      {showYear && <p className="mo-name mo-hand">{first(run.gift.toName)} ✨</p>}
      <button type="button" className="mo-ghost" onClick={() => { run.sfx('boom'); run.fire(); }}>More! 🎉</button>
      <button type="button" className="mo-next" onClick={run.next}>Continue ›</button>
    </div>
  );
}
