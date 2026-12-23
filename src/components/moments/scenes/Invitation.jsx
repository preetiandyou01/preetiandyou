import { useEffect, useRef, useState } from 'react';
import { CalendarPlus, Check, Download, MapPin, Phone, Send } from 'lucide-react';
import { useRun, photoList } from '../run';
import { Slides, Voice, Video } from './Heart';
import { downloadMemoryCard } from '../memoryCard';
import { momentApi } from '../../../lib/momentApi';
import { cardColour, cardSlides, clockText, eventArt, eventTitle, eventWhen, FOODS, guestPhone, initialOf, inviteText, istDate, longDay, rajasthaniArt, slideArt, traditionOf } from '../../../lib/wedding';

// The wedding invitation: palace doors that open on a painted card. Every part is one full-screen
// page of that card, with our own artwork (public/images/wedding). Empty parts are left out.

const weddingTime = (gift) => istDate(gift.date, gift.invite?.time);

/** A picture of the Rajasthani card. Its sky stretches, so the painting is never cut on any screen. */
const raj = (name) => `/images/wedding/rajasthani/${name}.webp`;

/** One page of the card. Its words fade in when it scrolls into view. */
function Page({ as: Tag = 'section', look = 'paper', className = '', art, scene, children }) {
  const ref = useRef(null);
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { rootMargin: '0px 0px -25% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <Tag ref={ref} className={`wi-pg ${look} ${className}`}>
      {scene && <div className="wi-scene" style={{ borderImageSource: `url("${raj(scene)}")` }} aria-hidden="true" />}
      {art && <img className="wi-art" src={`/images/wedding/${art}.webp`} alt="" width="768" height="1344" loading="lazy" />}
      <div className={`wi-in ${seen ? 'in' : ''}`}>{children}</div>
    </Tag>
  );
}

/** A lotus between two lines. */
const Lotus = () => (
  <svg className="wi-lotus" viewBox="0 0 190 30" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
    <path d="M4 20H66M124 20H186" /><circle cx="71" cy="20" r="2" fill="currentColor" /><circle cx="119" cy="20" r="2" fill="currentColor" />
    <path d="M95 3C88 10 88 19 95 25C102 19 102 10 95 3Z" fill="currentColor" fillOpacity=".3" />
    <path d="M89 9C82 11 81 20 95 25C109 20 108 11 101 9M83 14C76 17 80 25 95 25C110 25 114 17 107 14" />
  </svg>
);

const firstName = (n) => String(n || '').trim().split(/\s+/)[0] || '';
/** The letters in the first name, so a long one is set smaller instead of breaking in two. */
const fit = (n) => ({ '--n': Math.max(1, firstName(n).replace(/\p{M}/gu, '').length) });

// Tap the seal: the doors swing open on golden light, with the cover of the card behind them.
function Entrance({ onReveal, onDone }) {
  const run = useRun();
  const [open, setOpen] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const { gift } = run;
  const t = inviteText(gift.invite);
  const [a, b] = [firstName(gift.toName), firstName(gift.fromName)];
  const card = cardColour(gift.style);
  const haveli = card === 'rajasthani';
  const slides = cardSlides(card);
  const tapText = slides === 'lamp' ? t.tapLamp : t.tap;
  const tap = () => {
    if (open) return;
    run.start();
    run.sfx('whoosh');
    run.sfx('chime', 0.5);
    setOpen(true);
    onReveal();
    timer.current = setTimeout(onDone, haveli ? 3200 : slides ? 2800 : 2400);
  };
  return (
    <div className={`re c-${card} ${slides ? `two s-${slides}` : ''} ${open ? 're-open' : ''} ${gift.invite?.lang === 'hi' ? 're-hi' : ''}`}>
      {slides ? <div className="rt" style={{ '--closed': `url("${slideArt(card, 'closed')}")` }}><i className="a" /><i className="b" /></div> : haveli
        ? <div className="rg"><div className="rg-leaves"><i className="l" /><i className="r" /></div><div className="rg-wall" /></div>
        : <><div className="re-door l" /><div className="re-door r" /></>}
      <div className="re-shade" /><div className="re-glow" />
      <div className="re-top"><small>{traditionOf(gift.invite).plaque}</small><b className="wi-script" style={fit(a.length > b.length ? a : b)}>{a} <i>{t.weds}</i> {b}</b></div>
      <button type="button" className="re-seal" onClick={tap} aria-label={tapText}>
        <span className="wi-script">{initialOf(a)}<i>&amp;</i>{initialOf(b)}</span>
      </button>
      <div className="re-foot">
        <b>{tapText}</b>
        {gift.guest?.name && <p className="wi-dear">{t.dear.replace('{name}', gift.guest.name)}</p>}
      </div>
    </div>
  );
}

