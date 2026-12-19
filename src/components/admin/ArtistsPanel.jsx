import { useMemo, useState } from 'react';
import { Check, ExternalLink, Palette, RefreshCw, Trash2, X } from 'lucide-react';
import useAdminQuery from './useAdminQuery';
import { Empty, LoadError, Loading, Notice, PanelHead } from './BizCommon';
import { adminApi, inr, shortDate } from '../../lib/adminApi';

const SHOPIFY_ADMIN = 'https://admin.shopify.com/store/y3pxqz-xs';
const today = () => new Date().toISOString().slice(0, 10);
const numericId = (gid) => String(gid || '').split('/').pop();

const ARTIST_LABELS = { pending: 'Pending', approved: 'Approved', rejected: 'Rejected', suspended: 'Suspended' };
const REVIEW_LABELS = { pending: 'New – pending', 'edit-pending': 'Edit – pending', approved: 'Live', rejected: 'Rejected' };

function ReviewCard({ product, artist, categories, onDecide, busy }) {
  const [note, setNote] = useState('');
  const edit = product.review === 'edit-pending' ? product.pendingEdit : null;
  const shown = edit ? { ...product, ...edit } : product;
  const cat = categories.find((c) => c.slug === shown.category)?.name || shown.category;
  return (
    <div className="biz-card mk-review">
      <div className="biz-card-head">
        <h2>{shown.title}</h2>
        <span className={`biz-badge mk-${product.review}`}>{REVIEW_LABELS[product.review]}</span>
      </div>
      <div className="mk-photos">
        {shown.images.map((src) => <img key={src} src={src} alt="" loading="lazy" />)}
        {!shown.images.length && <span className="biz-muted">Photo abhi process ho rahi hai</span>}
      </div>
      <p className="biz-muted">
        <b>{artist?.storeName || product.vendor}</b> · {cat} · {inr(product.price)}
        {product.compareAtPrice ? <> (MRP {inr(product.compareAtPrice)})</> : null} · Stock {product.stock}
      </p>
      {edit && (
        <p className="mk-hint">
          Abhi live: “{product.title}”. Approve karne par naya naam, description, category aur photos live ho jayenge.
        </p>
      )}
      <p className="mk-desc">{shown.description}</p>
      <label className="admin-field">
        <span>Reject karne ki wajah (artist ko dikhegi)</span>
        <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Jaise: photo clear nahi hai" />
      </label>
      <div className="biz-form-foot">
        <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => onDecide(product, 'approve')}>
          <Check size={14} /> Approve {edit ? 'edit' : '& publish'}
        </button>
        <button type="button" className="btn btn-outline btn-sm" disabled={busy || !note.trim()} onClick={() => onDecide(product, 'reject', note)}>
          <X size={14} /> Reject
        </button>
        <a className="btn btn-ghost btn-sm" href={`${SHOPIFY_ADMIN}/products/${numericId(product.id)}`} target="_blank" rel="noreferrer">
          Shopify <ExternalLink size={12} />
        </a>
      </div>
    </div>
  );
}

