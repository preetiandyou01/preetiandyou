import { useEffect, useRef, useState } from 'react';
import { CalendarPlus, Check, Download, MapPin, Phone, Send } from 'lucide-react';
import { useRun, photoList, isLightColor } from '../run';
import { Slides, Voice, Video } from './Heart';
import { downloadMemoryCard } from '../memoryCard';
import { momentApi } from '../../../lib/momentApi';
import { clockText, eventArt, eventWhen, FOODS, guestPhone, initialOf, inviteText, istDate, longDay, traditionOf } from '../../../lib/wedding';

// The wedding invitation: doors that open, then one page guests scroll through.
// Sections fade in as they come into view. Empty sections are left out.

const weddingTime = (gift) => istDate(gift.date, gift.invite?.time);

/** Fades a section in when it scrolls into view. */
function Section({ className = '', children }) {
  const ref = useRef(null);
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <section ref={ref} className={`wi-sec ${seen ? 'in' : ''} ${className}`}>{children}</section>;
}

/** The gold scroll above and below the title. */
const Ornament = ({ flip }) => (
  <svg className={`wi-ornament ${flip ? 'flip' : ''}`} viewBox="0 0 240 40" aria-hidden="true">
    <path d="M10 20 H95 M145 20 H230" stroke="currentColor" strokeWidth="1.2" />
    <path d="M120 6 C112 14 112 26 120 34 C128 26 128 14 120 6 Z" fill="currentColor" opacity=".85" />
    <path d="M95 20 C100 10 110 10 112 20 C110 30 100 30 95 20 Z M145 20 C140 10 130 10 128 20 C130 30 140 30 145 20 Z" fill="none" stroke="currentColor" strokeWidth="1.2" />
    <circle cx="60" cy="20" r="2.2" fill="currentColor" /><circle cx="180" cy="20" r="2.2" fill="currentColor" />
  </svg>
);

const Flourish = () => <div className="wi-flourish" aria-hidden="true"><span /><b>❦</b><span /></div>;

// The royal entrance: a palace gate at dusk with carved doors, a marigold toran and diyas.
// Tap the seal: the doors swing open on a flood of light, we walk through, and red velvet
// curtains part on the invitation. The door leaves and the hall behind them are our own pictures
// (public/images/wedding); the rest is drawn in CSS.
const ENTRANCE_STEPS = [
  ['doors', 0], // doors swing open, light pours out
  ['inside', 1700], // walk through the doorway
  ['curtains', 2900], // the curtains part
  ['gone', 4500], // the last of the curtains fades away
];

function Entrance({ onReveal, onDone }) {
  const run = useRun();
  const [step, setStep] = useState('gate');
  const timers = useRef([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  // The hall is only seen once the doors open: have it ready.
  useEffect(() => { new Image().src = '/images/wedding/hall.webp'; }, []);
  const first = (n) => String(n || '').trim().split(/\s+/)[0] || '';
  const [a, b] = [first(run.gift.toName), first(run.gift.fromName)];
  const tradition = traditionOf(run.gift.invite);
  const t = inviteText(run.gift.invite);
  const guest = run.gift.guest?.name;
  const tap = () => {
    if (step !== 'gate') return;
    run.start();
    run.sfx('whoosh');
    run.sfx('chime', 0.5);
    ENTRANCE_STEPS.forEach(([name, at]) => {
      timers.current.push(setTimeout(() => {
        setStep(name);
        if (name === 'curtains') { onReveal(); run.sfx('whoosh'); run.sfx('chime', 0.6); }
      }, at));
    });
    timers.current.push(setTimeout(onDone, 5200));
  };
  return (
    <div className={`re re-${step} ${run.gift.invite?.lang === 'hi' ? 're-hi' : ''}`}>
      <div className="re-drape" aria-hidden="true">
        <div className="re-curtain l" /><div className="re-curtain r" />
        <div className="re-valance" />
      </div>

      <div className="re-world" aria-hidden="true">
        <div className="re-sky" />
        <div className="re-wall">
          <p className="re-plaque"><small>{tradition.plaque}</small><b>{a} <i>{t.weds}</i> {b}</b></p>
          <div className="re-toran">{Array.from({ length: 9 }, (_, i) => <i key={i} style={{ '--h': `${[46, 62, 52, 70, 58, 70, 52, 62, 46][i]}px` }} />)}</div>
          <div className="re-arch">
            <div className="re-light" />
            <div className="re-door l"><span className="re-ring" /></div>
            <div className="re-door r"><span className="re-ring" /></div>
          </div>
          {tradition.diyas && <><div className="re-diya l"><i /></div><div className="re-diya r"><i /></div></>}
          <div className="re-floor" />
        </div>
        <div className="re-dust">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ '--x': `${(i * 37) % 100}%`, '--d': `${(i % 5) * 1.1}s`, '--s': `${6 + (i % 4) * 2}s` }} />)}</div>
      </div>

      <button type="button" className="wi-seal re-seal" onClick={tap} aria-label="Open the invitation">
        <small>{initialOf(a)} &amp; {initialOf(b)}</small>
        <b>{t.tap}</b>
        <span>❦</span>
      </button>
      {guest && step === 'gate' && <p className="re-guest">{t.dear.replace('{name}', guest)}</p>}
    </div>
  );
}

