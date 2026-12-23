import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, ChevronRight, Clock, Eye, KeyRound, Loader2, Play, X } from 'lucide-react';
import { Breadcrumbs } from '../components/Common';
import { Seo } from '../lib/seo';
import { breadcrumbSchema } from '../lib/structuredData';
import { demoGift } from '../data/momentDemo';
import { MAP_URL, momentSeconds, MOMENTS, MOMENT_BY_KEY, ROYAL_BY_ID, ROYAL_THEMES, MOMENT_BY_SLUG, MOMENT_GROUPS, MOMENT_LIVE_DAYS, MOMENT_PRICE, MOMENT_TAGLINE, nextNewYear } from '../data/moments';
import { CARD_COLOURS, cardColour, cardThumb, isCardTheme, eventTitle, INVITE_LANGS, TRADITIONS, TRADITION_BY_ID, guestPhone } from '../lib/wedding';
import { momentApi, myMoments, rememberMoment } from '../lib/momentApi';
import Experience from '../components/moments/Experience';
import { Photos, SectionInput, StyleInput, ThemePicker, VideoUpload, VoiceRecorder } from '../components/moments/BuilderParts';
import { emptySection, sectionForm, sectionValue } from '../components/moments/sections';
import { stopMusic } from '../components/moments/sound';
import GiftReel, { ReelFeed } from '../components/moments/GiftReel';
import { reelArt } from '../components/moments/reelArt';
import GiftLanding from '../components/moments/GiftLanding';
import WeddingStudio from '../components/moments/WeddingStudio';
import RoyalDecor from '../components/moments/RoyalDecor';
import { ROYAL_ART, royalPalette, shadeColor } from '../components/moments/royalArt';
import { hasContent, withDefaults } from '../components/moments/run';

const FAQ = [
  ['Can I see it before I pay?', `Yes. Fill it in and watch the whole gift free, exactly as they will see it. Pay ₹${MOMENT_PRICE} only if you love it.`],
  ['How do I pay?', `Tap "Pay ₹${MOMENT_PRICE} on WhatsApp" on your preview. We send you our UPI details and switch your link on as soon as the payment comes in.`],
  ['How do I send it?', 'Send the link on WhatsApp, Instagram or anywhere. They open it on their phone: no app, no login.'],
  ['How long does it stay live?', `${MOMENT_LIVE_DAYS} days from the day it is switched on. They can open it as many times as they like.`],
  ['Can it open at exactly midnight?', 'Yes. Pick any date and time (New Year opens at midnight on 1 January by itself). If they open the link early, they see a countdown.'],
  ['Can I add my voice, a video or our song?', 'Yes. Record a voice message on the page, add a short video, and upload your own song to play in the background.'],
  ['How does the wedding invitation work?', 'Make the invitation, then add your guests. Everyone gets a link with their own name and only the functions they are invited to. They reply in it, and you see who is coming, for which function and what they eat. It works until a month after the wedding.'],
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

/** "13 scenes · about 3 min" for a gift. */
function lengthLabel(def) {
  if (def.layout === 'invite') return 'One scrolling page · RSVP';
  // Scenes the finished demo plays (optional parts like voice and quiz not counted).
  const gift = demoGift(def);
  const scenes = def.scenes.filter((s) => hasContent(s, { ...gift, sections: withDefaults(def, gift.sections) })).length;
  return `${scenes} scenes · about ${Math.max(1, Math.round(momentSeconds(def) / 60))} min`;
}

/** A full-screen player for a gift: the free demo, or the live preview of the form. */
function Player({ gift, onClose, label = 'Close', extra = null }) {
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; stopMusic(); };
  }, []);
  // Rendered outside the page, so the page's own heading styles cannot reach the gift.
  return createPortal(
    <div className="dg-preview" role="dialog" aria-modal="true" aria-label="Gift preview">
      <button type="button" className="dg-preview-x" onClick={onClose}><X size={18} /> {label}</button>
      {extra}
      <Experience gift={gift} preview />
    </div>,
    document.body,
  );
}