function ArtistRow({ artist, earning, onStatus, busy }) {
  const [remark, setRemark] = useState('');
  return (
    <div className="biz-card mk-artist">
      <div className="biz-card-head">
        <h2>{artist.storeName} <span className="biz-muted">· {artist.name}</span> <span className={`biz-badge mk-type-${artist.sellerType || 'artist'}`}>{artist.sellerType === 'vendor' ? 'Vendor' : 'Artist'}</span></h2>
        <span className={`biz-badge mk-a-${artist.status}`}>{ARTIST_LABELS[artist.status]}</span>
      </div>
      <p className="biz-muted">
        {artist.email} · {artist.phone} {artist.city && `· ${artist.city}`}
        {artist.instagram && <> · <a href={/^https?:/.test(artist.instagram) ? artist.instagram : `https://instagram.com/${artist.instagram.replace(/^@/, '')}`} target="_blank" rel="noreferrer">Instagram</a></>}
        {artist.upiId && <> · UPI: {artist.upiId}</>}
      </p>
      {artist.bio && <p className="mk-desc">{artist.bio}</p>}
      {earning && <p className="biz-muted">Sales {inr(earning.sales)} · Commission {inr(earning.commission)} · Payable {inr(earning.balance)}</p>}
      {artist.remark && <p className="mk-hint">Remark: {artist.remark}</p>}
      <div className="biz-form-foot">
        {artist.status !== 'approved' && (
          <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => onStatus(artist, 'approved')}><Check size={14} /> Approve</button>
        )}
        {artist.status === 'pending' && (
          <>
            <input className="input mk-remark" value={remark} onChange={(e) => setRemark(e.target.value)} placeholder="Reject ki wajah" />
            <button type="button" className="btn btn-outline btn-sm" disabled={busy || !remark.trim()} onClick={() => onStatus(artist, 'rejected', remark)}><X size={14} /> Reject</button>
          </>
        )}
        {artist.status === 'approved' && (
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={busy}
            onClick={() => window.confirm(`${artist.storeName} ko suspend karein? Unke saare live products website se hat jayenge.`) && onStatus(artist, 'suspended')}
          >
            Suspend
          </button>
        )}
      </div>
    </div>
  );
}

function CommissionCard({ config, categories, onSaved, onError }) {
  const [form, setForm] = useState(() => ({
    defaultRate: String(config.defaultRate),
    rates: Object.fromEntries(categories.map((c) => [c.slug, config.rates[c.slug] != null ? String(config.rates[c.slug]) : ''])),
  }));
  const [saving, setSaving] = useState(false);
  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await adminApi('market.commission', form);
      onSaved();
    } catch (err) {
      onError(err);
    } finally {
      setSaving(false);
    }
  };
  return (
    <form className="biz-card biz-form" onSubmit={save}>
      <h2>Commission (category-wise)</h2>
      <p className="biz-muted">
        Har sale par Preeti &amp; You ka hissa. Category khaali chhodo to default % lagega. Rate badalne se purane orders ka hisaab nahi badalta.
      </p>
      <div className="biz-fields">
        <label className="admin-field biz-wide">
          <span>Default %</span>
          <input className="input biz-num" type="number" min="0" max="90" step="0.5" required value={form.defaultRate} onChange={(e) => setForm({ ...form, defaultRate: e.target.value })} />
        </label>
        {categories.map((c) => (
          <label key={c.slug} className="admin-field">
            <span>{c.name} %</span>
            <input
              className="input biz-num"
              type="number"
              min="0"
              max="90"
              step="0.5"
              placeholder={`${form.defaultRate || 0} (default)`}
              value={form.rates[c.slug]}
              onChange={(e) => setForm({ ...form, rates: { ...form.rates, [c.slug]: e.target.value } })}
            />
          </label>
        ))}
      </div>
      <div className="biz-form-foot">
        <button className="btn btn-primary" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save commission'}</button>
      </div>
    </form>
  );
}

