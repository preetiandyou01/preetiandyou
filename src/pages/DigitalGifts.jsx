import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Check, ChevronRight, Clock, Eye, ImagePlus, Link2, Loader2, Lock, PenLine, Send, Smartphone, X } from 'lucide-react';
import { Breadcrumbs } from '../components/Common';
import { Seo } from '../lib/seo';
import { breadcrumbSchema } from '../lib/structuredData';
import { MOMENTS, MOMENT_BY_SLUG, MOMENT_LIVE_DAYS, MOMENT_MAX_PHOTOS, MOMENT_PRICE, nextNewYear } from '../data/moments';
import { momentApi, myMoments, rememberMoment, uploadMomentPhoto } from '../lib/momentApi';

const FAQ = [
  ['Can I see it before I pay?', `Yes. Fill it in and watch the whole gift free, exactly as they will see it. Pay ₹${MOMENT_PRICE} only if you like it.`],
  ['How do I pay?', `Tap "Pay ₹${MOMENT_PRICE} on WhatsApp" on your preview. We send you our UPI details, and switch your link on as soon as the payment comes in.`],
  ['How do I send it?', 'Once it is on, send the link on WhatsApp, Instagram or anywhere. They open it on their phone; no app needed.'],
  ['How long does it stay live?', `${MOMENT_LIVE_DAYS} days from the day it is switched on. They can open it as many times as they like.`],
  ['Can it open at exactly midnight?', 'Yes, for New Year and Birthday gifts. If they open the link early, they see a countdown to midnight.'],
  ['Who can see our photos?', 'Only people who have the link. Gifts are never listed on our website or in search.'],
  ['Can I change it after paying?', 'Yes. Use the private preview link you got when you made it: it has an Edit button.'],
  ['What if something goes wrong?', `Message us on WhatsApp. If we cannot switch your gift on, you get your ₹${MOMENT_PRICE} back.`],
];

function Mine() {
  const [list] = useState(() => myMoments());
  if (!list.length) return null;
  return (
    <section className="dg-mine container">
      <h2>Your digital gifts</h2>
      <div className="dg-mine-list">
        {list.map((m) => (
          <Link key={m.code} to={`/m/${m.code}?k=${m.key}`}>
            <span>{MOMENTS.find((x) => x.key === m.occasion)?.emoji} {m.name} for {m.toName}</span>
            <small>{m.code} · open preview <ChevronRight size={14} /></small>
          </Link>
        ))}
      </div>
    </section>
  );
}