/** Try every theme while the demo plays: the gift's own colours or any royal theme and shade. */
function DemoThemes({ def, theme, shade, onPick, onUse }) {
  const [open, setOpen] = useState(false);
  if (def.invite) {
    const now = cardColour({ theme });
    return (
      <div className={`dg-demo-themes ${open ? 'open' : ''}`}>
        <button type="button" className="dg-demo-themes-btn" onClick={() => setOpen(!open)}>🎨 {CARD_COLOURS.find((c) => c.id === now).name}</button>
        {open && (
          <div className="dg-demo-sheet" role="dialog" aria-label="Try a card design">
            <div className="dg-demo-row">
              {CARD_COLOURS.map((c) => (
                <button type="button" key={c.id} className={now === c.id ? 'on' : ''} onClick={() => onPick(c.theme, null)} style={{ background: `url("${cardThumb(c)}") center / cover` }}><span>{c.name}</span></button>
              ))}
            </div>
            {onUse ? <button type="button" className="dg-demo-use" onClick={() => onUse(theme, null)}>Make it in this design →</button> : <Link className="dg-demo-use" to={`/digital-gifts/${def.slug}?theme=${theme}&make=1`}>Make it in this design →</Link>}
          </div>
        )}
      </div>
    );
  }
  const royal = theme ? royalPalette(theme, shade) : null;
  return (
    <div className={`dg-demo-themes ${open ? 'open' : ''}`}>
      <button type="button" className="dg-demo-themes-btn" onClick={() => setOpen(!open)}>🎨 {theme ? ROYAL_BY_ID[theme].name : 'Theme'}</button>
      {open && (
        <div className="dg-demo-sheet" role="dialog" aria-label="Try a theme">
          <div className="dg-demo-row">
            <button type="button" className={!theme ? 'on' : ''} onClick={() => onPick('', null)} style={{ background: def.palettes[0].bg }}><span>{def.name}</span></button>
            {ROYAL_THEMES.map((t) => {
              const p = royalPalette(t.id);
              return (
                <button type="button" key={t.id} className={theme === t.id ? 'on' : ''} onClick={() => onPick(t.id, null)} style={{ background: p.bg }}>
                  <RoyalDecor art={p.art} contained /><span>{t.name}</span>
                </button>
              );
            })}
          </div>
          {royal && (
            <div className="dg-shades">
              {Array.from({ length: 10 }, (_, i) => (
                <button type="button" key={i} aria-label={`Shade ${i + 1}`} className={royal.shade === i ? 'on' : ''} style={{ background: shadeColor(ROYAL_ART[theme], i) }} onClick={() => onPick(theme, i)} />
              ))}
            </div>
          )}
          {theme && (onUse ? <button type="button" className="dg-demo-use" onClick={() => onUse(theme, royal?.shade ?? null)}>Make it with this theme →</button> : <Link className="dg-demo-use" to={`/digital-gifts/${def.slug}?theme=${theme}${royal ? `&shade=${royal.shade}` : ''}&make=1`}>Make it with this theme →</Link>)}
        </div>
      )}
    </div>
  );
}

function Demo({ def, onClose, onUse, theme: startTheme = '', names }) {
  const [theme, setTheme] = useState(startTheme || (def.invite ? 'royal-elegance' : ''));
  const [shade, setShade] = useState(null);
  const gift = useMemo(() => {
    const g = demoGift(def);
    // On the wedding page the demo opens with the names they typed.
    if (names?.[0]?.trim()) g.toName = names[0].trim();
    if (names?.[1]?.trim()) g.fromName = names[1].trim();
    if (theme) {
      const t = ROYAL_BY_ID[theme];
      g.style = { ...g.style, theme, shade, ...(t && { font: t.font, fx: t.fx }) };
    } else g.style = {};
    return g;
  }, [def, theme, shade, names]);
  const pick = (t, s) => { setTheme(t); setShade(s); };
  return <Player gift={gift} onClose={onClose} label="Close demo" extra={<DemoThemes def={def} theme={theme} shade={shade} onPick={pick} onUse={onUse} />} />;
}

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