/** Scratch the heart to see the date. */
function ScratchDate({ when, time }) {
  const run = useRun();
  const lang = run.gift.invite?.lang;
  const t = inviteText(run.gift.invite);
  const label = t.scratch;
  const canvas = useRef(null);
  const prev = useRef(null);
  const checked = useRef(0);
  const [done, setDone] = useState(false);
  useEffect(() => {
    const c = canvas.current;
    const r = c.getBoundingClientRect();
    c.width = r.width;
    c.height = r.height;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, r.width, r.height);
    g.addColorStop(0, '#c9a24f');
    g.addColorStop(0.5, '#f3dc9a');
    g.addColorStop(1, '#b0863a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, r.width, r.height);
    for (let i = 0; i < 260; i += 1) {
      ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.5})`;
      ctx.fillRect(Math.random() * r.width, Math.random() * r.height, 1.5, 1.5);
    }
    ctx.fillStyle = '#6b4f17';
    ctx.font = '600 15px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, r.width / 2, r.height / 2 + 5);
  }, [label]);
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
    ctx.lineWidth = 40;
    ctx.beginPath();
    const from = e.type === 'pointerdown' || !prev.current ? { x, y } : prev.current;
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(x + 0.01, y);
    ctx.stroke();
    prev.current = e.type === 'pointerup' ? null : { x, y };
    if (Date.now() % 4 === 0) run.sfx('scratch');
    const now = Date.now();
    if (now - checked.current > 250 || e.type === 'pointerup') {
      checked.current = now;
      const data = ctx.getImageData(0, 0, c.width, c.height).data;
      let clear = 0;
      for (let k = 3; k < data.length; k += 64) if (data[k] === 0) clear += 1;
      if (clear / (data.length / 64) > 0.45) { setDone(true); run.sfx('reveal'); run.fire(); }
    }
  };
  return (
    <div className="wi-scratch">
      <div className="wi-heart">
        <div className="wi-heart-under">
          <small>{t.invited}</small>
          <b>{when ? when.toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }) : ''}</b>
          <span>{when ? when.getFullYear() : ''}</span>
        </div>
        <canvas ref={canvas} className={done ? 'gone' : ''} style={{ touchAction: 'none' }}
          onPointerDown={scratch} onPointerMove={scratch} onPointerUp={scratch} />
      </div>
      {done ? <p className="wi-when wi-pop">{longDay(when, lang)}{time ? ` · ${clockText(time, lang)}` : ''}</p> : <p className="mo-hint">{t.scratchHint}</p>}
    </div>
  );
}

function Countdown({ when, t }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const left = Math.max(0, (when?.getTime() || 0) - now);
  const s = Math.floor(left / 1000);
  if (!when) return null;
  if (left === 0) return <p className="wi-big">{t.today}</p>;
  return (
    <div className="wi-count">
      {[[Math.floor(s / 86400), t.units[0]], [Math.floor(s / 3600) % 24, t.units[1]], [Math.floor(s / 60) % 60, t.units[2]], [s % 60, t.units[3]]].map(([v, l]) => (
        <span key={l}><b>{String(v).padStart(2, '0')}</b><small>{l}</small></span>
      ))}
    </div>
  );
}

/** Saves a calendar entry for the wedding, or for one of its functions. */
function calendarFile(gift, when, event) {
  const fmt = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const end = new Date(when.getTime() + (event ? 3 : 5) * 3600_000);
  const esc = (t) => String(t || '').replace(/[,;\\]/g, (c) => `\\${c}`).replace(/\n/g, '\\n');
  const place = event ? event.text : [gift.invite?.venue, gift.invite?.address].filter(Boolean).join(', ');
  const wedding = `Wedding of ${gift.toName} & ${gift.fromName}`;
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Preeti & You//Wedding invitation//EN', 'BEGIN:VEVENT',
    `UID:${gift.code || 'preview'}${event ? `-${event.id}` : ''}@preetiandyou.com`, `DTSTAMP:${fmt(new Date())}`, `DTSTART:${fmt(when)}`, `DTEND:${fmt(end)}`,
    `SUMMARY:${esc(event ? `${event.title}: ${wedding}` : wedding)}`, `LOCATION:${esc(place)}`, 'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  a.download = `${event ? event.title.replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase() : 'wedding'}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function Rsvp() {
  const run = useRun();
  const { gift, preview } = run;
  const t = inviteText(gift.invite);
  const events = gift.sections?.events || [];
  const { guest } = gift; // set on a guest's own link
  const before = guest?.reply;
  const [form, setForm] = useState({
    name: guest?.name || '', attending: before?.attending || '', guests: before?.guests || 1,
    events: before?.events?.length ? before.events : events.map((e) => e.id), food: before?.food || '', message: before?.message || '', website: '',
  });
  const [state, setState] = useState('idle'); // idle | saving | done
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.name.trim()) { setError(t.needName); return; }
    if (!form.attending) { setError(t.needAnswer); return; }
    if (form.attending === 'yes' && events.length > 1 && !form.events.length) { setError(t.needEvent); return; }
    setState('saving');
    try {
      if (!preview) await momentApi('rsvp', { code: gift.code, guest: guest?.id, ...form });
      setState('done');
      if (form.attending === 'yes') { run.sfx('tada'); run.fire(); } else run.sfx('chime');
    } catch (err) {
      setError(err.message);
      setState('idle');
    }
  };
  if (state === 'done') {
    return (
      <div className="wi-card wi-rsvp-done">
        <Check size={30} />
        <b>{form.attending === 'yes' ? t.thanksYes : t.thanksNo}</b>
        {preview && <small>Preview: replies are not saved. Your guests' replies appear on your private link.</small>}
        <button type="button" className="mo-ghost" onClick={() => setState('idle')}>{t.change}</button>
      </div>
    );
  }
  return (
    <form className="wi-card wi-rsvp" onSubmit={submit}>
      {before && <p className="wi-replied">{t.replied}</p>}
      <label>{t.name}<input value={form.name} onChange={set('name')} maxLength={60} autoComplete="name" /></label>
      <div className="wi-choice" role="radiogroup" aria-label={t.join}>
        {[['yes', t.yes], ['no', t.no]].map(([v, l]) => (
          <button type="button" key={v} role="radio" aria-checked={form.attending === v} className={form.attending === v ? 'on' : ''} onClick={() => setForm({ ...form, attending: v })}>{l}</button>
        ))}
      </div>
      {form.attending === 'yes' && (
        <>
          <label>{t.count}
            <select value={form.guests} onChange={set('guests')}>{Array.from({ length: 10 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select>
          </label>
          {events.length > 1 && (
            <fieldset className="wi-ticks">
              <legend>{t.which}</legend>
              {events.map((e) => (
                <label key={e.id}>
                  <input type="checkbox" checked={form.events.includes(e.id)} onChange={() => setForm({ ...form, events: form.events.includes(e.id) ? form.events.filter((x) => x !== e.id) : [...form.events, e.id] })} />
                  <span>{e.title}</span>
                </label>
              ))}
            </fieldset>
          )}
          {gift.invite?.askFood && (
            <fieldset className="wi-ticks">
              <legend>{t.food}</legend>
              {FOODS.map((f) => (
                <label key={f}><input type="radio" name="wi-food" checked={form.food === f} onChange={() => setForm({ ...form, food: f })} /><span>{t.foods[f]}</span></label>
              ))}
            </fieldset>
          )}
        </>
      )}
      <label>{t.message}<textarea rows={3} value={form.message} onChange={set('message')} maxLength={300} /></label>
      <input type="text" name="website" value={form.website} onChange={set('website')} tabIndex={-1} autoComplete="off" className="dg-hp" aria-hidden="true" />
      {error && <p className="mo-error" role="alert">{error}</p>}
      <button type="submit" className="mo-yes" disabled={state === 'saving'}><Send size={16} /> {state === 'saving' ? t.sending : t.send}</button>
    </form>
  );
}

export default function Invitation({ cover: art }) {
  const run = useRun();
  const { gift, theme } = run;
  const [entered, setEntered] = useState(false); // the entrance has finished
  const [revealed, setRevealed] = useState(false); // the curtains are parting
  const [saving, setSaving] = useState(false);
  const photos = photoList(gift);
  const cover = photos[0]?.url;
  const when = weddingTime(gift);
  const sec = gift.sections || {};
  const inv = gift.invite || {};
  const tradition = traditionOf(inv);
  const events = sec.events || [];
  const firstName = (n) => String(n || '').trim().split(/\s+/)[0] || '';
  const t = inviteText(inv);
  const initials = [initialOf(gift.toName), initialOf(gift.fromName)];
  const hashtag = inv.hashtag || `#${firstName(gift.toName)}${t.tag}${firstName(gift.fromName)}`;
  const contacts = inv.contacts || [];
  const details = [['👗', t.dress, sec.dress], ['🚗', t.travel, sec.travel], ['🎁', t.gifts, sec.gifts]].filter(([, , v]) => v);

  const entrance = !entered && <Entrance onReveal={() => { setRevealed(true); run.fire(); }} onDone={() => setEntered(true)} />;
  if (!revealed) return entrance;

  return (
    <>
    {entrance}
    {/* Deep red script on light themes, the theme's gold on dark ones (as on printed cards). */}
    <div className={`wi-page ${inv.lang === 'hi' ? 'wi-hi' : ''}`} lang={inv.lang === 'hi' ? 'hi' : 'en'} style={{ '--wi-red': isLightColor(theme.fg) ? theme.accent : '#9a1b2f' }}>
      <section className={`wi-cover ${art ? `has-art ${art.dark ? 'dark' : 'light'}` : ''}`} style={art ? { backgroundImage: `url("${art.src}")` } : undefined}>
        {inv.ganesh && tradition.blessing && <p className="wi-ganesh" dir={tradition.rtl ? 'rtl' : undefined}>{tradition.blessing}</p>}
        <Ornament />
        <h1 className="wi-title"><span>{t.title[0]}</span><em>{t.title[1]}</em></h1>
        <Ornament flip />
        <div className="wi-monogram" aria-label={`${initials[0]} and ${initials[1]}`}>
          <span>{initials[0]}</span><i>&amp;</i><span>{initials[1]}</span>
        </div>
        <p className="wi-hashtag">{hashtag}</p>
        {gift.guest?.name && <p className="wi-dear">{t.dear.replace('{name}', gift.guest.name)}</p>}
        <p className="wi-scroll">{t.scroll}</p>
      </section>

      <Section className="wi-hero">
        <p className="mo-kicker">{t.kicker}</p>
        {cover && <div className="wi-arch"><img src={cover} alt="" /></div>}
        <h1 className="wi-name">{gift.toName}</h1>
        {sec.family1 && <p className="wi-family">{sec.family1}</p>}
        <p className="wi-amp">&amp;</p>
        <h1 className="wi-name">{gift.fromName}</h1>
        {sec.family2 && <p className="wi-family">{sec.family2}</p>}
      </Section>

      {gift.letter && (
        <Section>
          <Flourish />
          <p className="wi-message">{gift.letter}</p>
          <Flourish />
        </Section>
      )}

      {when && (
        <Section>
          <h2 className="wi-h2">{t.save}</h2>
          <ScratchDate when={when} time={inv.time} />
        </Section>
      )}

      {when && (
        <Section>
          <h2 className="wi-h2">{t.counting}</h2>
          <Countdown when={when} t={t} />
        </Section>
      )}

      {photos.length > 1 && (
        <Section>
          <h2 className="wi-h2">{t.moments}</h2>
          <Slides photos={photos.slice(1)} />
        </Section>
      )}

      {events.length > 0 && (
        <Section>
          <h2 className="wi-h2">{t.events}</h2>
          <ol className="wi-events">
            {events.map((e, i) => (
              <li key={e.id || i} className={eventArt(e.title, inv.tradition) ? 'has-pic' : ''}>
                {eventArt(e.title, inv.tradition) && <img src={`/images/wedding/${eventArt(e.title, inv.tradition)}.webp`} alt="" width="800" height="400" loading="lazy" />}
                <span className="wi-dot">{['🌼', '🌿', '💍', '🥂', '✨', '🎶', '🪔', '🌸'][i % 8]}</span>
                <b>{e.title}</b>
                {eventWhen(e, inv.lang) && <small>{eventWhen(e, inv.lang)}</small>}
                {e.text && <p>{e.text}</p>}
                {(e.map || e.date) && (
                  <div className="wi-links">
                    {e.map && <a href={e.map} target="_blank" rel="noopener noreferrer"><MapPin size={14} /> {t.maps}</a>}
                    {e.date && <button type="button" onClick={() => calendarFile(gift, istDate(e.date, e.time), e)}><CalendarPlus size={14} /> {t.calendar}</button>}
                  </div>
                )}
              </li>
            ))}
          </ol>
        </Section>
      )}

      <Section>
        <h2 className="wi-h2">{t.venue}</h2>
        <div className="wi-card wi-venue">
          <MapPin size={26} />
          <b>{inv.venue}</b>
          {inv.address && <p>{inv.address}</p>}
          <div className="wi-actions">
            {inv.map && <a className="mo-yes" href={inv.map} target="_blank" rel="noopener noreferrer"><MapPin size={16} /> {t.maps}</a>}
            {when && <button type="button" className="mo-ghost" onClick={() => calendarFile(gift, when)}><CalendarPlus size={16} /> {t.calendar}</button>}
          </div>
        </div>
      </Section>

      {details.length > 0 && (
        <Section>
          <div className="wi-details">
            {details.map(([icon, title, text]) => (
              <div className="wi-card" key={title}><span>{icon}</span><b>{title}</b><p>{text}</p></div>
            ))}
          </div>
        </Section>
      )}

      {gift.voice?.url && <Section><Voice bare /></Section>}
      {gift.video?.url && <Section><Video bare /></Section>}

      <Section>
        <h2 className="wi-h2">{t.join}</h2>
        <Rsvp />
      </Section>

      {contacts.length > 0 && (
        <Section>
          <p className="wi-contact-title">{t.contact}</p>
          <div className="wi-links">
            {contacts.map((c, i) => <a key={i} href={`tel:+${guestPhone(c.phone) || String(c.phone).replace(/\D/g, '')}`}><Phone size={14} /> {c.name}</a>)}
          </div>
        </Section>
      )}

      <Section className="wi-end">
        <Flourish />
        <p className="wi-message">{gift.finalLine || t.end}</p>
        <p className="wi-names">{gift.toName} &amp; {gift.fromName}</p>
        <button type="button" className="mo-ghost" disabled={saving} onClick={async () => {
          setSaving(true);
          try { await downloadMemoryCard({ gift, line: when ? `Wedding · ${longDay(when)}` : 'Wedding invitation', photo: cover, theme }); } finally { setSaving(false); }
        }}><Download size={16} /> {saving ? t.making : t.card}</button>
        <p className="mo-made">Made with love on Preeti &amp; You · Turn your feelings into beautiful surprises</p>
      </Section>
    </div>
    </>
  );
}