export function DigitalGifts() {
  const featured = MOMENTS[0];
  const { year } = nextNewYear();
  return (
    <div className="dg-page">
      <Seo
        title="Digital Gifts: personalised gift links from ₹199"
        description="Make a digital gift on your phone: New Year, birthday, anniversary, proposal and more. Your photos and letter, sent as one link. Preview free, ₹199."
        path="/digital-gifts"
        schema={breadcrumbSchema([{ name: 'Home', path: '/' }, { name: 'Digital Gifts', path: '/digital-gifts' }])}
      />
      <section className="dg-hero">
        <div className="container dg-hero-grid">
          <div>
            <Breadcrumbs items={[{ label: 'Digital Gifts' }]} />
            <span className="dg-kicker"><Smartphone size={14} /> Digital gifts · ₹{MOMENT_PRICE}</span>
            <h1>A gift they open on their phone</h1>
            <p>Your photos, your letter and a little surprise, built in five minutes and sent as one link. Watch it free first. Pay only if you love it.</p>
            <div className="dg-hero-cta">
              <Link to={`/digital-gifts/${featured.slug}`} className="btn btn-primary">🎆 Make a New Year {year} gift</Link>
              <a href="#all" className="btn btn-outline">See all 8 gifts</a>
            </div>
            <ul className="dg-ticks">
              <li><Check size={15} /> Free preview</li>
              <li><Check size={15} /> Opens at midnight</li>
              <li><Check size={15} /> Live for {MOMENT_LIVE_DAYS} days</li>
            </ul>
          </div>
          <div className="dg-phone" aria-hidden="true">
            <div className="dg-phone-screen">
              <span className="dg-spark s1">✦</span><span className="dg-spark s2">✧</span><span className="dg-spark s3">✦</span>
              <small>HAPPY NEW YEAR</small>
              <b>{year}</b>
              <i>Riya ✨</i>
              <span className="dg-phone-btn">Start the countdown</span>
            </div>
          </div>
        </div>
      </section>

      <Mine />

      <section className="container dg-section" id="all">
        <h2 className="dg-h2">Pick the occasion</h2>
        <p className="dg-lead">Eight gifts, each ₹{MOMENT_PRICE}. Every one has your photos and a letter in your words.</p>
        <div className="dg-grid">
          {MOMENTS.map((m) => (
            <Link key={m.key} to={`/digital-gifts/${m.slug}`} className={`dg-card dg-c-${m.key}`}>
              {m.badge && <span className="dg-badge">{m.badge}</span>}
              <span className="dg-emoji">{m.emoji}</span>
              <b>{m.name}</b>
              <p>{m.blurb}</p>
              <span className="dg-card-foot">₹{MOMENT_PRICE} <span>Make it <ChevronRight size={15} /></span></span>
            </Link>
          ))}
        </div>
      </section>

      <section className="dg-how">
        <div className="container">
          <h2 className="dg-h2">Three steps, all on your phone</h2>
          <ol className="dg-steps">
            <li><PenLine size={22} /><b>Fill it in</b><span>Their name, a few photos and your letter.</span></li>
            <li><Eye size={22} /><b>Watch it free</b><span>See the whole gift. Pay ₹{MOMENT_PRICE} on WhatsApp only if you like it.</span></li>
            <li><Send size={22} /><b>Send the link</b><span>On WhatsApp or anywhere. It stays live for {MOMENT_LIVE_DAYS} days.</span></li>
          </ol>
        </div>
      </section>

      <section className="container dg-section dg-faq">
        <h2 className="dg-h2">Questions</h2>
        {FAQ.map(([q, a]) => (
          <details key={q}><summary>{q}</summary><p>{a}</p></details>
        ))}
        <p className="dg-lead">Want a real gift too? <Link to="/shop">Shop gifts and hampers</Link>.</p>
      </section>
    </div>
  );
}

const draftKey = (slug) => `preetiandyou.momentDraft.${slug}`;
const emptyForm = (def) => {
  const ny = nextNewYear();
  return {
    toName: '', fromName: '', letter: '', photos: [], items: '', question: def.fields.question?.default || '',
    date: '', age: '', lock: Boolean(def.fields.lock && !def.fields.lock.date), lockDate: '', senderPhone: '', website: '',
    opensAt: def.key === 'newyear' ? ny.opensAt : '',
  };
};
/** Midnight India time at the start of a yyyy-mm-dd day. */
const istMidnight = (day) => (day ? new Date(`${day}T00:00:00+05:30`).toISOString() : '');

function formErrors(def, f) {
  const e = {};
  if (!f.toName.trim()) e.toName = 'Who is it for?';
  if (!f.fromName.trim()) e.fromName = 'Your name, as they know you.';
  if (f.letter.trim().length < 10) e.letter = 'Write at least a line.';
  if (f.photos.length < (def.minPhotos || 0)) e.photos = 'Add at least one photo.';
  if (def.fields.date?.required && !f.date) e.date = 'Pick the date.';
  if (def.fields.lock?.date && f.lock && !f.lockDate) e.lockDate = 'Pick their birthday.';
  if (!/^[6-9]\d{9}$/.test(String(f.senderPhone).replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, ''))) e.senderPhone = 'Your 10-digit mobile, so we can confirm your payment.';
  return e;
}

