import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Check, ChevronRight, Clock, Eye, KeyRound, Link2, Loader2, Lock, Play, Sparkles, X } from 'lucide-react';
import { Breadcrumbs } from '../components/Common';
import { Seo } from '../lib/seo';
import { breadcrumbSchema } from '../lib/structuredData';
import { MAP_URL, MOMENTS, MOMENT_BY_KEY, MOMENT_BY_SLUG, MOMENT_GROUPS, MOMENT_LIVE_DAYS, MOMENT_PRICE, MOMENT_TAGLINE, nextNewYear } from '../data/moments';
import { momentApi, myMoments, rememberMoment } from '../lib/momentApi';
import Experience from '../components/moments/Experience';
import { Photos, SectionInput, StyleInput, VideoUpload, VoiceRecorder } from '../components/moments/BuilderParts';
import { emptySection, sectionForm, sectionValue } from '../components/moments/sections';
import { stopMusic } from '../components/moments/sound';

const FAQ = [
  ['Can I see it before I pay?', `Yes. Fill it in and watch the whole gift free, exactly as they will see it. Pay ₹${MOMENT_PRICE} only if you love it.`],
  ['How do I pay?', `Tap "Pay ₹${MOMENT_PRICE} on WhatsApp" on your preview. We send you our UPI details and switch your link on as soon as the payment comes in.`],
  ['How do I send it?', 'Send the link on WhatsApp, Instagram or anywhere. They open it on their phone: no app, no login.'],
  ['How long does it stay live?', `${MOMENT_LIVE_DAYS} days from the day it is switched on. They can open it as many times as they like.`],
  ['Can it open at exactly midnight?', 'Yes. Pick any date and time (New Year opens at midnight on 1 January by itself). If they open the link early, they see a countdown.'],
  ['Can I add my voice, a video or our song?', 'Yes. Record a voice message on the page, add a short video, and upload your own song to play in the background.'],
  ['How does the wedding invitation work?', 'One link for all your guests: your names, families, events, venue map and a countdown. Guests reply with one tap and you see who is coming.'],
  ['Who can see our photos?', 'Only people who have the link. Gifts are never listed on our website or in search. You can also add a secret password.'],
  ['Can I change it after paying?', 'Yes. Your private preview link has an Edit button.'],
  ['What if something goes wrong?', `Message us on WhatsApp. If we cannot switch your gift on, you get your ₹${MOMENT_PRICE} back.`],
];

// The word in the hero that keeps changing, with the gift it opens.
const ROTATE = [
  ['birthdays', 'birthday', 'A birthday surprise for', 'Riya'],
  ['anniversaries', 'anniversary', 'Happy anniversary', 'Meera'],
  ['proposals', 'proposal', 'For', 'Aisha'],
  ['weddings', 'wedding', "We're getting married", 'Priya & Rahul'],
  ['saying sorry', 'apology', 'For', 'Kabir'],
  ['New Year', 'newyear', 'A New Year gift for', 'Tanya'],
];

const FEATURES = [
  ['🎁', 'Surprises they play with', 'Gift boxes to unwrap, balloons to pop, candles to blow out, scratch cards, flip cards, quizzes and photo puzzles.'],
  ['🎵', 'Music, or your own song', 'Every gift has its own music and sound effects. Or upload the song that is yours.'],
  ['🎙️', 'Your voice and video', 'Record a voice message right on the page and add a short video. The music goes quiet while they play.'],
  ['🔒', 'Password and opening time', 'Lock it with a secret password, or let it open at midnight with a countdown until then.'],
  ['👀', 'Free live preview', 'Watch the whole gift before you pay, exactly as they will see it. Change anything, any time.'],
  ['🖼️', 'A memory to keep', 'At the end they can save a memory card picture of your gift to their phone.'],
];

