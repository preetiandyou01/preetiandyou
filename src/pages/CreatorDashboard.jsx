import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, Hourglass, MessageCircle, Sparkles } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { artistApi, connectArtist } from '../lib/artistApi';
import { formatPrice as rupees } from '../lib/format';
import { Seo } from '../lib/seo';
import { CREATOR_RATE, FOLLOWER_OFF } from './Creators';
import '../styles/creators.css';

// /creators/dashboard: apply, see approval status, then the creator's code, share link,
// orders and commission. Signs in with the normal customer account (same session as /artist).
const SITE = 'https://www.preetiandyou.com';
const HERE = '/creators/dashboard';
const FOLLOWERS = [['under-5k', 'Under 5k'], ['5k-20k', '5k – 20k'], ['20k-100k', '20k – 1 lakh'], ['100k-plus', '1 lakh+']];
const PLATFORMS = [['instagram', 'Instagram'], ['youtube', 'YouTube'], ['facebook', 'Facebook'], ['other', 'Other']];
const STATUS_LABEL = { earned: 'Earned', pending: 'Waiting for payment', cancelled: 'Cancelled' };
const when = (iso) => (iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

function useCopy() {
  const [copied, setCopied] = useState('');
  const copy = async (key, value) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      setTimeout(() => setCopied(''), 1800);
    } catch { /* clipboard blocked: the text is on screen to copy by hand */ }
  };
  return [copied, copy];
}