function Photos({ photos, onChange, hint, error }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(0);
  const [failed, setFailed] = useState('');
  const add = async (files) => {
    setFailed('');
    const room = MOMENT_MAX_PHOTOS - photos.length;
    const list = [...files].slice(0, room);
    if (!list.length) return;
    setBusy(list.length);
    let current = photos;
    for (const file of list) {
      try {
        const url = await uploadMomentPhoto(file);
        current = [...current, url];
        onChange(current);
      } catch (err) {
        setFailed(err.message);
      }
      setBusy((b) => b - 1);
    }
  };
  const move = (i) => { const next = [...photos]; [next[i - 1], next[i]] = [next[i], next[i - 1]]; onChange(next); };
  return (
    <div className="dg-field">
      <span className="dg-label">Photos</span>
      <small className="dg-hint">{hint}</small>
      <div className="dg-photos">
        {photos.map((src, i) => (
          <figure key={src}>
            <img src={src} alt={`Photo ${i + 1}`} />
            {i === 0 && <span className="dg-first">First</span>}
            <button type="button" className="dg-photo-x" onClick={() => onChange(photos.filter((p) => p !== src))} aria-label={`Remove photo ${i + 1}`}><X size={14} /></button>
            {i > 0 && <button type="button" className="dg-photo-left" onClick={() => move(i)} aria-label={`Move photo ${i + 1} earlier`}><ArrowLeft size={14} /></button>}
          </figure>
        ))}
        {Array.from({ length: busy }, (_, i) => <figure key={`busy-${i}`} className="dg-photo-busy"><Loader2 className="spin" size={20} /></figure>)}
        {photos.length + busy < MOMENT_MAX_PHOTOS && (
          <button type="button" className="dg-photo-add" onClick={() => input.current?.click()}>
            <ImagePlus size={22} /> Add photos
          </button>
        )}
      </div>
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
      {(error || failed) && <span className="dg-err">{failed || error}</span>}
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
        if (saved) return { ...emptyForm(def), ...saved, website: '' };
      } catch { /* ignore */ }
    }
    return emptyForm(def);
  });
  const [loading, setLoading] = useState(Boolean(editCode));
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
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
        setForm({
          ...emptyForm(def), toName: g.toName, fromName: g.fromName, letter: g.letter, photos: g.photos, items: g.items.join('\n'),
          question: g.question, date: g.date, age: g.age ?? '', opensAt: g.opensAt, lock: Boolean(g.opensAt),
          lockDate: g.opensAt && def.fields.lock?.date ? new Date(new Date(g.opensAt).getTime() + 5.5 * 3600_000).toISOString().slice(0, 10) : '',
          senderPhone: out.senderPhone || '',
        });
      })
      .catch((err) => alive && setError(err.message))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [def, editCode, editKey]);

  // Keep a draft while they type, so a refresh does not lose the letter.
  useEffect(() => {
    if (!def || editCode || !form) return;
    try { localStorage.setItem(draftKey(def.slug), JSON.stringify({ ...form, website: '' })); } catch { /* private mode */ }
  }, [def, editCode, form]);

  if (!def) return <Navigate to="/digital-gifts" replace />;

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e && e.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e }));
  const errors = tried ? formErrors(def, form) : {};
  const ny = nextNewYear();

  const submit = async (e) => {
    e.preventDefault();
    setTried(true);
    setError('');
    if (Object.keys(formErrors(def, form)).length) {
      setTimeout(() => document.querySelector('.dg-err')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 50);
      return;
    }
    const opensAt = !def.fields.lock || !form.lock ? '' : def.fields.lock.date ? istMidnight(form.lockDate) : ny.opensAt;
    const body = {
      occasion: def.key, toName: form.toName, fromName: form.fromName, letter: form.letter, photos: form.photos,
      items: form.items.split('\n'), question: form.question, date: form.date, age: form.age, opensAt,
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

  const f = def.fields;
  const field = (key, label, input, hint) => (
    <label className="dg-field">
      <span className="dg-label">{label}</span>
      {hint && <small className="dg-hint">{hint}</small>}
      {input}
      {errors[key] && <span className="dg-err">{errors[key]}</span>}
    </label>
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
                <div className="dg-row">
                  {field('toName', 'Who is it for?', <input className="input" value={form.toName} onChange={set('toName')} placeholder="Riya" maxLength={40} />)}
                  {field('fromName', 'Your name, as they know you', <input className="input" value={form.fromName} onChange={set('fromName')} placeholder="Aman" maxLength={40} />)}
                </div>
                <Photos photos={form.photos} onChange={set('photos')} hint={def.photoHint} error={errors.photos} />
                {f.date && field('date', f.date.label, <input className="input" type="date" value={form.date} max={today} onChange={set('date')} />)}
                {f.age && field('age', f.age.label, <input className="input" type="number" min="1" max="120" value={form.age} onChange={set('age')} placeholder="25" />, f.age.hint)}
                {f.items && field('items', f.items.label, <textarea className="input" rows={5} value={form.items} onChange={set('items')} placeholder={f.items.placeholder} />, f.items.hint)}
                {field('letter', 'Your letter', <textarea className="input dg-letter" rows={8} value={form.letter} onChange={set('letter')} maxLength={2000} placeholder={def.letterHint} />, `${form.letter.length} / 2000`)}
                {f.question && field('question', f.question.label, <input className="input" value={form.question} onChange={set('question')} maxLength={80} />, 'Shown at the very end with the answer buttons. We show you their answer.')}
                {f.lock && (
                  <div className="dg-field dg-lock">
                    <label className="dg-check">
                      <input type="checkbox" checked={form.lock} onChange={set('lock')} />
                      <span><Lock size={14} /> {f.lock.date ? f.lock.label : `Open at midnight on 1 January ${ny.year}`}</span>
                    </label>
                    <small className="dg-hint">{f.lock.hint}</small>
                    {f.lock.date && form.lock && (
                      <>
                        <input className="input" type="date" value={form.lockDate} min={today} onChange={set('lockDate')} />
                        {errors.lockDate && <span className="dg-err">{errors.lockDate}</span>}
                      </>
                    )}
                  </div>
                )}
                {field('senderPhone', 'Your mobile number', <input className="input" inputMode="numeric" value={form.senderPhone} onChange={set('senderPhone')} placeholder="10-digit mobile" maxLength={14} />, 'Only for your payment. They never see it.')}
                <input type="text" name="website" value={form.website} onChange={set('website')} tabIndex={-1} autoComplete="off" className="dg-hp" aria-hidden="true" />
                {error && <p className="dg-err dg-err-box" role="alert">{error}</p>}
                <button type="submit" className="btn btn-primary dg-submit" disabled={saving || Boolean(editCode && !form.toName && error)}>
                  {saving ? <Loader2 className="spin" size={18} /> : <Eye size={18} />} {editCode ? 'Save and see it' : 'See your gift free'}
                </button>
                <p className="dg-small">Nothing to pay now. You pay ₹{MOMENT_PRICE} on WhatsApp only after you have seen it.</p>
              </>
            )}
          </form>
          <aside className="dg-side">
            <div className={`dg-side-card dg-c-${def.key}`}>
              <span className="dg-emoji">{def.emoji}</span>
              <b>{def.name} gift · ₹{MOMENT_PRICE}</b>
              <p>What's inside</p>
              <ul>{def.inside.map((x) => <li key={x}><Check size={14} /> {x}</li>)}</ul>
              <ul className="dg-side-facts">
                <li><Eye size={14} /> Free preview before you pay</li>
                <li><Link2 size={14} /> One link, opens on any phone</li>
                <li><Clock size={14} /> Live for {MOMENT_LIVE_DAYS} days</li>
              </ul>
            </div>
            <Link to="/digital-gifts" className="dg-other">← Other occasions</Link>
          </aside>
        </div>
      </div>
    </div>
  );
}
