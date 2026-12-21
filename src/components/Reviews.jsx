import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, PenLine, Star } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import '../styles/reviews.css';

/*
 * Real customer reviews. Customers write them here or on /review (the link we send
 * on WhatsApp after delivery); they show only after approval in Admin > Reviews.
 * Nothing on this page is made up: with no approved reviews the list stays empty.
 */

const cache = new Map(); // url -> promise
function loadReviews({ product = '', limit = 30 } = {}) {
  const url = `/api/reviews?${new URLSearchParams({ ...(product ? { product } : {}), limit: String(limit) })}`;
  if (!cache.has(url)) {
    cache.set(url, fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null));
  }
  return cache.get(url);
}

export function Stars({ value = 0, size = 15 }) {
  return (
    <span className="rv-stars" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={size} fill={n <= Math.round(value) ? 'currentColor' : 'none'} aria-hidden="true" />)}
    </span>
  );
}

const when = (iso) => (iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

function ReviewCard({ review, showProduct = false }) {
  return (
    <article className="rv-card">
      <div className="rv-card-top">
        <Stars value={review.rating} size={14} />
        {review.verified && <span className="rv-verified"><BadgeCheck size={14} /> Verified buyer</span>}
      </div>
      {review.title && <h3>{review.title}</h3>}
      <p>{review.body}</p>
      <footer>
        <b>{review.name}</b>{review.city ? `, ${review.city}` : ''} · {when(review.createdAt)}
        {showProduct && review.product && (
          <> · <Link to={`/products/${review.product}`}>{review.productTitle || 'View gift'}</Link></>
        )}
      </footer>
    </article>
  );
}

/** The write-a-review form. Pass product (handle + title), or products to pick from. */
export function ReviewForm({ product, products = [], onDone }) {
  const { toast } = useStore();
  const started = useRef(0);
  useEffect(() => { started.current = Date.now(); }, []);
  const [form, setForm] = useState({ rating: 0, name: '', city: '', title: '', body: '', order: '', phone: '', website: '', product: product?.handle || '' });
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const chosen = product || products.find((p) => p.handle === form.product);

  const submit = async (e) => {
    e.preventDefault();
    if (!form.rating) { toast('Please choose a star rating', 'error'); return; }
    setSending(true);
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, product: chosen?.handle || '', productTitle: chosen?.title || '', elapsedMs: Date.now() - started.current }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not send your review. Please try again.');
      setSent(true);
      onDone?.();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSending(false);
    }
  };

  if (sent) {
    return (
      <div className="rv-thanks" role="status">
        <b>Thank you for your review! 💖</b>
        <span>It will appear on the website once we have checked it.</span>
      </div>
    );
  }

  return (
    <form className="rv-form" onSubmit={submit} id="write-review">
      {!product && (
        <label>Which gift did you get?
          <select className="input" value={form.product} onChange={set('product')}>
            <option value="">Choose your gift (optional)</option>
            {products.map((p) => <option key={p.handle} value={p.handle}>{p.title}</option>)}
          </select>
        </label>
      )}
      <fieldset className="rv-rate">
        <legend>Your rating</legend>
        {[1, 2, 3, 4, 5].map((n) => (
          <button type="button" key={n} className={n <= form.rating ? 'on' : ''} onClick={() => setForm((f) => ({ ...f, rating: n }))} aria-label={`${n} star${n > 1 ? 's' : ''}`} aria-pressed={n === form.rating}>
            <Star size={26} fill={n <= form.rating ? 'currentColor' : 'none'} />
          </button>
        ))}
      </fieldset>
      <div className="rv-two">
        <label>Your name<input className="input" value={form.name} onChange={set('name')} required maxLength={60} autoComplete="name" /></label>
        <label>City (optional)<input className="input" value={form.city} onChange={set('city')} maxLength={40} autoComplete="address-level2" /></label>
      </div>
      <label>Headline (optional)<input className="input" value={form.title} onChange={set('title')} maxLength={80} placeholder="Loved the frame!" /></label>
      <label>Your review<textarea className="input" value={form.body} onChange={set('body')} required minLength={10} maxLength={1200} rows={4} placeholder="How was the gift, the print, the packing and the delivery?" /></label>
      <div className="rv-two">
        <label>Order number (optional)<input className="input" value={form.order} onChange={set('order')} maxLength={20} placeholder="#1023" /></label>
        <label>WhatsApp number (optional)<input className="input" value={form.phone} onChange={set('phone')} maxLength={14} inputMode="tel" autoComplete="tel" /></label>
      </div>
      <p className="rv-note">Order number and phone help us mark you as a verified buyer. They are never shown on the website.</p>
      <input className="rv-hp" tabIndex={-1} autoComplete="off" value={form.website} onChange={set('website')} aria-hidden="true" />
      <button type="submit" className="btn btn-primary" disabled={sending}>{sending ? 'Sending…' : 'Send review'}</button>
    </form>
  );
}

/** Product page: approved reviews for this gift, and the form. */
export function ProductReviews({ product }) {
  const [data, setData] = useState(null);
  const [writing, setWriting] = useState(() => typeof window !== 'undefined' && window.location.hash === '#write-review');

  useEffect(() => {
    let alive = true;
    loadReviews({ product: product.handle }).then((d) => alive && setData(d));
    return () => { alive = false; };
  }, [product.handle]);

  const reviews = data?.reviews || [];
  return (
    <section className="rv" aria-labelledby="rv-title">
      <div className="rv-head">
        <div>
          <h2 id="rv-title">Customer reviews</h2>
          {data?.count > 0 ? (
            <p className="rv-sum"><Stars value={data.average} /> <b>{data.average.toFixed(1)}</b> from {data.count} review{data.count > 1 ? 's' : ''}</p>
          ) : (
            <p className="rv-sum">No reviews for this gift yet. Got it already? Be the first to review it.</p>
          )}
        </div>
        {!writing && <button type="button" className="btn btn-outline" onClick={() => setWriting(true)}><PenLine size={15} /> Write a review</button>}
      </div>
      {writing && <ReviewForm product={product} />}
      {reviews.length > 0 && (
        <div className="rv-list">{reviews.map((r) => <ReviewCard key={r.id} review={r} />)}</div>
      )}
    </section>
  );
}

/** Home page: newest approved reviews across the store. Hidden until there is one. */
export function StoreReviews() {
  const [data, setData] = useState(null);
  useEffect(() => {
    let alive = true;
    loadReviews({ limit: 12 }).then((d) => alive && setData(d));
    return () => { alive = false; };
  }, []);
  if (!data?.reviews?.length) return null;
  return (
    <section className="fr-section rv-store" aria-labelledby="rv-store-title">
      <div className="container">
        <div className="fr-head">
          <h2 className="fr-title" id="rv-store-title">What our <span className="fr-accent">customers say</span></h2>
          <p className="fr-sub"><Stars value={data.store.average} /> {data.store.average.toFixed(1)} from {data.store.count} review{data.store.count > 1 ? 's' : ''}</p>
        </div>
        <div className="rv-row">{data.reviews.map((r) => <ReviewCard key={r.id} review={r} showProduct />)}</div>
      </div>
    </section>
  );
}
