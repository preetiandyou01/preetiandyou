import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Gift, MapPin, MessageCircle, Copy, Check, Lock, Clock, ShieldCheck } from 'lucide-react';
import { giftFormErrors, giftUrl } from '../lib/giftApi';

const STORE_WHATSAPP = '917303757736';
const money = (n) => `₹${Math.round(n || 0).toLocaleString('en-IN')}`;

/** Choose how the gift reaches them: to an address you know, or as a link they open. */
export function DeliveryModeTabs({ mode, onChange }) {
  return (
    <div className="gl-tabs" role="radiogroup" aria-label="How should the gift reach them?">
      <button type="button" role="radio" aria-checked={mode === 'address'} className={mode === 'address' ? 'on' : ''} onClick={() => onChange('address')}>
        <MapPin size={18} />
        <span><b>Deliver to an address</b><small>You know where to send it</small></span>
      </button>
      <button type="button" role="radio" aria-checked={mode === 'gift'} className={mode === 'gift' ? 'on' : ''} onClick={() => onChange('gift')}>
        <Gift size={18} />
        <span><b>Send as a gift link</b><small>No address? They add it themselves</small></span>
        <em>New</em>
      </button>
    </div>
  );
}

/** The sender's details for a gift link. */
export function GiftLinkForm({ value, onChange, showErrors }) {
  const errors = giftFormErrors(value);
  const [touched, setTouched] = useState({});
  const set = (key) => (e) => onChange({ ...value, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const err = (key) => (showErrors || touched[key]) && errors[key];
  const field = (key, label, props = {}, half = false) => (
    <label className={`ck-field ${half ? 'half' : ''} ${err(key) ? 'is-bad' : ''}`}>
      <span>{label}</span>
      <input className="input" value={value[key] || ''} onChange={set(key)} onBlur={() => setTouched((t) => ({ ...t, [key]: true }))} {...props} />
      {err(key) && <small className="ck-err">{errors[key]}</small>}
    </label>
  );
  return (
    <div className="card card-body gl-form">
      <div className="gl-how">
        <p className="ck-form-label">How a gift link works</p>
        <ol>
          <li><b>You order now</b> and get a private gift link.</li>
          <li><b>Share it on WhatsApp</b> — no need to ask for their address.</li>
          <li><b>They add their address</b> within 30 days, and we ship it.</li>
        </ol>
      </div>
      <p className="ck-form-label">Your details</p>
      <div className="ck-row">
        {field('senderName', 'Your name *', { autoComplete: 'name' }, true)}
        {field('senderPhone', 'Your mobile *', { inputMode: 'numeric', autoComplete: 'tel-national', placeholder: '10-digit number' }, true)}
      </div>
      {field('senderEmail', 'Your email (optional)', { type: 'email', autoComplete: 'email' })}
      <p className="ck-form-label">Gift for</p>
      {field('recipientName', 'Their name *', { placeholder: 'e.g. Riya' })}
      <label className="ck-field">
        <span>Message on the gift link (optional)</span>
        <textarea className="input" rows={3} maxLength={300} value={value.message || ''} onChange={set('message')} placeholder="Happy birthday! Something small to make you smile 💝" />
      </label>
      <label className="ck-check">
        <input type="checkbox" checked={Boolean(value.surprise)} onChange={set('surprise')} />
        Keep it a surprise — don&apos;t show them what&apos;s inside
      </label>
      <p className="small text-muted gl-private"><ShieldCheck size={13} /> Your number is never shown to them. Their address is never shown to you.</p>
    </div>
  );
}

/** Review step box for a gift link. */
export function GiftLinkSummary({ value, onChange }) {
  return (
    <section className="card card-body ck-box">
      <div className="ck-box-head">
        <h2>Gift link for {value.recipientName}</h2>
        <button type="button" className="btn btn-outline btn-sm" onClick={onChange}>Change</button>
      </div>
      <p className="ck-addr-line">From <b>{value.senderName}</b> · +91 {String(value.senderPhone).replace(/\D/g, '').slice(-10)}</p>
      {value.message && <p className="ck-addr-line">“{value.message}”</p>}
      <p className="ck-addr-line">{value.surprise ? '🤫 Surprise: they will not see what is inside.' : 'They will see the gifts when they open the link.'}</p>
      <p className="ck-eta"><MapPin size={13} /> {value.recipientName} adds the delivery address</p>
    </section>
  );
}

/** Shown after the link is made: share it, and confirm payment with us. */
export function GiftLinkDone({ gift }) {
  const [copied, setCopied] = useState(false);
  const url = giftUrl(gift.code);
  const share = `Hi ${gift.recipientName}! 🎁 I've sent you a gift from Preeti & You. Open this link and add your address so it reaches you:\n${url}`;
  const pay = `Hi Preeti & You! I created gift link ${gift.code} for ${gift.recipientName} (${money(gift.total)}). Please share the payment details.`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt('Copy this link', url);
    }
  };
  return (
    <div className="container gl-done">
      <div className="gl-done-card">
        <div className="gl-done-icon"><Gift size={34} /></div>
        <h1>Your gift link is ready!</h1>
        <p>Send it to <b>{gift.recipientName}</b>. They add their address, and we deliver.</p>
        <div className="gl-link">
          <span>{url}</span>
          <button type="button" className="btn btn-outline btn-sm" onClick={copy}>{copied ? <><Check size={14} /> Copied</> : <><Copy size={14} /> Copy</>}</button>
        </div>
        <p className="small text-muted">Gift code: <b className="gl-code">{gift.code}</b></p>
        <a className="btn btn-primary btn-block gl-wa" href={`https://wa.me/?text=${encodeURIComponent(share)}`} target="_blank" rel="noreferrer">
          <MessageCircle size={17} /> Share the link on WhatsApp
        </a>
        <div className="gl-next">
          <p className="ck-form-label">What happens next</p>
          <ol>
            <li><Lock size={14} /> <span><b>Pay for the gift:</b> tap below and we confirm the payment ({money(gift.total)}) on WhatsApp — UPI or bank transfer.</span></li>
            <li><MapPin size={14} /> <span><b>{gift.recipientName} adds the address</b> from the link.</span></li>
            <li><Clock size={14} /> <span>We make and ship it. If the link is not used in 30 days, we refund you.</span></li>
          </ol>
          <a className="btn btn-outline btn-block" href={`https://wa.me/${STORE_WHATSAPP}?text=${encodeURIComponent(pay)}`} target="_blank" rel="noreferrer">
            <MessageCircle size={16} /> Confirm &amp; pay on WhatsApp
          </a>
        </div>
        <Link className="btn btn-ghost btn-block btn-sm" to="/shop">Continue shopping</Link>
      </div>
    </div>
  );
}