function Mine() {
  const [list] = useState(() => myMoments());
  if (!list.length) return null;
  return (
    <section className="dl-wrap dl-mine">
      <p className="dl-eyebrow">Welcome back</p>
      <h2 className="dl-h2">Your digital gifts</h2>
      <div className="dl-mine-list">
        {list.map((m) => (
          <Link key={m.code} to={`/m/${m.code}?k=${m.key}`}>
            <span className="dl-icon">{MOMENT_BY_KEY[m.occasion]?.emoji || '🎁'}</span>
            <span><b>{m.name} for {m.toName}</b><small>{m.code} · open preview</small></span>
            <ChevronRight size={16} />
          </Link>
        ))}
      </div>
    </section>
  );
}

/** A row of chips that slides sideways forever (paused on hover; still for reduced motion). */
function Marquee({ label, items, reverse }) {
  return (
    <div className="dl-marquee-row">
      <span className="dl-marquee-label">{label}</span>
      <div className="dl-marquee">
        <div className={`dl-marquee-track ${reverse ? 'rev' : ''}`}>
          {[0, 1].map((copy) => items.map((m) => (
            <Link key={`${copy}-${m.key}`} to={`/digital-gifts/${m.slug}`} className="dl-chip" tabIndex={copy ? -1 : 0} aria-hidden={copy ? 'true' : undefined}>
              <span>{m.emoji}</span> {m.name}
            </Link>
          )))}
        </div>
      </div>
    </div>
  );
}

function HeroPhone({ index }) {
  const [, key, kicker, name] = ROTATE[index];
  const def = MOMENT_BY_KEY[key];
  const p = def.palettes[0];
  return (
    <div className="dl-phone" aria-hidden="true">
      <div className="dl-phone-screen" key={key} style={{ background: p.bg, color: p.fg }}>
        <span className="dl-phone-emoji">{def.emoji}</span>
        <small style={{ color: p.soft }}>{kicker}</small>
        <b style={{ color: p.accent }}>{name}</b>
        <span className="dl-phone-btn" style={{ background: p.accent, color: p.btn }}>Tap to open</span>
        <i style={{ color: p.soft }}>turn your sound on 🔊</i>
      </div>
    </div>
  );
}

