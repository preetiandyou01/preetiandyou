import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, MessageCircle, Pause, Play, RefreshCw, Trash2, Users, Wallet, X } from 'lucide-react';
import useAdminQuery from './useAdminQuery';
import { Empty, LoadError, Loading, Notice, PanelHead } from './BizCommon';
import { adminApi } from '../../lib/adminApi';

const SITE = 'https://www.preetiandyou.com';
const FILTERS = [['pending', 'New'], ['approved', 'Active'], ['paused', 'Paused'], ['rejected', 'Not approved'], ['all', 'All']];
const FOLLOWERS = { 'under-5k': 'Under 5k', '5k-20k': '5k–20k', '20k-100k': '20k–1L', '100k-plus': '1L+' };
const rupees = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const when = (iso) => (iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
const waNumber = (phone) => {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length === 10 ? `91${digits}` : digits;
};
const profileUrl = (c) => {
  const h = encodeURIComponent(String(c.handle || '').replace(/^@/, ''));
  if (c.platform === 'instagram') return `https://instagram.com/${h}`;
  if (c.platform === 'youtube') return `https://youtube.com/@${h}`;
  if (c.platform === 'facebook') return `https://facebook.com/${h}`;
  return '';
};
const welcomeText = (c) => `Hi ${c.name.split(' ')[0]}! Welcome to the Preeti & You creator program 💝 Your code is ${c.code}: your followers get ${c.off}% off and you earn ${c.rate}% on every order. Your link: ${SITE}/?code=${c.code} . See your sales and earnings here: ${SITE}/creators/dashboard`;

function ApproveForm({ creator, defaults, onDone, setNotice }) {
  const [form, setForm] = useState({ code: creator.code || creator.suggestedCode, off: creator.off ?? defaults.off, rate: creator.rate ?? defaults.rate, existing: false });
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { creator: saved } = await adminApi('creators.approve', { ...form, id: creator.id });
      onDone(saved);
      setNotice({ type: 'success', text: form.existing ? `${saved.name} is approved with your Shopify code ${saved.code}. Send them the welcome message.` : `${saved.name} is approved. Code ${saved.code} is live in Shopify. Send them the welcome message.` });
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="crp-approve" onSubmit={submit}>
      <label>Code<input className="input" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} maxLength={15} required /></label>
      <label>Follower discount %<input className="input" type="number" min="1" max="50" value={form.off} onChange={(e) => setForm({ ...form, off: e.target.value })} required /></label>
      <label>Commission %<input className="input" type="number" min="0" max="30" step="0.5" value={form.rate} onChange={(e) => setForm({ ...form, rate: e.target.value })} required /></label>
      <label className="crp-check"><input type="checkbox" checked={form.existing} onChange={(e) => setForm({ ...form, existing: e.target.checked })} /> I made this code in Shopify myself</label>
      <button className="btn btn-primary btn-sm" type="submit" disabled={busy}><Check size={14} /> {busy ? 'Approving…' : creator.code ? 'Save & turn on' : 'Approve & make code'}</button>
    </form>
  );
}

function Payout({ creator, onDone, setNotice }) {
  const [amount, setAmount] = useState(creator.earnings?.balance > 0 ? String(creator.earnings.balance) : '');
  const [note, setNote] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    if (!window.confirm(`Record a payment of ${rupees(amount)} to ${creator.name}? Pay them by UPI first.`)) return;
    try {
      const { creator: saved } = await adminApi('creators.payout', { id: creator.id, amount, note });
      onDone(saved);
      setNotice({ type: 'success', text: `${rupees(amount)} recorded for ${creator.name}. They can see it in their dashboard.` });
      setAmount('');
      setNote('');
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };
  return (
    <form className="crp-pay" onSubmit={submit}>
      <input className="input" type="number" min="1" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount paid ₹" aria-label="Amount paid" required />
      <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (UPI ref, month)" aria-label="Payment note" />
      <button className="btn btn-outline btn-sm" type="submit"><Wallet size={14} /> Record payment</button>
    </form>
  );
}

