import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Check, Copy, Eye, Lock, MessageCircle, Pencil, X } from 'lucide-react';
import Experience, { Stage } from '../components/moments/Experience';
import { themeFor } from '../components/moments/run';
import { Seo } from '../lib/seo';
import { MOMENT_BY_KEY, MOMENT_PRICE } from '../data/moments';
import { momentApi, momentUrl, payOnWhatsApp, rememberMoment, shareOnWhatsApp } from '../lib/momentApi';

const PLAIN = { bg: 'radial-gradient(circle at 50% 0%,#3a1530 0%,#14070f 75%)', fg: '#fff', soft: 'rgba(255,255,255,.75)', accent: '#ff8fb3', btn: '#3a1530', card: 'rgba(255,255,255,.1)', font: "'Caveat', cursive" };
const giftTheme = (gift) => (MOMENT_BY_KEY[gift?.occasion] ? themeFor(MOMENT_BY_KEY[gift.occasion], gift.style) : PLAIN);

const longDate = (iso) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });

function useTicker(target) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!target) return undefined;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [target]);
  return Math.max(0, new Date(target).getTime() - now);
}

function Locked({ gift, onOpen }) {
  const left = useTicker(gift.opensAt);
  useEffect(() => { if (left === 0) onOpen(); }, [left, onOpen]);
  const s = Math.floor(left / 1000);
  const parts = [[Math.floor(s / 86400), 'days'], [Math.floor(s / 3600) % 24, 'hours'], [Math.floor(s / 60) % 60, 'min'], [s % 60, 'sec']];
  return (
    <Stage theme={giftTheme(gift)} fx="stars">
      <div className="mo-intro">
        <p className="mo-kicker">A gift for {gift.toName}, from {gift.fromName}</p>
        <h1 className="mo-big">Not yet! 🤫</h1>
        <p className="mo-sub">It opens at {longDate(gift.opensAt)}.</p>
        <div className="mo-clock">
          {parts.map(([v, l]) => <span key={l}><b>{String(v).padStart(2, '0')}</b><small>{l}</small></span>)}
        </div>
        <p className="mo-hint">Keep this page open, or come back at midnight.</p>
      </div>
    </Stage>
  );
}

function Notice({ title, text, children }) {
  return (
    <Stage theme={PLAIN} fx="stars">
      <div className="mo-intro">
        <h1 className="mo-big">{title}</h1>
        <p className="mo-sub">{text}</p>
        {children}
        <Link to="/digital-gifts" className="mo-ghost">See digital gifts</Link>
      </div>
    </Stage>
  );
}