export function DigitalGifts() {
  const [word, setWord] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const t = setInterval(() => setWord((w) => (w + 1) % ROTATE.length), 2400);
    return () => clearInterval(t);
  }, []);
  const { year } = nextNewYear();
  const occasions = MOMENTS.filter((m) => m.group === 'occasion');
  const festivals = MOMENTS.filter((m) => m.group === 'festival');

  return (
    <div className="dl">
      <Seo
        title="Digital Gifts & Invitations: personalised surprise links from ₹199"
        description="Make a digital surprise on your phone: birthday, girlfriend, anniversary, proposal, apology, wedding invitation, New Year, Christmas and more. Photos, letter, voice, music and games in one link. Preview free, ₹199."
        path="/digital-gifts"
        schema={breadcrumbSchema([{ name: 'Home', path: '/' }, { name: 'Digital Gifts', path: '/digital-gifts' }])}
      />

      <section className="dl-wrap dl-hero">
        <div>
          <Breadcrumbs items={[{ label: 'Digital Gifts' }]} />
          <span className="dl-pill"><i /> Digital gifts and invitations · ₹{MOMENT_PRICE}</span>
          <h1 className="dl-h1">
            Turn your feelings into surprises for
            <span className="dl-rotate" aria-live="polite"><span key={word}>{ROTATE[word][0]}.</span></span>
          </h1>
          <p className="dl-lead">Photos, your letter, voice, music and little games they play, all in one link they open on their phone. Watch it free first. Pay only if you love it.</p>
          <div className="dl-ctas">
            <a href="#all" className="dl-btn dl-btn-accent">Make a gift</a>
            <Link to="/digital-gifts/wedding-invitation" className="dl-btn dl-btn-ghost">Wedding invitation</Link>
          </div>
          <p className="dl-small">New Year is close: <Link to="/digital-gifts/new-year">make one that opens at midnight on 1 January {year} →</Link></p>
        </div>
        <HeroPhone index={word} />
      </section>

      <section className="dl-band">
        <div className="dl-wrap">
          <Marquee label="Occasions" items={occasions} />
          <Marquee label="Festivals" items={festivals} reverse />
        </div>
      </section>

      <Mine />

      <section className="dl-wrap dl-section">
        <p className="dl-eyebrow">Two ways to use it</p>
        <h2 className="dl-h2">For one person, or for everyone</h2>
        <p className="dl-sub">Surprise the one you love, or invite everyone you love. Same easy builder, same free preview.</p>
        <div className="dl-two">
          <article className="dl-big">
            <div className="dl-big-top"><span className="dl-tag">Digital gift</span><small>₹{MOMENT_PRICE} · free preview</small></div>
            <h3>Surprise someone</h3>
            <p>A birthday, an anniversary, a proposal or a sorry. They open it, play with it, and feel it.</p>
            <ul>
              <li><Check size={16} /> Unwrap, pop, scratch, flip and solve</li>
              <li><Check size={16} /> Your photos, letter, voice and song</li>
              <li><Check size={16} /> Opens at midnight, or with a password</li>
            </ul>
            <a href="#all" className="dl-btn dl-btn-accent">Make a gift</a>
          </article>
          <article className="dl-big dl-big-dark">
            <div className="dl-big-top"><span className="dl-tag">Invitation</span><small>₹{MOMENT_PRICE} · all your guests</small></div>
            <h3>Invite everyone</h3>
            <p>A wedding invitation that opens like a door: your families, every event, the venue map and a countdown.</p>
            <ul>
              <li><Check size={16} /> Guests reply in one tap, no login</li>
              <li><Check size={16} /> See who is coming and how many</li>
              <li><Check size={16} /> Google Maps and add-to-calendar</li>
            </ul>
            <Link to="/digital-gifts/wedding-invitation" className="dl-btn dl-btn-accent">Make an invitation</Link>
          </article>
        </div>
      </section>

      <section className="dl-wrap dl-section" id="all">
        <p className="dl-eyebrow">{MOMENTS.length} gifts</p>
        <h2 className="dl-h2">Pick the moment</h2>
        <p className="dl-sub">Each one has its own look, music and surprises. All ₹{MOMENT_PRICE}.</p>
        {MOMENT_GROUPS.map(([group, label]) => (
          <div key={group} className="dl-group">
            <h3 className="dl-group-title">{label}</h3>
            <div className="dl-grid">
              {MOMENTS.filter((m) => m.group === group).map((m) => (
                <Link key={m.key} to={`/digital-gifts/${m.slug}`} className="dl-card">
                  <span className="dl-card-swatch" style={{ background: m.palettes[0].bg }}><span>{m.emoji}</span></span>
                  {m.badge && <span className="dl-badge">{m.badge}</span>}
                  <b>{m.name}</b>
                  <p>{m.blurb}</p>
                  <span className="dl-card-foot">₹{MOMENT_PRICE}<span>Make it <ChevronRight size={15} /></span></span>
                </Link>
              ))}
            </div>
          </div>
        ))}
      </section>

      <section className="dl-wrap dl-section">
        <p className="dl-eyebrow">What's inside</p>
        <h2 className="dl-h2">Less typing. More feeling.</h2>
        <div className="dl-features">
          {FEATURES.map(([icon, title, text]) => (
            <div key={title} className="dl-feature"><span className="dl-icon">{icon}</span><b>{title}</b><p>{text}</p></div>
          ))}
        </div>
      </section>

      <section className="dl-wrap dl-section">
        <p className="dl-eyebrow">How it works</p>
        <h2 className="dl-h2">From feeling to surprise in three steps</h2>
        <p className="dl-sub">All on your phone, in about five minutes.</p>
        <ol className="dl-steps">
          <li><span>1</span><b>Fill it in</b><p>Their name, photos, your letter. Add voice, a song, a quiz: only what you like.</p></li>
          <li><span>2</span><b>Watch it free</b><p>See the whole gift. Pay ₹{MOMENT_PRICE} on WhatsApp only if you love it.</p></li>
          <li><span>3</span><b>Send the link</b><p>On WhatsApp or anywhere. It stays live for {MOMENT_LIVE_DAYS} days.</p></li>
        </ol>
      </section>

      <section className="dl-wrap">
        <div className="dl-stats">
          <div><b>₹{MOMENT_PRICE}</b><span>One price, everything included</span></div>
          <div><b>Free</b><span>Preview before you pay</span></div>
          <div><b>No app</b><span>Opens on any phone</span></div>
          <div><b>{MOMENT_LIVE_DAYS} days</b><span>Live, open it again and again</span></div>
        </div>
      </section>

      <section className="dl-wrap dl-section dl-faq">
        <p className="dl-eyebrow">Questions</p>
        <h2 className="dl-h2">Good to know</h2>
        <div className="dl-faq-list">
          {FAQ.map(([q, a]) => (
            <details key={q}><summary>{q}</summary><p>{a}</p></details>
          ))}
        </div>
      </section>

      <section className="dl-wrap">
        <div className="dl-final">
          <h2>{MOMENT_TAGLINE}</h2>
          <p>Make one now. It is free to watch.</p>
          <div className="dl-ctas">
            <a href="#all" className="dl-btn dl-btn-accent">Make a gift</a>
            <Link to="/shop" className="dl-btn dl-btn-light">Shop real gifts</Link>
          </div>
        </div>
      </section>
    </div>
  );
}