export function DigitalGifts() {
  const [word, setWord] = useState(0);
  const [demo, setDemoState] = useState(null); // { def, theme }
  const [reel, setReel] = useState(''); // the gift the full-screen reels open at
  const [lead] = useState(() => new Date().getDate() % ROTATE.length); // the hero reel, a new one each day
  const setDemo = (def, theme = '') => setDemoState(def ? { def, theme } : null);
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
            <button type="button" className="dl-btn dl-btn-ghost" onClick={() => setReel(ROTATE[lead][1])}><Play size={16} /> Watch the reels</button>
          </div>
          <p className="dl-small">New Year is close: <Link to="/digital-gifts/new-year">make one that opens at midnight on 1 January {year} →</Link></p>
        </div>
        <GiftReel key={ROTATE[lead][1]} def={MOMENT_BY_KEY[ROTATE[lead][1]]} frame onDemo={setDemo} active={!demo && !reel} />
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
                <div key={m.key} className="dl-card">
                  <button type="button" className="dl-card-swatch" style={{ background: `${m.palettes[0].accent} url("${reelArt(m)}") center / cover` }} onClick={() => setReel(m.key)} aria-label={`Watch the ${m.name} reel`}>
                    <i><Play size={13} /> Watch</i>
                  </button>
                  {m.badge && <span className="dl-badge">{m.badge}</span>}
                  <Link to={`/digital-gifts/${m.slug}`} className="dl-card-title">{m.name}</Link>
                  <small className="dl-card-len">{lengthLabel(m)}</small>
                  <p>{m.blurb}</p>
                  <span className="dl-card-foot">
                    <button type="button" className="dl-card-demo" onClick={() => setDemo(m)}><Play size={13} /> Demo</button>
                    <Link to={`/digital-gifts/${m.slug}`}>Make it · ₹{MOMENT_PRICE} <ChevronRight size={15} /></Link>
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </section>

      <section className="dl-wrap dl-section">
        <p className="dl-eyebrow">New · royal themes</p>
        <h2 className="dl-h2">Dress any gift like royalty</h2>
        <p className="dl-sub">Ten royal themes, each with its own colours, fonts, effects and a 10-shade colour plate. Tap one to watch a demo in it, try the others with the 🎨 button, then make yours. Works for every gift.</p>
        <div className="dl-royal">
          {ROYAL_THEMES.map((t) => {
            const p = royalPalette(t.id);
            return (
              <button type="button" key={t.id} className="dl-royal-card" style={{ background: p.bg, color: p.fg }} onClick={() => setDemo(MOMENT_BY_KEY.birthday, t.id)} aria-label={`Watch a demo in ${t.name}`}>
                <RoyalDecor art={p.art} contained />
                <i className="dl-royal-play"><Play size={12} /> Demo</i>
                <b style={{ color: p.fg }}>{t.name}</b>
                <small style={{ color: p.soft }}>{t.line}</small>
              </button>
            );
          })}
        </div>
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

      {reel && <ReelFeed list={MOMENTS} start={reel} paused={Boolean(demo)} onClose={() => setReel('')} onDemo={(d) => setDemo(d)} />}
      {demo && <Demo key={demo.def.key + demo.theme} def={demo.def} theme={demo.theme} onClose={() => setDemo(null)} />}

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
    invite: { time: '', venue: '', address: '', map: '', hashtag: '', ganesh: Boolean(def.invite), tradition: 'hindu', lang: 'en', askFood: true, contacts: [{ name: '', phone: '' }, { name: '', phone: '' }] },
    // Wedding invitations start dressed in a royal theme, like a printed card.
    style: { palette: 0, font: def.invite ? 'serif' : 'hand', accent: '', music: def.music, fx: def.fx, bg: 'theme', sfx: true, theme: def.invite ? 'royal-elegance' : '' },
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
  if (def.invite && f.sections.events?.some((x) => x.title?.trim() && x.map?.trim() && !MAP_URL.test(x.map.trim()))) e.events = 'One function has a map link that is not from Google Maps.';
  if (def.invite && f.invite.contacts.some((c) => (c.name.trim() || c.phone.trim()) && !(c.name.trim() && guestPhone(c.phone)))) e.contacts = 'Please give each contact a name and a full mobile number.';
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
  return <Player gift={gift} onClose={onClose} label="Close preview" />;
}

/** The little phone card that changes as they pick a theme. */
function ThemeCard({ def, form }) {
  const p = (ROYAL_BY_ID[form.style.theme] && royalPalette(form.style.theme, form.style.shade)) || def.palettes[form.style.palette] || def.palettes[0];
  const accent = form.style.accent || p.accent;
  const font = { hand: "'Caveat', cursive", serif: "'Cormorant Garamond', serif", modern: "'Outfit', sans-serif", clean: "'Manrope', sans-serif" }[form.style.font];
  const kicker = def.scenes[0]?.kicker || "We're getting married";
  const showArt = form.style.art !== false && def.art;
  return (
    <div className={`dg-themecard ${showArt ? `has-art ${def.artDark ? 'dark' : 'light'}` : ''}`} style={{ background: showArt ? `url("${def.art}") center top / cover` : p.bg, color: p.fg }}>
      {!showArt && p.art && <RoyalDecor art={p.art} contained />}
      <span className="dg-tc-emoji">{def.emoji}</span>
      <small style={{ color: p.soft }}>{kicker}</small>
      <b style={{ fontFamily: font }}>{def.names ? `${form.toName || def.names.toPh} & ${form.fromName || def.names.fromPh}` : form.toName || 'Their name'}</b>
      <span className="dg-tc-btn" style={{ background: accent, color: p.btn }}>Tap to open</span>
      {!def.names && <small style={{ color: p.soft }}>from {form.fromName || 'you'}</small>}
    </div>
  );
}

