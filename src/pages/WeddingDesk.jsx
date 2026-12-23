import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Check, Copy, Download, Loader2, MessageCircle, Pencil, Plus, RefreshCw, Search, Trash2, X } from 'lucide-react';
import { Seo } from '../lib/seo';
import { MOMENT_BY_KEY, MOMENT_PRICE } from '../data/moments';
import { guestUrl, momentApi, momentUrl, payOnWhatsApp } from '../lib/momentApi';
import { eventWhen, guestCsv, guestMessage, INVITE_TEXT, istDate, longDay, MAX_GUESTS, parseGuestLines, rsvpStats } from '../lib/wedding';

// The couple's side of a wedding invitation: /m/<code>/guests?k=<private key>.
// Add guests, send each one their own link, and see who is coming.

const waLink = (phone, text) => `https://wa.me/${phone || ''}?text=${encodeURIComponent(text)}`;
const plus = (phone) => (phone ? `+${phone}` : '');

function EventTicks({ events, value, onChange }) {
  if (events.length < 2) return null;
  // Nothing picked means every function.
  const on = (id) => !value.length || value.includes(id);
  const toggle = (id) => {
    const now = events.map((e) => e.id).filter((x) => (x === id ? !on(x) : on(x)));
    if (now.length) onChange(now.length === events.length ? [] : now);
  };
  return (
    <fieldset className="wd-ticks">
      <legend>Invited to</legend>
      {events.map((e) => <label key={e.id}><input type="checkbox" checked={on(e.id)} onChange={() => toggle(e.id)} /> {e.title}</label>)}
    </fieldset>
  );
}

function AddGuests({ events, onAdd, left }) {
  const [text, setText] = useState('');
  const [picked, setPicked] = useState([]);
  const [busy, setBusy] = useState(false);
  const rows = useMemo(() => parseGuestLines(text), [text]);
  const bad = rows.filter((r) => r.badPhone);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const ok = await onAdd(rows.map((r) => ({ name: r.name, phone: plus(r.phone), events: picked })));
    setBusy(false);
    if (ok) setText('');
  };
  return (
    <form className="wd-card" onSubmit={submit}>
      <h2>Add guests</h2>
      <label className="wd-label" htmlFor="wd-names">One guest or family per line, with their WhatsApp number. You can paste two columns from Excel or Google Sheets.</label>
      <textarea id="wd-names" className="input" rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder={'Sharma family, 98765 43210\nNeha Verma, 91234 56789\nUncle John, +44 7700 900123'} />
      <EventTicks events={events} value={picked} onChange={setPicked} />
      {bad.length > 0 && <p className="wd-warn">Check the number for {bad.map((b) => b.name).join(', ')}. Without a right number we add the name only. For numbers outside India, start with + and the country code.</p>}
      <button type="submit" className="btn btn-primary" disabled={busy || !rows.length || rows.length > left}>
        {busy ? <Loader2 className="spin" size={16} /> : <Plus size={16} />} {rows.length ? `Add ${rows.length} ${rows.length === 1 ? 'guest' : 'guests'}` : 'Add guests'}
      </button>
      {rows.length > left && <p className="wd-warn">There is room for {left} more.</p>}
    </form>
  );
}