const draftKey = (slug) => `preetiandyou.momentDraft2.${slug}`;

/** yyyy-mm-dd and hh:mm India time -> ISO. */
const istTime = (day, time = '00:00') => (day ? new Date(`${day}T${time || '00:00'}:00+05:30`).toISOString() : '');
const istParts = (iso) => {
  const t = new Date(new Date(iso).getTime() + 5.5 * 3600_000).toISOString();
  return { day: t.slice(0, 10), time: t.slice(11, 16) };
};

const emptyForm = (def) => {
  const ny = istParts(nextNewYear().opensAt);
  return {
    toName: '', fromName: '', letter: '', photos: [], question: def.question?.default || '', date: '', age: '',
    sections: Object.fromEntries(def.sections.map((sec) => [sec.key, emptySection(sec)])),
    lock: Boolean(def.lockNewYear), lockDate: def.lockNewYear ? ny.day : '', lockTime: '00:00',
    usePassword: false, password: '', hadPassword: false,
    voice: null, video: null, finalLine: '', song: null,
    invite: { time: '', venue: '', address: '', map: '' },
    style: { palette: 0, font: 'hand', accent: '', music: def.music, fx: def.fx, bg: 'theme', sfx: true },
    senderPhone: '', website: '',
  };
};

function formErrors(def, f) {
  const e = {};
  if (!f.toName.trim()) e.toName = def.names ? 'Please fill this in.' : 'Who is it for?';
  if (!f.fromName.trim()) e.fromName = def.names ? 'Please fill this in.' : 'Your name, as they know you.';
  if (def.invite && !f.invite.venue.trim()) e.venue = 'Where is the wedding?';
  if (f.letter.trim().length < 10) e.letter = 'Write at least a line.';
  if (f.photos.length < (def.minPhotos || 0)) e.photos = 'Add at least one photo.';
  if (def.date?.required && !f.date) e.date = 'Pick the date.';
  if (def.invite && f.invite.map.trim() && !MAP_URL.test(f.invite.map.trim())) e.map = 'Please paste a Google Maps link, or leave it empty.';
  if (f.lock && !f.lockDate) e.lockDate = 'Pick the day it opens.';
  if (f.usePassword && !f.hadPassword && f.password.trim().length < 3) e.password = 'At least 3 characters.';
  if (!/^[6-9]\d{9}$/.test(String(f.senderPhone).replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, ''))) e.senderPhone = 'Your 10-digit mobile, so we can confirm your payment.';
  return e;
}