/** The date in gold, under a foil that guests scratch off. */
function ScratchDate({ when, time }) {
  const run = useRun();
  const lang = run.gift.invite?.lang;
  const t = inviteText(run.gift.invite);
  const label = t.scratch;
  const part = (o) => when.toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', { ...o, timeZone: 'Asia/Kolkata' });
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
    ctx.font = "700 20px 'Cormorant Garamond', 'Nirmala UI', serif";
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
      <div className="wi-foil">
        <div className="wi-date">
          <span>{part({ weekday: 'long' })}</span><b>{part({ day: 'numeric' })}</b><span>{part({ month: 'long' })}</span>
          <small>{when.getFullYear()}{time ? ` · ${clockText(time, lang)}` : ''}</small>
        </div>
        <canvas ref={canvas} className={done ? 'gone' : ''} style={{ touchAction: 'none' }}
          onPointerDown={scratch} onPointerMove={scratch} onPointerUp={scratch} />
      </div>
      {!done && <p className="wi-hint">{t.scratchHint}</p>}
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
      <div className="wi-rsvp-done">
        <Check size={30} />
        <b>{form.attending === 'yes' ? t.thanksYes : t.thanksNo}</b>
        {preview && <small>Preview: replies are not saved. Your guests' replies appear on your private link.</small>}
        <button type="button" className="mo-ghost" onClick={() => setState('idle')}>{t.change}</button>
      </div>
    );
  }
  return (
    <form className="wi-rsvp" onSubmit={submit}>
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
                  <span>{eventTitle(e.title, gift.invite?.lang)}</span>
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
  const [entered, setEntered] = useState(false); // the doors have gone
  const [revealed, setRevealed] = useState(false); // the doors are opening
  const [saving, setSaving] = useState(false);
  const [past, setPast] = useState(false); // scrolled on from the cover: the petals stop, so the words are easy to read
  const coverRef = useRef(null);
  useEffect(() => {
    if (!coverRef.current || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([e]) => setPast(e.intersectionRatio < 0.5), { threshold: [0, 0.5] });
    io.observe(coverRef.current);
    return () => io.disconnect();
  }, [revealed]);
  const haveli = cardColour(gift.style) === 'rajasthani';
  const slides = cardSlides(cardColour(gift.style)); // two painted slides, then texture
  const coverSrc = slides ? slideArt(cardColour(gift.style), 'open') : art && !haveli ? '/images/wedding/cover.webp' : ''; // without the painted cover, the names go on velvet
  // Fetch the pictures while the doors are closed, in the order they are seen: doors, cover, then the pages.
  const colour = cardColour(gift.style);
  const artOf = haveli ? rajasthaniArt : eventArt;
  const artKey = [...new Set((gift.sections?.events || []).map((e) => artOf(e.title, gift.invite?.tradition)))].join();
  useEffect(() => {
    let off = false;
    const pages = artKey.split(',').filter(Boolean).map((a) => (a === 'church' || a === 'gurdwara' ? `frame-${a}` : a));
    const load = (src) => new Promise((done) => { const i = new Image(); i.onload = done; i.onerror = done; i.src = src; });
    (async () => {
      if (colour === 'rajasthani') {
        await Promise.all([load(raj('gate')), load(raj('leaves'))]);
        for (const name of new Set(['cover', 'page', 'ganesh', 'dark', ...artKey.split(',').filter(Boolean), 'venue'])) {
          if (off) return;
          await load(raj(name));
        }
        return;
      }
      if (cardSlides(colour)) {
        for (const name of ['closed', 'open', 'tex']) if (!off) await load(slideArt(colour, name));
        return;
      }
      await load(`/images/wedding/panel-${colour}.webp`);
      if (coverSrc && !off) await load(coverSrc);
      for (const name of new Set(['frame-ivory', `frame-${colour}`, ...pages, 'palace'])) {
        if (off) return;
        await load(`/images/wedding/${name}.webp`);
      }
    })();
    return () => { off = true; };
  }, [colour, coverSrc, artKey]);
  const photos = photoList(gift);
  const when = weddingTime(gift);
  const sec = gift.sections || {};
  const inv = gift.invite || {};
  const tradition = traditionOf(inv);
  const events = sec.events || [];
  const t = inviteText(inv);
  const blessing = inv.ganesh && tradition.blessing;
  const ganesh = haveli && blessing && tradition.id === 'hindu';
  const contacts = inv.contacts || [];
  const details = [[t.dress, sec.dress], [t.travel, sec.travel], [t.gifts, sec.gifts]].filter(([, v]) => v);
  const dear = gift.guest?.name && t.dear.replace('{name}', gift.guest.name);

  const entrance = !entered && <Entrance onReveal={() => { setRevealed(true); run.fire(); }} onDone={() => setEntered(true)} />;
  if (!revealed) return entrance;

  return (
    <>
    {entrance}
    <div className={`wi-page c-${cardColour(gift.style)} ${slides ? 'two' : ''} ${inv.lang === 'hi' ? 'wi-hi' : ''} ${past ? 'past' : ''}`} lang={inv.lang === 'hi' ? 'hi' : 'en'}>
      <section ref={coverRef} className={`wi-pg wi-cover ${art || haveli || slides ? '' : 'velvet'} ${(slides ? ['deep', 'neel', 'chandni', 'mandap'].includes(colour) : art?.dark && !haveli) ? 'dark' : ''}`} style={coverSrc ? { backgroundImage: `url("${coverSrc}")` } : undefined}>
        {haveli && <div className="wi-scene" style={{ borderImageSource: `url("${raj('cover')}")` }} aria-hidden="true" />}
        {ganesh && <img className="wi-ganesh" src={raj('ganesh')} alt="" width="360" height="380" />}
        {blessing && <p className="wi-bless" dir={tradition.rtl ? 'rtl' : undefined}>{blessing}</p>}
        {!ganesh && <Lotus />}
        <h1 className="wi-script" style={fit(gift.toName)}>{firstName(gift.toName)}</h1>
        <p className="wi-weds">{t.weds}</p>
        <h1 className="wi-script" style={fit(gift.fromName)}>{firstName(gift.fromName)}</h1>
        {when && <p className="wi-day">{longDay(when, inv.lang)}</p>}
        <div className="wi-foot">
          {dear && <p className="wi-dear">{dear}</p>}
          <p className="wi-scroll">{t.scroll}</p>
        </div>
      </section>

      <Page>
        {blessing && (ganesh ? <img className="wi-ganesh" src={raj('ganesh')} alt="" width="360" height="380" /> : tradition.id === 'hindu' ? <span className="wi-shri" aria-hidden="true">श्री</span> : <p className="wi-bless" dir={tradition.rtl ? 'rtl' : undefined}>{blessing}</p>)}
        {dear && <p className="wi-to">{dear}</p>}
        <p className="wi-message">{gift.letter || t.kicker}</p>
        <Lotus />
        <div className="wi-person"><h2 className="wi-script wi-couple">{gift.toName}</h2>{sec.family1 && <p className="wi-family">{sec.family1}</p>}</div>
        <p className="wi-weds">{t.weds}</p>
        <div className="wi-person"><h2 className="wi-script wi-couple">{gift.fromName}</h2>{sec.family2 && <p className="wi-family">{sec.family2}</p>}</div>
      </Page>

      {when && (
        <Page look="velvet">
          {photos[0] && <div className="wi-photo"><img src={photos[0].url} alt="" /></div>}
          <h2 className="wi-script wi-h2">{t.save}</h2>
          <ScratchDate when={when} time={inv.time} />
          <Lotus />
          <p className="wi-caps">{t.counting}</p>
          <Countdown when={when} t={t} />
        </Page>
      )}

      {events.length > 0 && (
        <ol className="wi-events" aria-label={t.events}>
          {events.map((e, i) => {
            const pic = slides ? '' : artOf(e.title, inv.tradition);
            const framed = !pic || pic === 'church' || pic === 'gurdwara'; // words in the middle of a frame
            const look = !pic ? (i % 2 ? 'velvet' : 'paper') : framed ? `paper ${pic}` : `a-${pic} ${pic === 'sangeet' || pic === 'reception' ? 'night' : ''}`;
            return (
              <Page as="li" key={e.id || i} look={look} className={framed ? 'framed' : ''} art={framed || haveli ? '' : pic} scene={haveli ? pic : ''}>
                <p className="wi-caps">{t.events}</p>
                <h2 className={`wi-script wi-ev ${e.title.length > 11 ? 'long' : ''}`}>{eventTitle(e.title, inv.lang)}</h2>
                <Lotus />
                {eventWhen(e, inv.lang) && <p className="wi-evwhen">{eventWhen(e, inv.lang).split(' · ').map((x, k) => <span key={x}>{k > 0 && <i> · </i>}{x}</span>)}</p>}
                {e.text && <p className="wi-evtext">{e.text}</p>}
                {(e.map || e.date) && (
                  <div className="wi-links">
                    {e.map && <a href={e.map} target="_blank" rel="noopener noreferrer"><MapPin size={15} /> {t.maps}</a>}
                    {e.date && <button type="button" onClick={() => calendarFile(gift, istDate(e.date, e.time), e)}><CalendarPlus size={15} /> {t.calendar}</button>}
                  </div>
                )}
              </Page>
            );
          })}
        </ol>
      )}

      {photos.length > 1 && (
        <Page className="wide">
          <h2 className="wi-script wi-h2">{t.moments}</h2>
          <Slides photos={photos.slice(1)} />
        </Page>
      )}

      <Page look={slides ? 'paper framed' : haveli ? 'a-venue wi-venue' : 'a-palace wi-venue'} art={haveli || slides ? '' : 'palace'} scene={haveli ? 'venue' : ''}>
        <p className="wi-caps">{t.venue}</p>
        <h2 className="wi-script wi-ev">{inv.venue}</h2>
        <Lotus />
        {inv.address && <p className="wi-evtext">{inv.address}</p>}
        <div className="wi-links">
          {inv.map && <a href={inv.map} target="_blank" rel="noopener noreferrer"><MapPin size={16} /> {t.maps}</a>}
          {when && <button type="button" onClick={() => calendarFile(gift, when)}><CalendarPlus size={16} /> {t.calendar}</button>}
        </div>
      </Page>

      {details.length > 0 && (
        <Page look="velvet">
          <Lotus />
          <div className="wi-details">
            {details.map(([title, text]) => <div key={title}><h2 className="wi-script wi-h2">{title}</h2><p>{text}</p></div>)}
          </div>
        </Page>
      )}

      {(gift.voice?.url || gift.video?.url) && (
        <Page className="wide">
          {gift.voice?.url && <Voice bare />}
          {gift.video?.url && <Video bare />}
        </Page>
      )}

      <Page className="slim">
        <h2 className="wi-script wi-h2">{t.join}</h2>
        <Rsvp />
        {contacts.length > 0 && (
          <div className="wi-contact">
            <p className="wi-family">{t.contact}</p>
            <div className="wi-links">
              {contacts.map((c, i) => <a key={i} href={`tel:+${guestPhone(c.phone) || String(c.phone).replace(/\D/g, '')}`}><Phone size={15} /> {c.name}</a>)}
            </div>
          </div>
        )}
      </Page>

      <Page look="velvet" className="wi-end">
        <Lotus />
        <p className="wi-message">{gift.finalLine || t.end}</p>
        <h2 className="wi-script wi-couple">{firstName(gift.toName)} <span className="wi-weds">{t.weds}</span> {firstName(gift.fromName)}</h2>
        {inv.hashtag && <p className="wi-big">{inv.hashtag}</p>}
        <button type="button" className="mo-ghost" disabled={saving} onClick={async () => {
          setSaving(true);
          try { await downloadMemoryCard({ gift, line: when ? `Wedding · ${longDay(when)}` : 'Wedding invitation', photo: photos[0]?.url, theme }); } finally { setSaving(false); }
        }}><Download size={16} /> {saving ? t.making : t.card}</button>
        <p className="mo-made">Made with love on Preeti &amp; You · Turn your feelings into beautiful surprises</p>
      </Page>
    </div>
    </>
  );
}
