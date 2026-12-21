import { useMemo, useState } from 'react';
import { BadgeCheck, Check, Copy, MessageCircle, RefreshCw, Star, Trash2, X } from 'lucide-react';
import useAdminQuery from './useAdminQuery';
import { Empty, LoadError, Loading, Notice, PanelHead } from './BizCommon';
import { adminApi } from '../../lib/adminApi';

const FILTERS = [['pending', 'Waiting'], ['approved', 'On website'], ['rejected', 'Hidden'], ['all', 'All']];
const when = (iso) => (iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '');
const waNumber = (phone) => {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length === 10 ? `91${digits}` : digits;
};
const SITE = 'https://www.preetiandyou.com';
const ASK = (link) => `Hi! Thank you for ordering from Preeti & You 💝 We hope you loved your gift. Could you tell us how it was? It takes one minute: ${link}`;

/** Admin > Reviews: approve customer reviews before they show on the website. */
export default function ReviewsPanel({ onCount }) {
  const { data, error, loading, reload, setData } = useAdminQuery('reviews.list');
  const [filter, setFilter] = useState('pending');
  const [notice, setNotice] = useState(null);
  const [askHandle, setAskHandle] = useState('');

  const reviews = useMemo(() => data?.reviews || [], [data]);
  const shown = reviews.filter((r) => filter === 'all' || r.status === filter);
  const count = (s) => reviews.filter((r) => r.status === s).length;
  const askLink = `${SITE}/review${askHandle.trim() ? `?product=${encodeURIComponent(askHandle.trim().split('/').pop())}` : ''}`;

  const replace = (review) => setData((d) => {
    const next = { ...d, reviews: d.reviews.map((r) => (r.id === review.id ? review : r)) };
    next.pendingCount = next.reviews.filter((r) => r.status === 'pending').length;
    onCount?.(next.pendingCount);
    return next;
  });

  const save = async (review, patch, done) => {
    try {
      const { review: saved } = await adminApi('reviews.update', { id: review.id, ...patch });
      replace(saved);
      setNotice({ type: 'success', text: done });
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const remove = async (review) => {
    if (!window.confirm(`Delete the review from ${review.name}? This cannot be undone.`)) return;
    try {
      await adminApi('reviews.delete', { id: review.id });
      setData((d) => ({ ...d, reviews: d.reviews.filter((r) => r.id !== review.id) }));
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const copyAsk = async () => {
    try {
      await navigator.clipboard.writeText(ASK(askLink));
      setNotice({ type: 'success', text: 'Message copied. Paste it in WhatsApp to the customer.' });
    } catch {
      setNotice({ type: 'error', text: 'Copy was blocked. Select the message and copy it yourself.' });
    }
  };

  return (
    <div className="biz-panel">
      <PanelHead title="Reviews" hint="Customer reviews from the website. Nothing shows on the website until you approve it here. Approved reviews appear within about 5 minutes.">
        <button type="button" className="btn btn-outline" onClick={reload} disabled={loading}><RefreshCw size={15} /> Refresh</button>
      </PanelHead>
      <Notice notice={notice} onClose={() => setNotice(null)} />
      <LoadError error={error} onRetry={reload} />

      <section className="biz-card">
        <div className="biz-card-head"><div><h2>Ask for a review</h2><small className="lead-meta">Send this after delivery. Paste a product link to open the form for that gift.</small></div></div>
        <div className="rvp-ask">
          <input className="input" value={askHandle} onChange={(e) => setAskHandle(e.target.value)} placeholder="Product link or handle (optional)" aria-label="Product link or handle" />
          <p className="rvp-msg">{ASK(askLink)}</p>
          <div className="rvp-actions">
            <button type="button" className="btn btn-primary" onClick={copyAsk}><Copy size={15} /> Copy message</button>
            <a className="btn btn-outline" href={`https://wa.me/?text=${encodeURIComponent(ASK(askLink))}`} target="_blank" rel="noreferrer"><MessageCircle size={15} /> Open WhatsApp</a>
          </div>
        </div>
      </section>

      <div className="biz-chips">
        {FILTERS.map(([k, label]) => (
          <button key={k} type="button" className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{label} ({k === 'all' ? reviews.length : count(k)})</button>
        ))}
      </div>

      {loading && !data && <Loading />}
      {data && !shown.length && (
        <section className="biz-card">
          <Empty icon={<Star size={22} />} title={reviews.length ? 'Nothing here' : 'No reviews yet'}>
            {reviews.length ? 'Try another filter.' : 'Send the review link above to customers after delivery.'}
          </Empty>
        </section>
      )}

      <div className="lead-list">
        {shown.map((r) => (
          <article key={r.id} className="biz-card">
            <div className="biz-card-head">
              <div>
                <h2>{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)} {r.title || ''}</h2>
                <small className="lead-meta">
                  {r.name}{r.city ? ` · ${r.city}` : ''} · {when(r.createdAt)}
                  {r.productTitle || r.product ? ` · ${r.productTitle || r.product}` : ' · No gift chosen'}
                </small>
              </div>
              <span className={`rvp-status s-${r.status}`}>{FILTERS.find(([k]) => k === r.status)?.[1]}</span>
            </div>
            <p className="rvp-body">{r.body}</p>
            {(r.order || r.phone) && (
              <p className="lead-meta">
                {r.order && <>Order: <b>{r.order}</b> </>}
                {r.phone && <>· WhatsApp: <a className="link" href={`https://wa.me/${waNumber(r.phone)}`} target="_blank" rel="noreferrer">{r.phone}</a></>}
                {' '}(private, never shown)
              </p>
            )}
            <div className="rvp-actions">
              {r.status !== 'approved' && <button type="button" className="btn btn-primary btn-sm" onClick={() => save(r, { status: 'approved' }, `${r.name}: review is now on the website.`)}><Check size={14} /> Approve</button>}
              {r.status !== 'rejected' && <button type="button" className="btn btn-outline btn-sm" onClick={() => save(r, { status: 'rejected' }, `${r.name}: review hidden.`)}><X size={14} /> Hide</button>}
              <button type="button" className={`btn btn-sm ${r.verified ? 'btn-dark' : 'btn-outline'}`} onClick={() => save(r, { verified: !r.verified }, r.verified ? 'Verified mark removed.' : 'Marked as verified buyer.')} title="Mark only after checking the order number">
                <BadgeCheck size={14} /> {r.verified ? 'Verified buyer' : 'Mark verified'}
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => remove(r)} aria-label={`Delete review from ${r.name}`}><Trash2 size={14} /></button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