export function MomentBuilder() {
  const { occasion = '' } = useParams();
  const [params] = useSearchParams();
  const def = MOMENT_BY_SLUG[occasion];
  if (!def) return <Navigate to="/digital-gifts" replace />;
  // A fresh start for every gift, so one gift's words never show in another.
  return <Builder key={`${def.key}-${params.get('edit') || ''}`} def={def} />;
}

function Builder({ def }) {
  const [params, setParams] = useSearchParams();
  const editCode = params.get('edit') || '';
  const editKey = params.get('k') || '';
  const navigate = useNavigate();
  const [form, setForm] = useState(() => {
    // A theme picked in a demo or on the theme cards comes in the address (?theme=…&shade=…).
    const t = ROYAL_BY_ID[params.get('theme')];
    const shadeParam = Number(params.get('shade'));
    const card = def.invite && isCardTheme(params.get('theme')) && !t;
    const withTheme = (f) => (card && !editCode ? { ...f, style: { ...f.style, theme: params.get('theme'), shade: null } } : t && !editCode
      ? { ...f, style: { ...f.style, theme: t.id, shade: Number.isInteger(shadeParam) && params.get('shade') !== null ? shadeParam : null, font: t.font, fx: t.fx } }
      : f);
    if (!editCode) {
      try {
        const saved = JSON.parse(localStorage.getItem(draftKey(def.slug)) || 'null');
        if (saved) {
          const base = emptyForm(def);
          return withTheme({ ...base, ...saved, invite: { ...base.invite, ...saved.invite }, sections: { ...base.sections, ...saved.sections }, style: { ...base.style, ...saved.style }, password: '', website: '' });
        }
      } catch { /* ignore */ }
    }
    return withTheme(emptyForm(def));
  });
  const [loading, setLoading] = useState(Boolean(editCode));
  const [tried, setTried] = useState(() => new Set()); // steps they tried to leave
  const [step, setStep] = useState(0);
  const [started] = useState(() => !editCode && Boolean(form.toName.trim()));
  const stepHead = useRef(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(false);
  const [demo, setDemo] = useState(null); // the theme the demo opens in ('' for its own)
  const [today] = useState(() => new Date().toISOString().slice(0, 10));

  // Editing: load the saved gift with the private key.
  useEffect(() => {
    if (!editCode) return;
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
          invite: { ...base.invite, ...g.invite, contacts: base.invite.contacts.map((c, i) => (g.invite?.contacts?.[i] ? { ...g.invite.contacts[i], phone: `+${g.invite.contacts[i].phone}` } : c)) },
          style: { ...base.style, ...g.style }, senderPhone: out.senderPhone || '',
        });
      })
      .catch((err) => alive && setError(err.message))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [def, editCode, editKey]);

  // Keep a draft while they type, so a refresh does not lose the letter. The password is never saved.
  useEffect(() => {
    if (editCode) return;
    try { localStorage.setItem(draftKey(def.slug), JSON.stringify({ ...form, password: '', website: '' })); } catch { /* private mode */ }
  }, [def, editCode, form]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e && e.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e }));
  const setInvite = (key, value) => setForm((f) => ({ ...f, invite: { ...f.invite, [key]: value } }));
  const setContact = (i, patch) => setInvite('contacts', form.invite.contacts.map((c, k) => (k === i ? { ...c, ...patch } : c)));
  // Another tradition brings its usual functions, unless they already filled some in.
  const setTradition = (id) => setForm((f) => {
    const sec = def.sections.find((x) => x.type === 'events');
    const started = f.sections.events.some((x) => x.date || x.when || x.text || x.map);
    return {
      ...f,
      invite: { ...f.invite, tradition: id, ganesh: Boolean(TRADITION_BY_ID[id].blessing) },
      sections: started ? f.sections : { ...f.sections, events: emptySection({ ...sec, prompts: TRADITION_BY_ID[id].events.map((x) => eventTitle(x, f.invite.lang)) }) },
    };
  });
  const setLang = (lang) => setForm((f) => ({
    ...f,
    invite: { ...f.invite, lang },
    sections: { ...f.sections, events: f.sections.events.map((x) => ({ ...x, title: eventTitle(x.title, lang) })) },
  }));
  const mapHint = form?.invite?.map && !MAP_URL.test(form.invite.map.trim()) ? 'Please paste a Google Maps link (open the place in Google Maps, tap Share, copy the link).' : 'Open the venue in Google Maps, tap Share, and paste the link.';
  const setSection = (key) => (value) => setForm((f) => ({ ...f, sections: { ...f.sections, [key]: value } }));
  const allErrors = formErrors(def, form);
  const names = useMemo(() => [form.toName, form.fromName], [form.toName, form.fromName]);

  // ---- the form, one small step at a time ----
  const sectionInput = (sec) => <SectionInput key={sec.key} sec={sec} value={form.sections[sec.key]} onChange={setSection(sec.key)} />;
  const pick = (...keys) => def.sections.filter((x) => keys.includes(x.key));
  const pairs = def.invite ? [] : def.sections.reduce((all, sec, i) => { if (i % 2) all[all.length - 1].push(sec); else all.push([sec]); return all; }, []);

  const field = (key, label, input, hint) => (
    <label className="dg-field">
      <span className="dg-label">{label}</span>
      {hint && <small className="dg-hint">{hint}</small>}
      {input}
      {errors[key] && <span className="dg-err">{errors[key]}</span>}
    </label>
  );
  const photosInput = () => <Photos photos={form.photos} onChange={set('photos')} hint={def.photoHint} error={errors.photos} />;
  const letterInput = () => field('letter', def.invite ? 'Your message to guests' : 'Your letter', <textarea className="input dg-letter" rows={8} value={form.letter} onChange={set('letter')} maxLength={2000} placeholder={def.letterHint} />, `${form.letter.length} / 2000`);
  // Adding a song makes it the music; removing it brings back the gift's own tune. The upload can end
  // after they moved on, so this works from the form as it is then.
  const setOwnSong = (song) => setForm((f) => ({ ...f, song, style: { ...f.style, music: song ? 'custom' : def.music } }));
  const styleInput = () => <StyleInput def={def} style={form.style} onChange={set('style')} song={form.song} onSong={setOwnSong} />;
  const steps = [
    { id: 'names', keys: def.invite ? ['toName', 'fromName'] : ['toName', 'fromName', 'date'], title: def.names ? 'Who is getting married?' : 'Who is it for?', body: () => (
      <>
                    <div className="dg-row">
                      {field('toName', def.names?.to || 'Their name', <input className="input" value={form.toName} onChange={set('toName')} placeholder={def.names?.toPh || 'Riya'} maxLength={40} />)}
                      {field('fromName', def.names?.from || 'Your name, as they know you', <input className="input" value={form.fromName} onChange={set('fromName')} placeholder={def.names?.fromPh || 'Aman'} maxLength={40} />)}
                    </div>
                    {!def.invite && datesInput()}
      </>
    ) },
    def.invite && { id: 'kind', title: 'What kind of wedding is it?', body: () => (
      <>
                        <div className="dg-field">
                          <span className="dg-label">Kind of wedding</span>
                          <div className="dg-pills" role="radiogroup" aria-label="Kind of wedding">
                            {TRADITIONS.map((t) => <button type="button" key={t.id} role="radio" aria-checked={form.invite.tradition === t.id} className={form.invite.tradition === t.id ? 'on' : ''} onClick={() => setTradition(t.id)}>{t.name}</button>)}
                          </div>
                          {TRADITION_BY_ID[form.invite.tradition]?.blessing && (
                            <label className="dg-check"><input type="checkbox" checked={form.invite.ganesh} onChange={(e) => setInvite('ganesh', e.target.checked)} /><span>Show “<bdi>{TRADITION_BY_ID[form.invite.tradition].blessing}</bdi>” at the top</span></label>
                          )}
                        </div>
                        <div className="dg-field">
                          <span className="dg-label">Language of the invitation</span>
                          <div className="dg-pills" role="radiogroup" aria-label="Language of the invitation">
                            {INVITE_LANGS.map((l) => <button type="button" key={l.id} role="radio" aria-checked={form.invite.lang === l.id} className={form.invite.lang === l.id ? 'on' : ''} onClick={() => setLang(l.id)}>{l.name}</button>)}
                          </div>
                          <small className="dg-hint">Headings, dates, usual function names and the reply form change. Your own names and message stay as you type them.</small>
                        </div>
      </>
    ) },
    def.invite && { id: 'place', keys: ['date', 'venue', 'map'], title: 'When and where?', body: () => (
      <>
                        {datesInput()}
                        {field('venue', 'Venue', <input className="input" value={form.invite.venue} onChange={(e) => setInvite('venue', e.target.value)} maxLength={100} placeholder="The Grand Lotus Banquet" />)}
                        {field('address', 'Address (optional)', <textarea className="input" rows={2} value={form.invite.address} onChange={(e) => setInvite('address', e.target.value)} maxLength={200} placeholder="Sector 18, Noida, Uttar Pradesh" />)}
                        <div className="dg-row">
                          {field('hashtag', 'Wedding hashtag (optional)', <input className="input" value={form.invite.hashtag} onChange={(e) => setInvite('hashtag', e.target.value.replace(/\s+/g, ''))} maxLength={41} placeholder={`#${(form.toName || def.names.toPh).split(' ')[0]}Weds${(form.fromName || def.names.fromPh).split(' ')[0]}`} />, 'Leave empty and we make one from your names.')}
                        </div>
                        {field('map', 'Google Maps link (optional)', <input className="input" inputMode="url" value={form.invite.map} onChange={(e) => setInvite('map', e.target.value)} placeholder="https://maps.app.goo.gl/…" />, mapHint)}
      </>
    ) },
    { id: 'theme', title: def.invite ? 'Choose your card' : 'Choose a theme', hint: def.invite ? 'The doors, the pictures and the colours of the whole invitation.' : "The gift's own colours, or one of 10 royal themes with its own shades.", body: () => <ThemePicker def={def} style={form.style} onChange={set('style')} /> },
    def.invite && { id: 'song', optional: true, title: 'Your song', hint: 'Add the song that is yours. It plays when guests open the invitation.', body: styleInput },
    def.invite
      ? { id: 'letter', keys: ['photos', 'letter'], title: 'Your message and photos', body: () => <>{letterInput()}{photosInput()}</> }
      : { id: 'photos', keys: ['photos'], title: 'Add your photos', body: photosInput },
    !def.invite && { id: 'letter', keys: ['letter'], title: 'Write your letter', hint: 'A few honest lines are enough.', body: letterInput },
    def.invite && { id: 'events', keys: ['events'], title: 'Your functions', hint: 'Leave any you do not have empty.', body: () => <>{pick('events').map(sectionInput)}{errors.events && <span className="dg-err">{errors.events}</span>}</> },
    def.invite && { id: 'family', optional: true, title: 'Your families', body: () => pick('family1', 'family2').map(sectionInput) },
    def.invite && { id: 'guests', optional: true, keys: ['contacts'], title: 'Good to know for guests', body: () => (
      <>
                        {def.sections.filter((x) => !['events', 'family1', 'family2'].includes(x.key)).map(sectionInput)}
                        <label className="dg-check"><input type="checkbox" checked={form.invite.askFood} onChange={(e) => setInvite('askFood', e.target.checked)} /><span>Ask guests what they eat (veg, non-veg, Jain)</span></label>
                        <div className="dg-field">
                          <span className="dg-label">Family contacts <small>(optional)</small></span>
                          <small className="dg-hint">Guests can call them from the invitation.</small>
                          {form.invite.contacts.map((c, i) => (
                            <div className="dg-row" key={i}>
                              <input className="input" value={c.name} maxLength={40} placeholder={i ? 'Another contact' : 'Amit (bride’s brother)'} aria-label={`Contact ${i + 1} name`} onChange={(e) => setContact(i, { name: e.target.value })} />
                              <input className="input" inputMode="tel" value={c.phone} maxLength={20} placeholder="Mobile number" aria-label={`Contact ${i + 1} number`} onChange={(e) => setContact(i, { phone: e.target.value })} />
                            </div>
                          ))}
                          {errors.contacts && <span className="dg-err">{errors.contacts}</span>}
                        </div>
      </>
    ) },
    ...pairs.map((group, i) => ({ id: `s${i}`, optional: true, title: i ? 'A little more fun' : 'Add the surprises', hint: 'Leave any empty and we add sweet ready-made lines, so every scene still plays.', body: () => group.map(sectionInput) })),
    { id: 'media', optional: true, title: def.invite ? 'Voice and video' : 'Voice, video and music', body: () => (
      <>
        <VoiceRecorder voice={form.voice} onChange={set('voice')} />
        <VideoUpload video={form.video} onChange={set('video')} />
        {!def.invite && styleInput()}
      </>
    ) },
    !def.invite && { id: 'ending', optional: true, title: 'How should it end?', body: () => (
      <>
                    {def.question && field('question', def.question.label, <input className="input" value={form.question} onChange={set('question')} maxLength={80} />, 'Shown near the end with the answer buttons. We show you their answer.')}
                    {field('finalLine', 'Your last line (optional)', <input className="input" value={form.finalLine} onChange={set('finalLine')} maxLength={160} placeholder="See you at 8, wear the red dress 😉" />, 'Shown on the final screen, after the fireworks.')}
      </>
    ) },
    { id: 'finish', keys: ['lockDate', 'password', 'senderPhone'], title: 'Last step', hint: `Nothing to pay now. You pay ₹${MOMENT_PRICE} on WhatsApp only after you have seen it.`, body: () => (
      <>
                    {def.invite && field('finalLine', 'Your last line (optional)', <input className="input" value={form.finalLine} onChange={set('finalLine')} maxLength={160} placeholder="See you at 8, wear the red dress 😉" />, 'Shown on the final screen, after the fireworks.')}
                    {field('senderPhone', 'Your mobile number', <input className="input" inputMode="numeric" value={form.senderPhone} onChange={set('senderPhone')} placeholder="10-digit mobile" maxLength={14} />, 'Only for your payment. They never see it.')}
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
                          <small className="dg-hint">Tell them the password separately. Our team can see it too, so we can help if they forget it.</small>
                        </>
                      )}
                      {errors.password && <span className="dg-err">{errors.password}</span>}
                    </div>
      </>
    ) },
  ].filter(Boolean);
  const now = steps[Math.min(step, steps.length - 1)];
  const last = step >= steps.length - 1;
  const errors = Object.fromEntries(Object.entries(allErrors).filter(([k]) => steps.some((x) => tried.has(x.id) && x.keys?.includes(k))));

  function datesInput() {
    return (
      <>
                    {(def.date || def.age) && (
                      <div className="dg-row">
                        {def.date && field('date', def.date.label, <input className="input" type="date" value={form.date} {...(def.date.future ? { min: today } : { max: today })} onChange={set('date')} />, def.date.required ? '' : 'Optional. Shows how long it has been.')}
                        {def.invite && field('time', 'Time (India time)', <input className="input" type="time" value={form.invite.time} onChange={(e) => setInvite('time', e.target.value)} />)}
                        {def.age && field('age', 'Which birthday? (optional)', <input className="input" type="number" min="1" max="120" value={form.age} onChange={set('age')} placeholder="25" />, 'Shown on the cake.')}
                      </div>
                    )}
      </>
    );
  }

  function show(i) {
    setStep(i);
    setTimeout(() => { stepHead.current?.focus({ preventScroll: true }); document.querySelector('.gw-body')?.scrollTo(0, 0); }, 0);
  }
  const forward = () => {
    if (now.keys?.some((k) => allErrors[k])) {
      setTried((t) => new Set([...t, now.id]));
      setTimeout(() => document.querySelector('.gw-body .dg-err')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 50);
      return;
    }
    if (last) submit(); else show(step + 1);
  };
  // The form has its own address (?make=1), so the phone's back button closes it and an ad can open it directly.
  const open = Boolean(editCode) || params.has('make');
  const opened = useRef(false);
  const make = () => {
    opened.current = true;
    setParams((p) => { p.set('make', '1'); return p; }, { preventScrollReset: true });
  };
  const close = () => {
    if (editCode) navigate(`/m/${editCode}?k=${editKey}`);
    else if (opened.current) { opened.current = false; navigate(-1); }
    else setParams((p) => { p.delete('make'); return p; }, { replace: true, preventScrollReset: true });
  };
  const wearTheme = (id, shade) => {
    const t = ROYAL_BY_ID[id];
    setForm((f) => ({ ...f, style: { ...f.style, theme: id, shade, ...(t && !def.invite ? { font: t.font, fx: t.fx } : {}) } }));
    setDemo(null);
    make();
  };

  const submit = async () => {
    setTried(new Set(steps.map((x) => x.id)));
    setError('');
    const wrong = formErrors(def, form);
    const at = steps.findIndex((x) => x.keys?.some((k) => wrong[k]));
    if (at >= 0) { show(at); return; }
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


  const blocked = Boolean(editCode && !form.toName && error);
  return (
    <>
      <Seo title={def.title} description={`${def.blurb} Preview free, ₹${MOMENT_PRICE}.`} path={`/digital-gifts/${def.slug}`}
        schema={breadcrumbSchema([{ name: 'Home', path: '/' }, { name: 'Digital Gifts', path: '/digital-gifts' }, { name: def.name, path: `/digital-gifts/${def.slug}` }])} />
      {!editCode && (def.invite
        ? <WeddingStudio def={def} started={started} faq={FAQ} bride={form.toName} groom={form.fromName} onNames={(key, value) => setForm((f) => ({ ...f, [key]: value }))}
          onMake={make} onDemo={(theme) => setDemo(theme)} onUse={(theme) => wearTheme(theme, null)} />
        : <GiftLanding def={def} length={lengthLabel(def)} started={started} faq={FAQ} onMake={make} onDemo={(theme = '') => setDemo(theme)} />)}
      {open && (
        <Wizard onClose={close} busy={preview || demo !== null}>
          <header className="gw-head">
            <button type="button" className="gw-x" onClick={close} aria-label="Close the form"><X size={20} /></button>
            <span>{editCode ? `Edit your ${def.name}` : def.name}<small>Step {step + 1} of {steps.length}</small></span>
            <button type="button" className="gw-see" onClick={() => setPreview(true)} disabled={loading || blocked}><Eye size={16} /> Preview</button>
          </header>
          <div className="gw-progress" role="progressbar" aria-label="Form progress" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={step + 1}><i style={{ width: `${((step + 1) / steps.length) * 100}%` }} /></div>
          <div className="gw-main">
            <form className="gw-form" noValidate onSubmit={(e) => { e.preventDefault(); if (!saving && !loading && !blocked) forward(); }}>
              <div className="gw-body">
                {loading ? <p><Loader2 className="spin" size={18} /> Loading your gift…</p> : !blocked && (
                  <>
                    <h2 ref={stepHead} tabIndex={-1}>{now.title}{now.optional && <small>Optional</small>}</h2>
                    {now.hint && <p className="gw-hint">{now.hint}</p>}
                    {/* Every step stays in place, so an upload or a recording keeps going when they move on. */}
                    {steps.map((x) => <div key={x.id} className="gw-step" hidden={x.id !== now.id}>{x.body()}</div>)}
                  </>
                )}
                <input type="text" name="website" value={form.website} onChange={set('website')} tabIndex={-1} autoComplete="off" className="dg-hp" aria-hidden="true" />
                {error && <p className="dg-err dg-err-box" role="alert">{error}</p>}
              </div>
              <footer className="gw-foot">
                {step > 0 && <button type="button" className="gw-back" onClick={() => show(step - 1)} aria-label="Back"><ArrowLeft size={18} /></button>}
                {now.optional && <button type="button" className="gw-skip" onClick={() => show(steps.length - 1)}>Skip to the end</button>}
                <button type="submit" className="gw-next" disabled={saving || loading || blocked}>
                  {saving ? <Loader2 className="spin" size={18} /> : null}
                  {last ? (editCode ? 'Save and see it' : 'Get my free preview') : 'Next'} {!saving && <ArrowRight size={18} />}
                </button>
              </footer>
            </form>
            <aside className="gw-side"><ThemeCard def={def} form={form} /><small>Changes as you type. Tap Preview to watch all of it.</small></aside>
          </div>
        </Wizard>
      )}
      {preview && <LivePreview def={def} form={form} onClose={() => setPreview(false)} />}
      {demo !== null && <Demo key={demo} def={def} theme={demo} names={def.invite ? names : undefined} onUse={wearTheme} onClose={() => setDemo(null)} />}
    </>
  );
}

/** The form's own full screen, over the page. */
function Wizard({ onClose, busy, children }) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [busy]);
  useEffect(() => {
    if (busy) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);
  return createPortal(<div className="gw" role="dialog" aria-modal="true" aria-label="Make your gift">{children}</div>, document.body);
}