function PayoutsCard({ artists, earnings, payouts, onSaved, onError }) {
  const [form, setForm] = useState({ artist: '', amount: '', date: today(), reference: '', note: '' });
  const [saving, setSaving] = useState(false);
  const bySlug = Object.fromEntries(artists.map((a) => [a.slug, a]));
  const rows = artists
    .map((a) => ({ a, e: earnings.artists[a.slug] }))
    .filter((r) => r.e || r.a.status === 'approved');

  const add = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await adminApi('market.payoutAdd', form);
      setForm({ artist: '', amount: '', date: today(), reference: '', note: '' });
      onSaved('Payout record ho gaya.');
    } catch (err) {
      onError(err);
    } finally {
      setSaving(false);
    }
  };
  const del = async (p) => {
    if (!window.confirm(`${inr(p.amount)} ka payout record delete karein?`)) return;
    try {
      await adminApi('market.payoutDelete', { id: p.id });
      onSaved('Payout record delete ho gaya.');
    } catch (err) {
      onError(err);
    }
  };

  return (
    <>
      <div className="biz-card">
        <h2>Artist hisaab</h2>
        <p className="biz-muted">Sirf paid orders. Delivered orders ki kamai “payable” hai; baaki “pending”. Paisa aap khud UPI/bank se bhejo aur yahan record karo.</p>
        {rows.length ? (
          <div className="biz-table-wrap">
            <table className="biz-table">
              <thead><tr><th>Artist</th><th>Sales</th><th>Commission</th><th>Pending</th><th>Payable</th><th>Paid</th><th>Balance</th></tr></thead>
              <tbody>
                {rows.map(({ a, e }) => (
                  <tr key={a.slug}>
                    <td>{a.storeName}{a.upiId && <div className="biz-muted">UPI: {a.upiId}</div>}</td>
                    <td>{inr(e?.sales)}</td>
                    <td>{inr(e?.commission)}</td>
                    <td>{inr(e?.pending)}</td>
                    <td>{inr(e?.payable)}</td>
                    <td>{inr(e?.paidOut)}</td>
                    <td><b>{inr(e?.balance)}</b></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="biz-muted">Abhi koi artist sale nahi hai.</p>
        )}
      </div>

      <div className="biz-grid-2">
        <form className="biz-card biz-form" onSubmit={add}>
          <h2>Payout record karo</h2>
          <div className="biz-fields">
            <label className="admin-field biz-wide">
              <span>Artist</span>
              <select className="input" required value={form.artist} onChange={(e) => setForm({ ...form, artist: e.target.value })}>
                <option value="">Choose…</option>
                {artists.map((a) => <option key={a.slug} value={a.slug}>{a.storeName} (balance {inr(earnings.artists[a.slug]?.balance)})</option>)}
              </select>
            </label>
            <label className="admin-field"><span>Amount ₹</span><input className="input" type="number" min="1" step="0.01" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></label>
            <label className="admin-field"><span>Date</span><input className="input" type="date" required value={form.date} max={today()} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label>
            <label className="admin-field biz-wide"><span>UPI / bank reference (UTR)</span><input className="input" value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} /></label>
            <label className="admin-field biz-wide"><span>Note</span><input className="input" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></label>
          </div>
          <div className="biz-form-foot"><button className="btn btn-primary" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save payout'}</button></div>
        </form>

        <div className="biz-card">
          <h2>Payout history</h2>
          {payouts.length ? (
            <ul className="biz-list">
              {payouts.map((p) => (
                <li key={p.id} className="mk-payout">
                  <span>{shortDate(p.date)} · <b>{bySlug[p.artist]?.storeName || p.artist}</b> · {inr(p.amount)}{p.reference && ` · ${p.reference}`}</span>
                  <button type="button" className="biz-icon-btn" aria-label="Delete payout" onClick={() => del(p)}><Trash2 size={14} /></button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="biz-muted">Abhi koi payout record nahi hai.</p>
          )}
        </div>
      </div>
    </>
  );
}

export default function ArtistsPanel() {
  const { data, error, loading, reload } = useAdminQuery('market.overview');
  const [view, setView] = useState('queue');
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);

  const artistsBySlug = useMemo(() => Object.fromEntries((data?.artists || []).map((a) => [a.slug, a])), [data]);
  const queue = (data?.products || []).filter((p) => p.review === 'pending' || p.review === 'edit-pending');
  const pendingArtists = (data?.artists || []).filter((a) => a.status === 'pending');
  const live = (data?.products || []).filter((p) => p.review === 'approved' || p.review === 'edit-pending');

  const run = async (fn, okText) => {
    setBusy(true);
    try {
      await fn();
      setNotice({ type: 'success', text: okText });
      await reload();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };
  const onError = (err) => setNotice({ type: 'error', text: err.message });
  const onSaved = (text = 'Save ho gaya.') => {
    setNotice({ type: 'success', text });
    reload();
  };

  const views = [
    ['queue', 'Approval queue', queue.length + pendingArtists.length],
    ['artists', 'Artists', data?.artists?.length || 0],
    ['live', 'Live artist products', live.length],
    ['commission', 'Commission', null],
    ['payouts', 'Hisaab & payouts', null],
  ];

  return (
    <section className="biz-panel">
      <PanelHead title="Artists" hint="Artist sign-ups, product approval, commission aur payout ka hisaab.">
        <button type="button" className="btn btn-outline btn-sm" onClick={reload} disabled={loading}><RefreshCw size={14} /> Refresh</button>
      </PanelHead>
      <Notice notice={notice} onClose={() => setNotice(null)} />
      <LoadError error={error} onRetry={reload} />
      {loading && !data ? <Loading /> : null}
      {data && (
        <>
          <div className="biz-chips" role="tablist">
            {views.map(([key, label, count]) => (
              <button key={key} type="button" className={view === key ? 'on' : ''} onClick={() => setView(key)}>
                {label} {count != null && <span>{count}</span>}
              </button>
            ))}
          </div>

          {view === 'queue' && (
            <>
              {pendingArtists.map((a) => (
                <ArtistRow key={a.id} artist={a} busy={busy} onStatus={(artist, status, remark) => run(() => adminApi('market.artistStatus', { id: artist.id, status, remark }), `${artist.storeName}: ${ARTIST_LABELS[status]}`)} />
              ))}
              {queue.map((p) => (
                <ReviewCard
                  key={p.id}
                  product={p}
                  artist={artistsBySlug[p.artist]}
                  categories={data.categories}
                  busy={busy}
                  onDecide={(product, decision, note) =>
                    run(() => adminApi('market.productReview', { id: product.id, decision, note }), decision === 'approve' ? 'Approved. Product website par live hai.' : 'Rejected. Artist ko wajah dikhegi.')}
                />
              ))}
              {!queue.length && !pendingArtists.length && (
                <Empty icon={<Palette size={28} />} title="Sab clear hai">Koi naya artist ya product approval ke liye nahi hai.</Empty>
              )}
            </>
          )}

          {view === 'artists' && (
            data.artists.length ? data.artists.map((a) => (
              <ArtistRow
                key={a.id}
                artist={a}
                earning={data.earnings.artists[a.slug]}
                busy={busy}
                onStatus={(artist, status, remark) => run(() => adminApi('market.artistStatus', { id: artist.id, status, remark }), `${artist.storeName}: ${ARTIST_LABELS[status]}`)}
              />
            )) : <Empty icon={<Palette size={28} />} title="Abhi koi artist nahi">Artists website par /artist page se join kar sakte hain.</Empty>
          )}

          {view === 'live' && (
            live.length ? (
              <div className="biz-table-wrap">
                <table className="biz-table">
                  <thead><tr><th>Product</th><th>Artist</th><th>Price</th><th>Stock</th><th>Status</th><th /></tr></thead>
                  <tbody>
                    {live.map((p) => (
                      <tr key={p.id}>
                        <td>{p.title}</td>
                        <td>{artistsBySlug[p.artist]?.storeName || p.vendor}</td>
                        <td>{inr(p.price)}</td>
                        <td>{p.stock}</td>
                        <td>{p.status === 'ACTIVE' ? 'Live' : 'Hidden'}{p.review === 'edit-pending' && ' · edit pending'}</td>
                        <td><a href={`${SHOPIFY_ADMIN}/products/${numericId(p.id)}`} target="_blank" rel="noreferrer"><ExternalLink size={14} /></a></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="biz-muted">Abhi koi artist product live nahi hai.</p>
          )}

          {view === 'commission' && (
            <CommissionCard key={JSON.stringify(data.config)} config={data.config} categories={data.categories} onSaved={() => onSaved('Commission save ho gaya.')} onError={onError} />
          )}

          {view === 'payouts' && (
            <PayoutsCard artists={data.artists} earnings={data.earnings} payouts={data.payouts} onSaved={onSaved} onError={onError} />
          )}
        </>
      )}
    </section>
  );
}