function GuestRow({ guest, reply, events, gift, code, live, onChange }) {
  const [editing, setEditing] = useState(null);
  const [copied, setCopied] = useState(false);
  const url = guestUrl(code, guest.id);
  const invitedTo = events.filter((e) => guest.events?.includes(e.id)).map((e) => e.title);
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { window.prompt('Copy this link', url); }
  };
  if (editing) {
    return (
      <li className="wd-guest">
        <form className="wd-edit" onSubmit={async (e) => { e.preventDefault(); if (await onChange({ op: 'edit', id: guest.id, ...editing })) setEditing(null); }}>
          <input className="input" value={editing.name} maxLength={60} aria-label="Name" onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
          <input className="input" inputMode="tel" value={editing.phone} aria-label="WhatsApp number" placeholder="WhatsApp number" onChange={(e) => setEditing({ ...editing, phone: e.target.value })} />
          <EventTicks events={events} value={editing.events} onChange={(v) => setEditing({ ...editing, events: v })} />
          <div className="wd-actions"><button type="submit" className="btn btn-primary btn-sm">Save</button><button type="button" className="btn btn-outline btn-sm" onClick={() => setEditing(null)}>Cancel</button></div>
        </form>
      </li>
    );
  }
  const status = reply ? (reply.attending === 'yes' ? ['yes', `Coming · ${reply.guests}`] : ['no', 'Not coming']) : guest.sentAt ? ['wait', 'No reply yet'] : ['new', 'Not sent'];
  const came = events.filter((e) => reply?.events?.includes(e.id)).map((e) => e.title);
  return (
    <li className="wd-guest">
      <div className="wd-who">
        <b>{guest.name}</b>
        <span className={`wd-tag ${status[0]}`}>{status[1]}</span>
        <small>{[plus(guest.phone) || 'No number', invitedTo.length ? `Invited to ${invitedTo.join(', ')}` : ''].filter(Boolean).join(' · ')}</small>
        {reply?.attending === 'yes' && (came.length > 0 || reply.food) && <small>{[came.join(', '), INVITE_TEXT.en.foods[reply.food]].filter(Boolean).join(' · ')}</small>}
        {reply?.message && <q>{reply.message}</q>}
      </div>
      <div className="wd-actions">
        {live && !reply && (
          <a className="wd-wa" href={waLink(guest.phone, guestMessage({ gift, name: guest.name, url, remind: Boolean(guest.sentAt) }))} target="_blank" rel="noreferrer" onClick={() => onChange({ op: 'sent', id: guest.id })}>
            <MessageCircle size={15} /> {guest.sentAt ? 'Remind' : 'Send'}
          </a>
        )}
        {live && <button type="button" onClick={copy} aria-label={`Copy the link for ${guest.name}`}>{copied ? <Check size={15} /> : <Copy size={15} />}</button>}
        <button type="button" onClick={() => setEditing({ name: guest.name, phone: plus(guest.phone), events: guest.events || [] })} aria-label={`Edit ${guest.name}`}><Pencil size={15} /></button>
        <button type="button" aria-label={`Remove ${guest.name}`} onClick={() => window.confirm(`Remove ${guest.name} from the list? Their own link will open the general invitation.`) && onChange({ op: 'remove', id: guest.id })}><Trash2 size={15} /></button>
      </div>
    </li>
  );
}

const FILTERS = [['all', 'All'], ['new', 'Not sent'], ['wait', 'No reply'], ['yes', 'Coming'], ['no', 'Not coming']];