/** Admin > Creators: influencer applications, their codes, sales, commission and payments. */
export default function CreatorsPanel({ onCount }) {
  const { data, error, loading, reload } = useAdminQuery('creators.list');
  const [filter, setFilter] = useState('pending');
  const [notice, setNotice] = useState(null);
  const [open, setOpen] = useState(null);

  const creators = useMemo(() => data?.creators || [], [data]);
  const shown = creators.filter((c) => filter === 'all' || c.status === filter);
  const count = (s) => creators.filter((c) => c.status === s).length;
  const totals = creators.reduce((t, c) => ({
    sales: t.sales + (c.earnings?.salesValue || 0),
    orders: t.orders + (c.earnings?.sales || 0),
    owed: t.owed + Math.max(0, c.earnings?.balance || 0),
  }), { sales: 0, orders: 0, owed: 0 });

  // After a change, reload so earnings are worked out again on the server.
  const replace = () => { reload(); };
  const pendingCount = data?.pendingCount;
  useEffect(() => { if (pendingCount !== undefined) onCount?.(pendingCount); }, [pendingCount, onCount]);

  const setStatus = async (c, status) => {
    let remark = '';
    if (status === 'rejected') {
      remark = window.prompt(`Reason for not approving ${c.name} (they will see it, optional):`, '') ?? null;
      if (remark === null) return;
    }
    if (status === 'paused' && !window.confirm(`Pause ${c.name}? Their code ${c.code} will stop working at checkout.`)) return;
    try {
      const { manualCode } = await adminApi('creators.status', { id: c.id, status, remark });
      const codeNote = manualCode && status !== 'rejected' ? ` This code was made in Shopify by hand: turn ${c.code} ${status === 'paused' ? 'off' : 'on'} in Shopify > Discounts too.` : '';
      setNotice({ type: 'success', text: `${c.name}: ${status === 'paused' ? 'paused' : status === 'approved' ? 'active again' : 'not approved'}.${codeNote}` });
      replace();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const remove = async (c) => {
    if (!window.confirm(`Delete ${c.name} from the creator program? Their code will be turned off. This cannot be undone.`)) return;
    try {
      await adminApi('creators.delete', { id: c.id });
      replace();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const copy = async (text, label) => {
    try {
      await navigator.clipboard.writeText(text);
      setNotice({ type: 'success', text: `${label} copied.` });
    } catch {
      setNotice({ type: 'error', text: 'Copy was blocked. Select the text and copy it yourself.' });
    }
  };

  return (
    <div className="biz-panel">
      <PanelHead title="Creators" hint="Influencers who sell with their own code. Approve to make their Shopify code; commission is worked out from orders that used the code. Landing page: preetiandyou.com/creators">
        <a className="btn btn-outline" href="/creators" target="_blank" rel="noreferrer"><ExternalLink size={15} /> Landing page</a>
        <button type="button" className="btn btn-outline" onClick={replace} disabled={loading}><RefreshCw size={15} /> Refresh</button>
      </PanelHead>
      <Notice notice={notice} onClose={() => setNotice(null)} />
      <LoadError error={error} onRetry={reload} />

      {data && (
        <div className="crp-totals">
          <div><small>Active creators</small><b>{count('approved')}</b></div>
          <div><small>Orders with codes</small><b>{totals.orders}</b></div>
          <div><small>Sales from creators</small><b>{rupees(totals.sales)}</b></div>
          <div><small>Commission to pay</small><b>{rupees(totals.owed)}</b></div>
        </div>
      )}

      <div className="biz-chips">
        {FILTERS.map(([k, label]) => (
          <button key={k} type="button" className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{label} ({k === 'all' ? creators.length : count(k)})</button>
        ))}
      </div>

      {loading && !data && <Loading />}
      {data && !shown.length && (
        <section className="biz-card">
          <Empty icon={<Users size={22} />} title={creators.length ? 'Nobody here' : 'No creators yet'}>
            {creators.length ? 'Try another filter.' : 'Run ads or share preetiandyou.com/creators with influencers to get applications.'}
          </Empty>
        </section>
      )}

      <div className="lead-list">
        {shown.map((c) => {
          const e = c.earnings;
          const url = profileUrl(c);
          return (
            <article key={c.id} className="biz-card">
              <div className="biz-card-head">
                <div>
                  <h2>{c.name} {c.code && <span className="crp-code">{c.code}</span>}</h2>
                  <small className="lead-meta">
                    {url ? <a className="link" href={url} target="_blank" rel="noreferrer">@{String(c.handle).replace(/^@/, '')}</a> : `@${c.handle}`}
                    {' '}· {c.platform} · {FOLLOWERS[c.followers] || c.followers}{c.city ? ` · ${c.city}` : ''} · applied {when(c.createdAt)}
                  </small>
                </div>
                <span className={`crp-status s-${c.status}`}>{FILTERS.find(([k]) => k === c.status)?.[1]}</span>
              </div>

              <p className="lead-meta">
                WhatsApp: <a className="link" href={`https://wa.me/${waNumber(c.phone)}`} target="_blank" rel="noreferrer">{c.phone}</a>
                {c.email ? ` · ${c.email}` : ''}{c.upi ? ` · UPI: ${c.upi}` : ' · no UPI yet'}
                {c.niche ? ` · ${c.niche}` : ''}{c.wantedCode ? ` · wants ${c.wantedCode}` : ''}
              </p>
              {c.about && <p className="crp-about">{c.about}</p>}
              {c.remark && <p className="lead-meta">Note to creator: {c.remark}</p>}

              {e && (
                <div className="crp-earn">
                  <span>{e.sales} orders · {rupees(e.salesValue)} sales</span>
                  <span>Earned {rupees(e.earned)}</span>
                  <span>Waiting {rupees(e.pending)}</span>
                  <span>Paid {rupees(e.paidOut)}</span>
                  <b>To pay {rupees(e.balance)}</b>
                </div>
              )}

              {(c.status === 'pending' || c.status === 'rejected' || open === c.id) && (
                <ApproveForm creator={c} defaults={data.defaults} onDone={() => { setOpen(null); replace(); }} setNotice={setNotice} />
              )}

              <div className="rvp-actions">
                {c.status === 'approved' && (
                  <>
                    <a className="btn btn-primary btn-sm" href={`https://wa.me/${waNumber(c.phone)}?text=${encodeURIComponent(welcomeText(c))}`} target="_blank" rel="noreferrer"><MessageCircle size={14} /> Send code on WhatsApp</a>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => copy(`${SITE}/?code=${c.code}`, 'Share link')}><Copy size={14} /> Copy link</button>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => setOpen(open === c.id ? null : c.id)}>Edit code / %</button>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => setStatus(c, 'paused')}><Pause size={14} /> Pause</button>
                  </>
                )}
                {c.status === 'paused' && <button type="button" className="btn btn-outline btn-sm" onClick={() => setStatus(c, 'approved')}><Play size={14} /> Turn on again</button>}
                {c.status === 'pending' && <button type="button" className="btn btn-outline btn-sm" onClick={() => setStatus(c, 'rejected')}><X size={14} /> Not approve</button>}
                <button type="button" className="btn btn-outline btn-sm" onClick={() => remove(c)} aria-label={`Delete ${c.name}`}><Trash2 size={14} /></button>
              </div>

              {e && (c.status === 'approved' || c.status === 'paused') && (
                <details className="crp-more">
                  <summary>Orders ({e.orders.length}) and payments ({e.payouts.length})</summary>
                  {e.orders.length ? (
                    <ul className="crp-orders">
                      {e.orders.map((o) => <li key={o.order} className={`s-${o.status}`}><span>{when(o.createdAt)} · {o.order} · {rupees(o.amount)}</span><span>{rupees(o.commission)} · {o.status}</span></li>)}
                    </ul>
                  ) : <p className="lead-meta">No orders with this code yet.</p>}
                  {e.payouts.map((p) => <p key={p.paidAt} className="lead-meta">Paid {rupees(p.amount)} on {when(p.paidAt)}{p.note ? ` · ${p.note}` : ''}</p>)}
                  <Payout creator={c} onDone={replace} setNotice={setNotice} />
                </details>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