/** The form as a gift, for the live preview and the server. */
function toGift(def, f) {
  return {
    occasion: def.key, toName: f.toName.trim() || 'Your person', fromName: f.fromName.trim() || 'You', letter: f.letter,
    photos: f.photos, question: f.question, date: f.date, age: f.age ? Number(f.age) : null,
    sections: Object.fromEntries(def.sections.map((sec) => [sec.key, sectionValue(sec, f.sections[sec.key])])),
    voice: f.voice, video: f.video, style: f.style, finalLine: f.finalLine, song: f.song,
    invite: def.invite ? f.invite : null,
    opensAt: f.lock ? istTime(f.lockDate, f.lockTime) : '',
  };
}

function LivePreview({ def, form, onClose }) {
  const gift = useMemo(() => toGift(def, form), [def, form]);
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; stopMusic(); };
  }, []);
  return (
    <div className="dg-preview" role="dialog" aria-modal="true" aria-label="Live preview">
      <button type="button" className="dg-preview-x" onClick={onClose}><X size={18} /> Close preview</button>
      <Experience gift={gift} preview />
    </div>
  );
}

/** The little phone card that changes as they pick a theme. */
function ThemeCard({ def, form }) {
  const p = def.palettes[form.style.palette] || def.palettes[0];
  const accent = form.style.accent || p.accent;
  const font = { hand: "'Caveat', cursive", serif: "'Cormorant Garamond', serif", modern: "'Outfit', sans-serif", clean: "'Manrope', sans-serif" }[form.style.font];
  const kicker = def.scenes[0]?.kicker || "We're getting married";
  return (
    <div className="dg-themecard" style={{ background: p.bg, color: p.fg }}>
      <span className="dg-tc-emoji">{def.emoji}</span>
      <small style={{ color: p.soft }}>{kicker}</small>
      <b style={{ fontFamily: font }}>{def.names ? `${form.toName || def.names.toPh} & ${form.fromName || def.names.fromPh}` : form.toName || 'Their name'}</b>
      <span className="dg-tc-btn" style={{ background: accent, color: p.btn }}>Tap to open</span>
      <small style={{ color: p.soft }}>from {form.fromName || 'you'}</small>
    </div>
  );
}