export default function WeddingDesk() {
  const { code = '' } = useParams();
  const [params] = useSearchParams();
  const k = params.get('k') || '';
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const reload = useCallback(() => { setLoading(true); setAttempt((a) => a + 1); }, []);

  useEffect(() => {
    let alive = true;
    momentApi('view', { code, key: k || undefined })
      .then((out) => {
        if (!alive) return;
        if (!out.owner || !MOMENT_BY_KEY[out.gift.occasion]?.invite) setError('Please open this page from the private link you got when you made the invitation.');
        else { setData(out); setError(''); }
      })
      .catch((err) => alive && setError(err.message))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [code, k, attempt]);

  const change = useCallback(async (body) => {
    setNotice('');
    try {
      const out = await momentApi('guestList', { code, key: k, ...body });
      setData((d) => ({ ...d, guests: out.guests, rsvps: out.rsvps }));
      return true;
    } catch (err) {
      setNotice(err.message);
      return false;
    }
  }, [code, k]);

  if (!data) {
    return (
      <main className="wd"><Seo title="Your guests" noindex />
        {error ? <div className="wd-card"><h1>Could not open your guest list</h1><p>{error}</p><button type="button" className="btn btn-primary" onClick={reload}>Try again</button></div> : <p className="wd-loading"><Loader2 className="spin" size={18} /> Opening your guest list…</p>}
      </main>
    );
  }

  const { gift, guests = [], rsvps = [], state } = data;
  const events = gift.sections?.events || [];
  const stats = rsvpStats({ guests, rsvps, events });
  const replyOf = new Map(rsvps.filter((r) => r.guest).map((r) => [r.guest, r]));
  const known = new Set(guests.map((g) => g.id));
  const others = rsvps.filter((r) => !known.has(r.guest));
  const live = state === 'live';
  const kind = (g) => { const r = replyOf.get(g.id); return r ? r.attending : g.sentAt ? 'wait' : 'new'; };
  const q = query.trim().toLowerCase();
  const shown = guests.filter((g) => (filter === 'all' || kind(g) === filter) && (!q || `${g.name} ${g.phone}`.toLowerCase().includes(q)));
  const when = istDate(gift.date, gift.invite?.time);

  const download = () => {
    const a = document.createElement('a');
    const url = URL.createObjectURL(new Blob([guestCsv({ guests, rsvps, events })], { type: 'text/csv;charset=utf-8' }));
    a.href = url;
    a.download = `wedding-guests-${code}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <main className="wd">
      <Seo title={`${gift.toName} & ${gift.fromName}: guests`} noindex />
      <header className="wd-head">
        <Link to={`/m/${code}?k=${k}`}><ArrowLeft size={16} /> See the invitation</Link>
        <h1>{gift.toName} &amp; {gift.fromName}</h1>
        <p>{when ? longDay(when) : ''}{gift.invite?.venue ? ` · ${gift.invite.venue}` : ''}</p>
        <div className="wd-actions">
          <button type="button" onClick={reload} disabled={loading}><RefreshCw size={15} className={loading ? 'spin' : ''} /> Refresh</button>
          <button type="button" onClick={download} disabled={!guests.length && !rsvps.length}><Download size={15} /> Download for Excel</button>
          <Link to={`/digital-gifts/${MOMENT_BY_KEY[gift.occasion].slug}?edit=${code}&k=${k}`}><Pencil size={15} /> Edit invitation</Link>
        </div>
      </header>

      {state === 'preview' && (
        <div className="wd-card wd-pay">
          <b>You can make your list now. Sending starts once the invitation is switched on.</b>
          <a className="wd-wa" href={payOnWhatsApp({ code, name: 'wedding invitation', toName: `${gift.toName} & ${gift.fromName}` })} target="_blank" rel="noreferrer"><MessageCircle size={15} /> Pay ₹{MOMENT_PRICE} on WhatsApp</a>
        </div>
      )}
      {(state === 'off' || state === 'expired') && <div className="wd-card wd-pay"><b>This invitation is {state === 'off' ? 'switched off' : 'no longer live'}, so guests cannot open it. Your replies are still here.</b></div>}
      {(error || notice) && <p className="wd-warn" role="alert">{notice || error}</p>}

      <section className="wd-stats" aria-label="Replies so far">
        <div className="big"><b>{stats.people}</b><span>people coming</span></div>
        <div><b>{stats.yes}</b><span>said yes</span></div>
        <div><b>{stats.no}</b><span>said no</span></div>
        <div><b>{stats.waiting}</b><span>of {stats.invited} yet to reply</span></div>
      </section>
      {(stats.events.length > 1 || stats.foods.length > 0) && (
        <section className="wd-card wd-split">
          {stats.events.length > 1 && <div><h2>People by function</h2><ul>{stats.events.map((e) => <li key={e.id}><span>{e.title}<small>{eventWhen(events.find((x) => x.id === e.id))}</small></span><b>{e.people}</b></li>)}</ul></div>}
          {stats.foods.length > 0 && <div><h2>Food</h2><ul>{stats.foods.map((f) => <li key={f.id}><span>{INVITE_TEXT.en.foods[f.id]}</span><b>{f.people}</b></li>)}</ul></div>}
        </section>
      )}

      <AddGuests events={events} left={MAX_GUESTS - guests.length} onAdd={(list) => change({ op: 'add', guests: list })} />

      {guests.length > 0 && (
        <section className="wd-card">
          <h2>Guest list ({guests.length})</h2>
          {live && <p className="wd-label">Send opens WhatsApp with the message ready. You press send there. Each link carries the guest's name, so ask them not to pass it on.</p>}
          <div className="wd-tools">
            <div className="wd-filters">{FILTERS.map(([id, label]) => <button type="button" key={id} aria-pressed={filter === id} className={filter === id ? 'on' : ''} onClick={() => setFilter(id)}>{label} <span>{id === 'all' ? guests.length : guests.filter((g) => kind(g) === id).length}</span></button>)}</div>
            <label className="wd-search"><Search size={15} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a guest" aria-label="Find a guest" />{query && <button type="button" onClick={() => setQuery('')} aria-label="Clear"><X size={14} /></button>}</label>
          </div>
          <ul className="wd-list">
            {shown.map((g) => <GuestRow key={g.id} guest={g} reply={replyOf.get(g.id)} events={events} gift={gift} code={code} live={live} onChange={change} />)}
          </ul>
          {!shown.length && <p className="wd-label">Nobody here.</p>}
        </section>
      )}

      {others.length > 0 && (
        <section className="wd-card">
          <h2>Replies from the shared link ({others.length})</h2>
          <ul className="wd-list">
            {others.map((r) => <li className="wd-guest" key={r.name + r.at}><div className="wd-who"><b>{r.name}</b><span className={`wd-tag ${r.attending}`}>{r.attending === 'yes' ? `Coming · ${r.guests}` : 'Not coming'}</span>{r.message && <q>{r.message}</q>}</div></li>)}
          </ul>
        </section>
      )}

      {live && (
        <section className="wd-card">
          <h2>One link for groups</h2>
          <p className="wd-label">For family groups and status. It has no name on it and shows every function.</p>
          <div className="wd-actions">
            <a className="wd-wa" href={waLink('', guestMessage({ gift, name: '', url: momentUrl(code) }))} target="_blank" rel="noreferrer"><MessageCircle size={15} /> Share on WhatsApp</a>
            <button type="button" onClick={() => navigator.clipboard?.writeText(momentUrl(code)).then(() => setNotice('Link copied.'), () => {})}><Copy size={15} /> Copy link</button>
          </div>
        </section>
      )}
    </main>
  );
}