/** A password-locked gift: ask for the password, then open it. */
function PasswordGate({ gift, onUnlock }) {
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try { await onUnlock(value); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return (
    <Stage theme={giftTheme(gift)} fx="stars">
      <form className="mo-intro" onSubmit={submit}>
        <span className="mo-lock"><Lock size={34} /></span>
        <p className="mo-kicker">A secret gift for {gift.toName}</p>
        <h1 className="mo-big">Enter the password</h1>
        <p className="mo-sub">{gift.fromName} locked this one. Only you should know the password.</p>
        <input className="mo-pass" type="password" value={value} onChange={(e) => setValue(e.target.value)} autoComplete="off" aria-label="Password" autoFocus />
        <button type="submit" className="mo-yes" disabled={busy || !value.trim()}>{busy ? 'Checking…' : 'Unlock 🔓'}</button>
        {error && <p className="mo-error" role="alert">{error}</p>}
      </form>
    </Stage>
  );
}

/** Who replied to a wedding invitation. */
function RsvpList({ rsvps }) {
  const yes = rsvps.filter((r) => r.attending === 'yes');
  const people = yes.reduce((n, r) => n + (r.guests || 1), 0);
  return (
    <details className="mo-owner-rsvp">
      <summary>RSVP: <b>{yes.length} coming ({people} people)</b> · {rsvps.length - yes.length} can't make it</summary>
      {rsvps.length === 0 ? <p>No replies yet. Share the link with your guests.</p> : (
        <ul>
          {[...rsvps].reverse().map((r) => (
            <li key={r.name + r.at}><b>{r.attending === 'yes' ? '✅' : '❌'} {r.name}</b>{r.attending === 'yes' ? ` · ${r.guests}` : ''}{r.message && <span>“{r.message}”</span>}</li>
          ))}
        </ul>
      )}
    </details>
  );
}

/** The sender's bar on their own preview link: pay, then share. */
function OwnerBar({ data, code, k }) {
  const [open, setOpen] = useState(true);
  const [copied, setCopied] = useState(false);
  const [openedAt] = useState(() => Date.now());
  const { gift, state } = data;
  const def = MOMENT_BY_KEY[gift.occasion];
  const answer = gift.answer && def.answers?.find(([v]) => v === gift.answer.value)?.[1];
  const copy = async () => {
    try { await navigator.clipboard.writeText(momentUrl(code)); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* blocked */ }
  };
  if (!open) return <button type="button" className="mo-owner-pill" onClick={() => setOpen(true)}><Eye size={15} /> {state === 'live' ? 'Your gift is live' : 'Preview'}</button>;
  return (
    <div className="mo-owner" role="region" aria-label="Your gift">
      <button type="button" className="mo-owner-x" onClick={() => setOpen(false)} aria-label="Hide this bar"><X size={16} /></button>
      {state === 'preview' && (
        <>
          <b>Preview · only you can see this</b>
          <p>Like it? Pay ₹{MOMENT_PRICE} on WhatsApp. We switch your link on as soon as the payment comes in, then you send it to {def.invite ? 'your guests' : gift.toName}.</p>
          <div className="mo-owner-actions">
            <a className="mo-owner-pay" href={payOnWhatsApp({ code, name: def.name, toName: gift.toName })} target="_blank" rel="noreferrer"><MessageCircle size={15} /> Pay ₹{MOMENT_PRICE} on WhatsApp</a>
            <Link to={`/digital-gifts/${def.slug}?edit=${code}&k=${k}`}><Pencil size={14} /> Edit</Link>
          </div>
          {data.videoPending && <small>Your video is still processing. It appears here in a few minutes.</small>}
          <small>Gift code {code}. Keep this page's link: it is your private preview and edit link.</small>
        </>
      )}
      {state === 'live' && (
        <>
          <b><Check size={15} /> Your gift is live until {new Date(data.expiresAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</b>
          {gift.opensAt && new Date(gift.opensAt).getTime() > openedAt && <p>{gift.toName} will see a countdown until {longDate(gift.opensAt)}.</p>}
          {def.invite && <RsvpList rsvps={data.rsvps || []} />}
          {answer && <p className="mo-owner-answer">{gift.toName} answered: <b>{answer}</b></p>}
          <div className="mo-owner-actions">
            <a className="mo-owner-pay" href={shareOnWhatsApp({ code, toName: gift.toName, fromName: gift.fromName, intro: def.shareText?.replace('{to}', gift.toName).replace('{from}', gift.fromName) })} target="_blank" rel="noreferrer"><MessageCircle size={15} /> Send on WhatsApp</a>
            <button type="button" onClick={copy}>{copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Copied' : 'Copy link'}</button>
            <Link to={`/digital-gifts/${def.slug}?edit=${code}&k=${k}`}><Pencil size={14} /> Edit</Link>
          </div>
          {data.hasPassword && <small>🔒 Password-locked: tell {gift.toName} the password separately.</small>}
          <small>Send them {momentUrl(code)} (without the private part after "?").</small>
        </>
      )}
      {(state === 'off' || state === 'expired') && <b>This gift is {state === 'off' ? 'switched off' : 'no longer live'}. Message us on WhatsApp if this is a mistake.</b>}
    </div>
  );
}

export default function MomentPage() {
  const { code = '' } = useParams();
  const [params] = useSearchParams();
  const k = params.get('k') || '';
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const load = useCallback(() => setAttempt((a) => a + 1), []);

  useEffect(() => {
    let alive = true;
    momentApi('view', { code, key: k || undefined })
      .then((out) => {
        if (!alive) return;
        setData(out);
        setError(null);
        if (out.owner) {
          const def = MOMENT_BY_KEY[out.gift.occasion];
          rememberMoment({ code, key: k, occasion: out.gift.occasion, name: def?.name, toName: out.gift.toName, at: out.createdAt });
        }
      })
      .catch((err) => alive && setError(err));
    return () => { alive = false; };
  }, [code, k, attempt]);

  const answer = useCallback((value) => momentApi('answer', { code, value }), [code]);
  const unlock = useCallback((password) => momentApi('view', { code, password }).then((out) => setData(out)), [code]);

  const wedding = MOMENT_BY_KEY[data?.gift?.occasion]?.invite;
  const title = !data?.gift?.toName ? 'A digital gift' : wedding ? `${data.gift.toName} & ${data.gift.fromName}: wedding invitation 💌` : `A gift for ${data.gift.toName} 💝`;
  let body;
  if (error) {
    body = error.status === 404
      ? <Notice title="Gift not found" text="Please check the link. It may have a typo." />
      : <Notice title="Could not open the gift" text={error.message}><button type="button" className="mo-yes" onClick={load}>Try again</button></Notice>;
  } else if (!data) {
    body = <Stage theme={PLAIN}><div className="mo-intro"><div className="mo-spinner" aria-label="Loading" /></div></Stage>;
  } else if (data.owner || data.state === 'live') {
    body = <Experience gift={data.gift} preview={data.owner} onAnswer={answer} />;
  } else if (data.state === 'password') {
    body = <PasswordGate gift={data.gift} onUnlock={unlock} />;
  } else if (data.state === 'locked') {
    body = <Locked gift={data.gift} onOpen={load} />;
  } else if (data.state === 'preview') {
    body = <Notice title="Almost ready 🎁" text={`${data.gift.fromName} is still wrapping this gift for ${data.gift.toName}. Please open the link again in a little while.`} />;
  } else {
    body = <Notice title="This gift is closed" text="Digital gifts stay open for 90 days. Ask the person who sent it to message us if you still need it." />;
  }

  return (
    <>
      <Seo title={title} description="A personalised digital gift from Preeti & You." path={`/m/${code}`} noindex />
      {body}
      {data?.owner && <OwnerBar data={data} code={code} k={k} />}
    </>
  );
}