export function MomentBuilder() {
  const { occasion = '' } = useParams();
  const def = MOMENT_BY_SLUG[occasion];
  const [params] = useSearchParams();
  const editCode = params.get('edit') || '';
  const editKey = params.get('k') || '';
  const navigate = useNavigate();
  const [form, setForm] = useState(() => {
    if (!def) return null;
    if (!editCode) {
      try {
        const saved = JSON.parse(localStorage.getItem(draftKey(def.slug)) || 'null');
        if (saved) {
          const base = emptyForm(def);
          return { ...base, ...saved, sections: { ...base.sections, ...saved.sections }, style: { ...base.style, ...saved.style }, password: '', website: '' };
        }
      } catch { /* ignore */ }
    }
    return emptyForm(def);
  });
  const [loading, setLoading] = useState(Boolean(editCode));
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(false);
  const [today] = useState(() => new Date().toISOString().slice(0, 10));

  // Editing: load the saved gift with the private key.
  useEffect(() => {
    if (!def || !editCode) return;
    let alive = true;
    momentApi('view', { code: editCode, key: editKey })
      .then((out) => {
        if (!alive) return;
        if (!out.owner) { setError('This edit link is not right. Please use the private link you got when you made the gift.'); return; }
        const g = out.gift;
        const base = emptyForm(def);
        const lock = g.opensAt ? istParts(g.opensAt) : null;
        setForm({
          ...base, toName: g.toName, fromName: g.fromName, letter: g.letter, photos: g.photos || [],
          question: g.question || base.question, date: g.date, age: g.age ?? '',
          sections: Object.fromEntries(def.sections.map((sec) => [sec.key, sectionForm(sec, g.sections?.[sec.key])])),
          lock: Boolean(lock), lockDate: lock?.day || '', lockTime: lock?.time || '00:00',
          usePassword: Boolean(out.hasPassword), hadPassword: Boolean(out.hasPassword),
          voice: g.voice || null, video: g.video || null, finalLine: g.finalLine || '', song: g.song || null,
          invite: { ...base.invite, ...g.invite },
          style: { ...base.style, ...g.style }, senderPhone: out.senderPhone || '',
        });
      })
      .catch((err) => alive && setError(err.message))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [def, editCode, editKey]);

  // Keep a draft while they type, so a refresh does not lose the letter. The password is never saved.
  useEffect(() => {
    if (!def || editCode || !form) return;
    try { localStorage.setItem(draftKey(def.slug), JSON.stringify({ ...form, password: '', website: '' })); } catch { /* private mode */ }
  }, [def, editCode, form]);

  if (!def) return <Navigate to="/digital-gifts" replace />;

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e && e.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e }));
  const setInvite = (key, value) => setForm((f) => ({ ...f, invite: { ...f.invite, [key]: value } }));
  const mapHint = form?.invite?.map && !MAP_URL.test(form.invite.map.trim()) ? 'Please paste a Google Maps link (open the place in Google Maps, tap Share, copy the link).' : 'Open the venue in Google Maps, tap Share, and paste the link.';
  const setSection = (key) => (value) => setForm((f) => ({ ...f, sections: { ...f.sections, [key]: value } }));
  const errors = tried ? formErrors(def, form) : {};

  const submit = async (e) => {
    e.preventDefault();
    setTried(true);
    setError('');
    if (Object.keys(formErrors(def, form)).length) {
      setTimeout(() => document.querySelector('.dg-err')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 50);
      return;
    }
    const body = {
      ...toGift(def, form), toName: form.toName, fromName: form.fromName,
      password: form.usePassword ? form.password : '', removePassword: !form.usePassword,
      senderPhone: form.senderPhone, senderName: form.fromName, website: form.website,
    };
    setSaving(true);
    try {
      if (editCode) {
        await momentApi('update', { ...body, code: editCode, key: editKey });
        navigate(`/m/${editCode}?k=${editKey}`);
      } else {
        const { code, key } = await momentApi('create', body);
        if (!code) return;
        rememberMoment({ code, key, occasion: def.key, name: def.name, toName: form.toName, at: new Date().toISOString() });
        try { localStorage.removeItem(draftKey(def.slug)); } catch { /* ignore */ }
        navigate(`/m/${code}?k=${key}`);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const field = (key, label, input, hint) => (
    <label className="dg-field">
      <span className="dg-label">{label}</span>
      {hint && <small className="dg-hint">{hint}</small>}
      {input}
      {errors[key] && <span className="dg-err">{errors[key]}</span>}
    </label>
  );
  const step = (n, title, children) => (
    <fieldset className="dg-step">
      <legend><span>{n}</span> {title}</legend>
      {children}
    </fieldset>
  );

  return (
    <div className="dg-page dg-build">
      <Seo title={def.title} description={`${def.blurb} Preview free, ₹${MOMENT_PRICE}.`} path={`/digital-gifts/${def.slug}`}
        schema={breadcrumbSchema([{ name: 'Home', path: '/' }, { name: 'Digital Gifts', path: '/digital-gifts' }, { name: def.name, path: `/digital-gifts/${def.slug}` }])} />
      <div className="container">
        <Breadcrumbs items={[{ label: 'Digital Gifts', to: '/digital-gifts' }, { label: def.name }]} />
        <div className="dg-build-grid">
          <form className="dg-form" onSubmit={submit} noValidate>
            <h1>{def.emoji} {editCode ? `Edit your ${def.name} gift` : def.title}</h1>
            <p className="dg-lead">{def.blurb}</p>
            {loading ? <p><Loader2 className="spin" size={18} /> Loading your gift…</p> : (
              <>
                {step(1, 'Who is it for?', (
                  <>
                    <div className="dg-row">
                      {field('toName', def.names?.to || 'Their name', <input className="input" value={form.toName} onChange={set('toName')} placeholder={def.names?.toPh || 'Riya'} maxLength={40} />)}
                      {field('fromName', def.names?.from || 'Your name, as they know you', <input className="input" value={form.fromName} onChange={set('fromName')} placeholder={def.names?.fromPh || 'Aman'} maxLength={40} />)}
                    </div>
                    {def.invite && (
                      <>
                        {field('venue', 'Venue', <input className="input" value={form.invite.venue} onChange={(e) => setInvite('venue', e.target.value)} maxLength={100} placeholder="The Grand Lotus Banquet" />)}
                        {field('address', 'Address (optional)', <textarea className="input" rows={2} value={form.invite.address} onChange={(e) => setInvite('address', e.target.value)} maxLength={200} placeholder="Sector 18, Noida, Uttar Pradesh" />)}
                        {field('map', 'Google Maps link (optional)', <input className="input" inputMode="url" value={form.invite.map} onChange={(e) => setInvite('map', e.target.value)} placeholder="https://maps.app.goo.gl/…" />, mapHint)}
                      </>
                    )}
                    {(def.date || def.age) && (
                      <div className="dg-row">
                        {def.date && field('date', def.date.label, <input className="input" type="date" value={form.date} {...(def.date.future ? { min: today } : { max: today })} onChange={set('date')} />, def.date.required ? '' : 'Optional. Shows how long it has been.')}
                        {def.invite && field('time', 'Time (India time)', <input className="input" type="time" value={form.invite.time} onChange={(e) => setInvite('time', e.target.value)} />)}
                        {def.age && field('age', 'Which birthday? (optional)', <input className="input" type="number" min="1" max="120" value={form.age} onChange={set('age')} placeholder="25" />, 'Shown on the cake.')}
                      </div>
                    )}
                  </>
                ))}
                {step(2, 'Photos and your letter', (
                  <>
                    <Photos photos={form.photos} onChange={set('photos')} hint={def.photoHint} error={errors.photos} />
                    {field('letter', 'Your letter', <textarea className="input dg-letter" rows={8} value={form.letter} onChange={set('letter')} maxLength={2000} placeholder={def.letterHint} />, `${form.letter.length} / 2000`)}
                  </>
                ))}
                {def.sections.length > 0 && step(3, def.sectionsTitle || 'The surprises inside', (
                  <>
                    <p className="dg-hint">Fill the ones you like. Anything left empty is skipped in the gift.</p>
                    {def.sections.map((sec) => <SectionInput key={sec.key} sec={sec} value={form.sections[sec.key]} onChange={setSection(sec.key)} />)}
                    {def.question && field('question', def.question.label, <input className="input" value={form.question} onChange={set('question')} maxLength={80} />, 'Shown near the end with the answer buttons. We show you their answer.')}
                  </>
                ))}
                {step(def.sections.length ? 4 : 3, 'Your voice and video', (
                  <>
                    <VoiceRecorder voice={form.voice} onChange={set('voice')} />
                    <VideoUpload video={form.video} onChange={set('video')} />
                  </>
                ))}
                {step(def.sections.length ? 5 : 4, 'Look, music and the ending', (
                  <>
                    <StyleInput def={def} style={form.style} onChange={set('style')} song={form.song} onSong={set('song')} />
                    {field('finalLine', 'Your last line (optional)', <input className="input" value={form.finalLine} onChange={set('finalLine')} maxLength={160} placeholder="See you at 8, wear the red dress 😉" />, 'Shown on the final screen, after the fireworks.')}
                    <button type="button" className="btn btn-outline dg-live" onClick={() => setPreview(true)}><Play size={16} /> Live preview</button>
                  </>
                ))}
                {step(def.sections.length ? 6 : 5, 'When and how it opens', (
                  <>
                    <div className="dg-field dg-lock">
                      <label className="dg-check">
                        <input type="checkbox" checked={form.lock} onChange={set('lock')} />
                        <span><Clock size={14} /> {def.lockLabel || 'Open at a set date and time'}</span>
                      </label>
                      <small className="dg-hint">If they open the link early, they see a countdown.</small>
                      {form.lock && (
                        <div className="dg-row">
                          <input className="input" type="date" value={form.lockDate} min={today} onChange={set('lockDate')} aria-label="Opening day" />
                          <input className="input" type="time" value={form.lockTime} onChange={set('lockTime')} aria-label="Opening time (India time)" />
                        </div>
                      )}
                      {errors.lockDate && <span className="dg-err">{errors.lockDate}</span>}
                    </div>
                    <div className="dg-field dg-lock">
                      <label className="dg-check">
                        <input type="checkbox" checked={form.usePassword} onChange={set('usePassword')} />
                        <span><KeyRound size={14} /> Lock it with a secret password</span>
                      </label>
                      {form.usePassword && (
                        <>
                          <input className="input" type="text" value={form.password} onChange={set('password')} maxLength={40} autoComplete="off"
                            placeholder={form.hadPassword ? 'Leave empty to keep the current password' : 'e.g. her nickname'} aria-label="Secret password" />
                          <small className="dg-hint">Tell them the password separately. We never show it again.</small>
                        </>
                      )}
                      {errors.password && <span className="dg-err">{errors.password}</span>}
                    </div>
                    {field('senderPhone', 'Your mobile number', <input className="input" inputMode="numeric" value={form.senderPhone} onChange={set('senderPhone')} placeholder="10-digit mobile" maxLength={14} />, 'Only for your payment. They never see it.')}
                  </>
                ))}
                <input type="text" name="website" value={form.website} onChange={set('website')} tabIndex={-1} autoComplete="off" className="dg-hp" aria-hidden="true" />
                {error && <p className="dg-err dg-err-box" role="alert">{error}</p>}
                <button type="submit" className="btn btn-primary dg-submit" disabled={saving || Boolean(editCode && !form.toName && error)}>
                  {saving ? <Loader2 className="spin" size={18} /> : <Eye size={18} />} {editCode ? 'Save and see it' : 'Save and get my preview link'}
                </button>
                <p className="dg-small">Nothing to pay now. You pay ₹{MOMENT_PRICE} on WhatsApp only after you have seen it.</p>
              </>
            )}
          </form>
          <aside className="dg-side">
            {form && <ThemeCard def={def} form={form} />}
            {form && <button type="button" className="btn btn-primary dg-side-live" onClick={() => setPreview(true)}><Sparkles size={16} /> Watch the live preview</button>}
            <div className={`dg-side-card dg-c-${def.key}`}>
              <b>{def.name} gift · ₹{MOMENT_PRICE}</b>
              <p>What's inside</p>
              <ul>{def.inside.map((x) => <li key={x}><Check size={14} /> {x}</li>)}</ul>
              <ul className="dg-side-facts">
                <li><Eye size={14} /> Free preview before you pay</li>
                <li><Link2 size={14} /> One link, opens on any phone</li>
                <li><Lock size={14} /> Optional password and opening time</li>
                <li><Clock size={14} /> Live for {MOMENT_LIVE_DAYS} days</li>
              </ul>
            </div>
            <Link to="/digital-gifts" className="dg-other">← Other occasions</Link>
          </aside>
        </div>
      </div>
      {preview && form && <LivePreview def={def} form={form} onClose={() => setPreview(false)} />}
    </div>
  );
}