function ApplyForm({ user, previous, onDone }) {
  const [form, setForm] = useState(() => ({
    name: previous?.name || [user?.firstName, user?.lastName].filter(Boolean).join(' '),
    phone: user?.phone || '',
    city: '',
    platform: previous?.platform || 'instagram',
    handle: previous?.handle || '',
    followers: '',
    niche: '',
    wantedCode: '',
    upi: previous?.upi || '',
    about: '',
  }));
  const [state, setState] = useState({ sending: false, error: '' });
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const submit = async (e) => {
    e.preventDefault();
    setState({ sending: true, error: '' });
    try {
      await artistApi('creator.apply', form);
      onDone();
    } catch (error) {
      setState({ sending: false, error: error.message });
    }
  };

  return (
    <form className="cr-form" onSubmit={submit}>
      <h2>Apply to the creator program</h2>
      <p className="cr-muted">Takes 2 minutes. We check your page and WhatsApp you within 2–3 days.</p>
      <div className="cr-grid">
        <label>Your name<input className="input" required value={form.name} onChange={(e) => set({ name: e.target.value })} autoComplete="name" /></label>
        <label>WhatsApp number<input className="input" required inputMode="tel" value={form.phone} onChange={(e) => set({ phone: e.target.value })} autoComplete="tel" placeholder="10-digit number" /></label>
        <label>Where do you post?
          <select className="input" value={form.platform} onChange={(e) => set({ platform: e.target.value })}>
            {PLATFORMS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </select>
        </label>
        <label>Your handle or channel<input className="input" required value={form.handle} onChange={(e) => set({ handle: e.target.value })} placeholder="@yourname" /></label>
        <label>Followers
          <select className="input" required value={form.followers} onChange={(e) => set({ followers: e.target.value })}>
            <option value="">Choose</option>
            {FOLLOWERS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </select>
        </label>
        <label>City (optional)<input className="input" value={form.city} onChange={(e) => set({ city: e.target.value })} autoComplete="address-level2" /></label>
        <label>Your content (optional)<input className="input" value={form.niche} onChange={(e) => set({ niche: e.target.value })} placeholder="Lifestyle, couples, fashion…" /></label>
        <label>Code you would like (optional)<input className="input cr-code-input" value={form.wantedCode} onChange={(e) => set({ wantedCode: e.target.value.toUpperCase() })} placeholder={`YOURNAME${FOLLOWER_OFF}`} maxLength={15} /></label>
        <label>UPI ID for payments (optional)<input className="input" value={form.upi} onChange={(e) => set({ upi: e.target.value })} placeholder="name@okaxis" /></label>
      </div>
      <label>Anything else? (optional)<textarea className="input" rows={3} value={form.about} onChange={(e) => set({ about: e.target.value })} placeholder="Links to a post you are proud of, ideas for us…" /></label>
      {state.error && <p className="cr-error" role="alert">{state.error}</p>}
      <button className="btn btn-primary btn-lg" type="submit" disabled={state.sending}>{state.sending ? 'Sending…' : 'Send application'}</button>
    </form>
  );
}

function UpiForm({ creator, onSaved }) {
  const [upi, setUpi] = useState(creator.upi);
  const [state, setState] = useState('');
  const save = async (e) => {
    e.preventDefault();
    setState('saving');
    try {
      await artistApi('creator.upi', { upi });
      setState('saved');
      onSaved();
    } catch (error) {
      setState(error.message);
    }
  };
  return (
    <form className="cr-upi" onSubmit={save}>
      <label htmlFor="cr-upi">UPI ID for your payments</label>
      <div>
        <input id="cr-upi" className="input" value={upi} onChange={(e) => setUpi(e.target.value)} placeholder="name@okaxis" />
        <button className="btn btn-outline" type="submit" disabled={state === 'saving'}>{state === 'saved' ? <><Check size={14} /> Saved</> : 'Save'}</button>
      </div>
      {state && !['saving', 'saved'].includes(state) && <p className="cr-error">{state}</p>}
    </form>
  );
}

function Dashboard({ creator, earnings, reload }) {
  const [copied, copy] = useCopy();
  const link = `${SITE}/?code=${creator.code}`;
  const caption = `My favourite personalised gifts are from @preetiandyou 💝 Photo frames, hampers and more, free delivery on orders of ₹500+. Use my code ${creator.code} for ${creator.off}% off: ${link}`;
  const e = earnings || { orders: [], payouts: [] };

  return (
    <>
      <section className="cr-dash-hero">
        <span className="cr-kicker"><Sparkles size={14} /> Creator dashboard</span>
        <h1>Hi {creator.name.split(' ')[0]}!</h1>
        {creator.status === 'paused' && <p className="cr-warn">Your code is paused right now, so it does not work at checkout. Please WhatsApp us.</p>}
        <div className="cr-mycode">
          <div>
            <small>Your code</small>
            <b>{creator.code}</b>
            <span>{creator.off}% off for followers · {creator.rate}% commission for you</span>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => copy('code', creator.code)}>{copied === 'code' ? <><Check size={15} /> Copied</> : <><Copy size={15} /> Copy code</>}</button>
        </div>
        <div className="cr-share">
          <p><b>Your link</b> (the code is applied automatically):</p>
          <code>{link}</code>
          <div className="cr-share-actions">
            <button type="button" className="btn btn-outline" onClick={() => copy('link', link)}>{copied === 'link' ? <><Check size={14} /> Copied</> : <><Copy size={14} /> Copy link</>}</button>
            <button type="button" className="btn btn-outline" onClick={() => copy('caption', caption)}>{copied === 'caption' ? <><Check size={14} /> Copied</> : <><Copy size={14} /> Copy a caption</>}</button>
            <a className="btn btn-outline" href={`https://wa.me/?text=${encodeURIComponent(caption)}`} target="_blank" rel="noreferrer"><MessageCircle size={14} /> Share on WhatsApp</a>
          </div>
        </div>
      </section>

      <section className="cr-stats" aria-label="Your earnings">
        <div><small>Orders</small><b>{e.sales || 0}</b></div>
        <div><small>Sales</small><b>{rupees(e.salesValue || 0)}</b></div>
        <div><small>Earned</small><b>{rupees(e.earned || 0)}</b></div>
        <div><small>Waiting</small><b>{rupees(e.pending || 0)}</b></div>
        <div><small>Paid to you</small><b>{rupees(e.paidOut || 0)}</b></div>
        <div className="cr-stat-main"><small>To be paid</small><b>{rupees(e.balance || 0)}</b></div>
      </section>
      <p className="cr-muted cr-note">“Waiting” is commission on orders not paid yet (Cash on Delivery orders count once delivered). Cancelled orders earn nothing.</p>

      <section className="cr-card">
        <h2>Orders with your code</h2>
        {e.orders.length ? (
          <div className="cr-table" role="table">
            <div className="cr-tr cr-th" role="row"><span role="columnheader">Date</span><span role="columnheader">Order</span><span role="columnheader">Amount</span><span role="columnheader">You earn</span><span role="columnheader">Status</span></div>
            {e.orders.map((o) => (
              <div className={`cr-tr s-${o.status}`} role="row" key={o.order}>
                <span role="cell">{when(o.createdAt)}</span>
                <span role="cell">{o.order}</span>
                <span role="cell">{rupees(o.amount)}</span>
                <span role="cell"><b>{rupees(o.commission)}</b></span>
                <span role="cell" className="cr-status">{STATUS_LABEL[o.status]}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="cr-muted">No orders yet. Share your link in a reel or story to get your first sale!</p>
        )}
      </section>

      <section className="cr-card">
        <h2>Payments to you</h2>
        {e.payouts.length ? (
          <ul className="cr-payouts">
            {[...e.payouts].reverse().map((p) => <li key={p.paidAt}><span>{when(p.paidAt)}{p.note ? ` · ${p.note}` : ''}</span><b>{rupees(p.amount)}</b></li>)}
          </ul>
        ) : <p className="cr-muted">No payments yet.</p>}
        <UpiForm creator={creator} onSaved={reload} />
      </section>
    </>
  );
}

export default function CreatorDashboard() {
  const { user, loading: storeLoading } = useStore();
  const [state, setState] = useState({ loading: true, data: null, error: null });

  const load = useCallback(async () => {
    try {
      setState({ loading: false, data: await artistApi('creator.me'), error: null });
    } catch (error) {
      setState({ loading: false, data: null, error });
    }
  }, []);

  useEffect(() => {
    if (storeLoading || !user) return;
    connectArtist().then(load).catch((error) => setState({ loading: false, data: null, error }));
  }, [user, storeLoading, load]);

  const shell = (children) => (
    <div className="cr cr-dash">
      <Seo title="Creator dashboard" noindex />
      {children}
    </div>
  );

  if (storeLoading || (user && state.loading)) return shell(<div className="spinner" />);
  if (!user) {
    return shell(
      <section className="cr-card cr-center">
        <span className="cr-kicker"><Sparkles size={14} /> Creator program</span>
        <h1>Earn {CREATOR_RATE}% with your own code</h1>
        <p className="cr-muted">Log in or create a free account to apply. You will use the same login to see your code and earnings.</p>
        <div className="cr-cta">
          <Link className="btn btn-primary btn-lg" to={`/register?redirect=${encodeURIComponent(HERE)}`}>Create account</Link>
          <Link className="btn btn-outline btn-lg" to={`/login?redirect=${encodeURIComponent(HERE)}`}>Log in</Link>
        </div>
        <Link className="cr-back" to="/creators?about=1">How the program works</Link>
      </section>
    );
  }
  if (state.error) {
    return shell(
      <section className="cr-card cr-center">
        <h1>The creator section did not open</h1>
        <p className="cr-muted">{state.error.message}</p>
        {state.error.code === 'signed_out' && <Link className="btn btn-primary" to={`/login?redirect=${encodeURIComponent(HERE)}`}>Log in again</Link>}
      </section>
    );
  }

  const { creator, earnings } = state.data || {};
  if (!creator) return shell(<ApplyForm user={user} onDone={load} />);
  if (creator.status === 'rejected') {
    return shell(
      <>
        <p className="cr-warn">Your last application was not approved.{creator.remark ? ` Reason: ${creator.remark}` : ''} You can apply again.</p>
        <ApplyForm user={user} previous={creator} onDone={load} />
      </>
    );
  }
  if (creator.status === 'pending') {
    return shell(
      <section className="cr-card cr-center">
        <Hourglass size={30} className="cr-icon" aria-hidden="true" />
        <h1>Thank you, {creator.name.split(' ')[0]}!</h1>
        <p className="cr-muted">We have your application for @{creator.handle}. We will check your page and WhatsApp you within 2–3 days. Your code and earnings will appear here.</p>
        <Link className="btn btn-outline" to="/shop">Browse gifts you could share</Link>
      </section>
    );
  }
  return shell(<Dashboard creator={creator} earnings={earnings} reload={load} />);
}
