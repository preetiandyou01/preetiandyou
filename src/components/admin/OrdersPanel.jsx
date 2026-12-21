import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2, MessageCircle, Minus, Plus, RefreshCw, Search, ShoppingBag, Trash2, X,
} from 'lucide-react';
import useAdminQuery from './useAdminQuery';
import { Empty, LoadError, Loading, Notice, PaidBadge, PanelHead, StatusBadge } from './BizCommon';
import { adminApi, dateTime, inr, STATUS_LABELS, statusMessage, whatsappLink } from '../../lib/adminApi';
import { DELIVERY, deliveryFee } from '../../lib/delivery';

const FILTERS = [
  ['all', 'All'],
  ['toship', 'To pack & ship'],
  ['new', 'New'],
  ['packed', 'Packed'],
  ['shipped', 'Shipped'],
  ['delivered', 'Delivered'],
  ['unpaid', 'Unpaid'],
  ['cancelled', 'Cancelled'],
];
const NEXT = { new: 'packed', packed: 'shipped', shipped: 'delivered' };

function matches(order, filter) {
  if (filter === 'all') return true;
  if (filter === 'toship') return order.status === 'new' || order.status === 'packed';
  if (filter === 'unpaid') return !order.paid && order.status !== 'cancelled';
  return order.status === filter;
}

const emptyForm = () => ({
  name: '', phone: '', address: '', city: '', pincode: '', note: '', shipping: '', paid: false, items: [], coins: '',
});

function NewOrderForm({ onCancel, onCreated }) {
  const products = useAdminQuery('products.list');
  const [form, setForm] = useState(emptyForm);
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const options = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q || !products.data) return [];
    const out = [];
    for (const p of products.data.products) {
      if (p.status !== 'ACTIVE' || !p.title.toLowerCase().includes(q)) continue;
      for (const v of p.variants) out.push({ key: v.id, variantId: v.id, title: p.title, variantTitle: v.title, price: v.price, stock: v.stock, tracked: v.tracked, image: p.image });
      if (out.length > 12) break;
    }
    return out;
  }, [search, products.data]);

  const addItem = (opt) => {
    setForm((f) => {
      const existing = f.items.find((i) => i.variantId === opt.variantId);
      if (existing) return { ...f, items: f.items.map((i) => (i === existing ? { ...i, quantity: i.quantity + 1 } : i)) };
      return { ...f, items: [...f.items, { ...opt, quantity: 1 }] };
    });
    setSearch('');
  };
  const addCustom = () => set({ items: [...form.items, { key: `c${Date.now()}`, variantId: null, title: search.trim() || 'Custom gift', price: 0, quantity: 1, custom: true }] });
  const updateItem = (key, patch) => set({ items: form.items.map((i) => (i.key === key ? { ...i, ...patch } : i)) });
  const removeItem = (key) => set({ items: form.items.filter((i) => i.key !== key) });

  const subtotal = form.items.reduce((a, i) => a + (Number(i.price) || 0) * (Number(i.quantity) || 0), 0);
  const digits = form.phone.replace(/\D/g, '');
  const [wallet, setWallet] = useState(null); // { phone, balance, found, name, expiringSoon }
  useEffect(() => {
    if (digits.length < 10) return undefined;
    let alive = true;
    const t = setTimeout(() => {
      adminApi('coins.lookup', { phone: form.phone })
        .then((r) => alive && setWallet({ ...r, phone: digits }))
        .catch(() => alive && setWallet(null));
    }, 500);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [digits, form.phone]);
  const coinInfo = wallet && wallet.phone === digits ? wallet : null;
  const maxCoins = coinInfo ? Math.max(0, Math.min(coinInfo.balance, Math.floor((subtotal * (coinInfo.rules?.maxRedeemPercent || 20)) / 100))) : 0;
  const usedCoins = Math.min(Math.max(0, Math.floor(Number(form.coins) || 0)), maxCoins);
  // Delivery follows the store rule (free from ₹500, else ₹100) unless typed in by hand.
  const autoShipping = deliveryFee(subtotal - usedCoins);
  const shipping = form.shipping === '' ? autoShipping : Math.max(0, Number(form.shipping) || 0);
  const total = subtotal - usedCoins + shipping;

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (!form.items.length) {
      setError('Add at least one product.');
      return;
    }
    setSaving(true);
    try {
      const { order } = await adminApi('orders.create', {
        customer: { name: form.name, phone: form.phone, address: form.address, city: form.city, pincode: form.pincode },
        items: form.items.map((i) => ({ variantId: i.variantId, title: i.title, price: Number(i.price) || 0, quantity: Number(i.quantity) || 1 })),
        shipping,
        paid: form.paid,
        note: form.note,
        coins: usedCoins,
      });
      onCreated(order);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="biz-card biz-form" onSubmit={submit}>
      <div className="biz-card-head">
        <h2>New order (from WhatsApp / phone)</h2>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}><X size={15} /> Close</button>
      </div>

      <fieldset>
        <legend>1. Customer</legend>
        <div className="biz-fields">
          <label className="admin-field"><span>Name *</span><input className="input" required value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="Riya Sharma" /></label>
          <label className="admin-field"><span>Mobile (WhatsApp) *</span><input className="input" required inputMode="tel" value={form.phone} onChange={(e) => set({ phone: e.target.value })} placeholder="98765 43210" /></label>
          <label className="admin-field biz-wide"><span>Address</span><input className="input" value={form.address} onChange={(e) => set({ address: e.target.value })} placeholder="House no, street, area" /></label>
          <label className="admin-field"><span>City</span><input className="input" value={form.city} onChange={(e) => set({ city: e.target.value })} /></label>
          <label className="admin-field"><span>Pincode</span><input className="input" inputMode="numeric" value={form.pincode} onChange={(e) => set({ pincode: e.target.value })} /></label>
        </div>
      </fieldset>

      <fieldset>
        <legend>2. Products</legend>
        <div className="biz-search">
          <Search size={15} />
          <input className="input" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={products.loading ? 'Loading products…' : 'Type a product name, e.g. hamper'} />
        </div>
        <LoadError error={products.error} />
        {search.trim() && (
          <ul className="biz-options">
            {options.map((o) => (
              <li key={o.key}>
                <button type="button" onClick={() => addItem(o)}>
                  {o.image ? <img src={o.image} alt="" /> : <span className="biz-noimg" />}
                  <span>{o.title}{o.variantTitle ? ` · ${o.variantTitle}` : ''}</span>
                  <small>{inr(o.price)}{o.tracked ? ` · ${o.stock} in stock` : ''}</small>
                </button>
              </li>
            ))}
            <li>
              <button type="button" onClick={addCustom} className="biz-custom-opt"><Plus size={14} /> Add “{search.trim()}” as a custom item</button>
            </li>
          </ul>
        )}
        {form.items.length > 0 && (
          <table className="biz-items">
            <thead><tr><th>Item</th><th>Price ₹</th><th>Qty</th><th>Total</th><th /></tr></thead>
            <tbody>
              {form.items.map((i) => (
                <tr key={i.key}>
                  <td>
                    {i.custom
                      ? <input className="input" value={i.title} onChange={(e) => updateItem(i.key, { title: e.target.value })} aria-label="Item name" />
                      : <>{i.title}{i.variantTitle ? <small> · {i.variantTitle}</small> : null}</>}
                  </td>
                  <td><input className="input biz-num" type="number" min="0" value={i.price} onChange={(e) => updateItem(i.key, { price: e.target.value })} aria-label="Price" /></td>
                  <td>
                    <div className="biz-qty">
                      <button type="button" onClick={() => updateItem(i.key, { quantity: Math.max(1, i.quantity - 1) })} aria-label="Less"><Minus size={13} /></button>
                      <span>{i.quantity}</span>
                      <button type="button" onClick={() => updateItem(i.key, { quantity: i.quantity + 1 })} aria-label="More"><Plus size={13} /></button>
                    </div>
                  </td>
                  <td>{inr((Number(i.price) || 0) * i.quantity)}</td>
                  <td><button type="button" className="biz-icon-btn" onClick={() => removeItem(i.key)} aria-label={`Remove ${i.title}`}><Trash2 size={15} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </fieldset>

      <fieldset>
        <legend>3. Payment</legend>
        <div className="biz-fields">
          {coinInfo && coinInfo.balance > 0 && (
            <label className="admin-field">
              <span>Use coins 🪙 (balance {coinInfo.balance}, max {maxCoins} on this bill)</span>
              <input className="input" type="number" min="0" max={maxCoins} value={form.coins} onChange={(e) => set({ coins: e.target.value })} placeholder="0" />
            </label>
          )}
          {coinInfo && coinInfo.balance === 0 && <p className="small text-muted biz-wide">🪙 Is customer ke paas abhi 0 coins hain.</p>}
          <label className="admin-field"><span>Delivery charge ₹</span><input className="input" type="number" min="0" value={form.shipping} onChange={(e) => set({ shipping: e.target.value })} placeholder={`${autoShipping} (auto: free from ₹${DELIVERY.freeFrom})`} /></label>
          <div className="admin-field">
            <span>Has the customer paid?</span>
            <div className="biz-toggle">
              <button type="button" className={form.paid ? 'on' : ''} onClick={() => set({ paid: true })}>Yes, paid</button>
              <button type="button" className={!form.paid ? 'on' : ''} onClick={() => set({ paid: false })}>Not yet</button>
            </div>
          </div>
          <label className="admin-field biz-wide"><span>Note (name on gift, colour, delivery date…)</span><textarea className="input" rows={2} value={form.note} onChange={(e) => set({ note: e.target.value })} /></label>
        </div>
      </fieldset>

      {error && <p className="biz-form-error">{error}</p>}
      <div className="biz-form-foot">
        <div><span>Total{usedCoins ? ` (−${usedCoins} coins)` : ''}</span><b>{inr(total)}</b></div>
        <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save order'}</button>
      </div>
    </form>
  );
}

export default function OrdersPanel({ intent }) {
  const [search, setSearch] = useState(intent?.search || '');
  const [query, setQuery] = useState(intent?.search || '');
  const [filter, setFilter] = useState(intent?.filter || 'all');
  const [showForm, setShowForm] = useState(Boolean(intent?.newOrder));
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState(null);
  const { data, error, loading, reload, setData } = useAdminQuery('orders.list', { search: query });

  const orders = data?.orders || [];
  const visible = orders.filter((o) => matches(o, filter));
  const counts = Object.fromEntries(FILTERS.map(([key]) => [key, orders.filter((o) => matches(o, key)).length]));

  const patchOrder = (id, patch) => setData((d) => ({ ...d, orders: d.orders.map((o) => (o.id === id ? { ...o, ...patch } : o)) }));

  const setStatus = async (order, status) => {
    if (status === 'cancelled' && !window.confirm(`Cancel order ${order.name}? Stock will be added back. This cannot be undone.`)) return;
    setBusy(order.id);
    try {
      await adminApi('orders.status', { id: order.id, status });
      patchOrder(order.id, { status });
      setNotice({ type: 'success', text: `${order.name} is now “${STATUS_LABELS[status]}”. Tap WhatsApp to tell the customer.` });
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setBusy('');
    }
  };

  const markPaid = async (order) => {
    setBusy(order.id);
    try {
      await adminApi('orders.paid', { id: order.id });
      patchOrder(order.id, { paid: true });
      setNotice({ type: 'success', text: `${order.name} marked as paid.` });
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="biz-panel">
      <PanelHead title="Orders" hint="Add WhatsApp orders, move them New → Packed → Shipped → Delivered, and message customers.">
        {!showForm && <button type="button" className="btn btn-primary" onClick={() => setShowForm(true)}><Plus size={16} /> New order</button>}
        <button type="button" className="btn btn-outline" onClick={reload} disabled={loading}><RefreshCw size={15} /> Refresh</button>
      </PanelHead>
      <Notice notice={notice} onClose={() => setNotice(null)} />

      {showForm && (
        <NewOrderForm
          onCancel={() => setShowForm(false)}
          onCreated={(order) => {
            setShowForm(false);
            setData((d) => ({ ...(d || {}), orders: [order, ...(d?.orders || [])] }));
            setNotice({ type: 'success', text: `Order ${order.name} saved for ${inr(order.total)}.` });
          }}
        />
      )}

      <div className="biz-toolbar">
        <form className="biz-search" onSubmit={(e) => { e.preventDefault(); setQuery(search); }}>
          <Search size={15} />
          <input className="input" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, phone or order #" />
          {query && <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setSearch(''); setQuery(''); }}>Clear</button>}
        </form>
        <div className="biz-chips" role="tablist">
          {FILTERS.map(([key, label]) => (
            <button key={key} type="button" className={filter === key ? 'on' : ''} onClick={() => setFilter(key)}>
              {label} <span>{counts[key]}</span>
            </button>
          ))}
        </div>
      </div>

      <LoadError error={error} onRetry={reload} />
      {loading && !data && <Loading />}
      {data && !visible.length && <Empty icon={<ShoppingBag size={22} />} title="No orders here">Try another filter, or add a new order.</Empty>}

      <div className="biz-orders">
        {visible.map((o) => {
          const next = NEXT[o.status];
          return (
            <article key={o.id} className={`biz-order ${o.status}`}>
              <header>
                <div>
                  <b>{o.name}</b> <StatusBadge status={o.status} /> <PaidBadge paid={o.paid} />
                  <span className="biz-muted">{dateTime(o.createdAt)}{o.source === 'whatsapp' ? ' · WhatsApp' : o.source ? ` · ${o.source}` : ''}</span>
                </div>
                <b className="biz-order-total">{inr(o.total)}</b>
              </header>
              <div className="biz-order-body">
                <div>
                  <b>{o.customer.name}</b>
                  {o.customer.phone && <span>{o.customer.phone}</span>}
                  {o.address && <span className="biz-muted">{o.address}</span>}
                </div>
                <ul>
                  {o.items.map((i, idx) => (
                    <li key={idx}>
                      {i.quantity} × {i.title}{i.variantTitle ? ` (${i.variantTitle})` : ''}
                      {i.vendor && i.vendor !== 'Preeti & You' && <span className="biz-muted"> · by {i.vendor}</span>}
                      {(i.details || []).filter((d) => d.key !== 'Photos').map((d) => (
                        <div key={d.key} className="biz-line-note"><b>{d.key}:</b> {d.value}</div>
                      ))}
                      {i.photos?.length > 0 && (
                        <div className="biz-line-photos">
                          <span className="biz-muted">📸 {i.photos.length} customer {i.photos.length === 1 ? 'photo' : 'photos'} (tap to open full size)</span>
                          <div>
                            {i.preview && <a href={i.preview} target="_blank" rel="noreferrer" className="preview" title="Design preview"><img src={i.preview} alt="Design preview" loading="lazy" /><small>Preview</small></a>}
                            {i.photos.map((url, n) => (
                              <a key={url} href={url} target="_blank" rel="noreferrer" title={`Photo ${n + 1}`}><img src={url} alt={`Customer photo ${n + 1}`} loading="lazy" /><small>{n + 1}</small></a>
                            ))}
                          </div>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
                {o.note && <p className="biz-note">📝 {o.note}</p>}
              </div>
              <footer>
                {next && o.status !== 'cancelled' && (
                  <button type="button" className="btn btn-primary btn-sm" disabled={busy === o.id} onClick={() => setStatus(o, next)}>
                    Mark {STATUS_LABELS[next]}
                  </button>
                )}
                {!o.paid && o.status !== 'cancelled' && (
                  <button type="button" className="btn btn-outline btn-sm" disabled={busy === o.id} onClick={() => markPaid(o)}><CheckCircle2 size={14} /> Mark paid</button>
                )}
                {o.customer.phone && (
                  <a className="btn btn-outline btn-sm biz-wa" href={whatsappLink(o.customer.phone, statusMessage(o, o.status))} target="_blank" rel="noreferrer">
                    <MessageCircle size={14} /> WhatsApp
                  </a>
                )}
                {o.status !== 'cancelled' && o.status !== 'delivered' && (
                  <select
                    className="input biz-status-select"
                    value=""
                    disabled={busy === o.id}
                    onChange={(e) => e.target.value && setStatus(o, e.target.value)}
                    aria-label={`Change status of ${o.name}`}
                  >
                    <option value="">More…</option>
                    {['new', 'packed', 'shipped', 'delivered'].filter((s) => s !== o.status).map((s) => <option key={s} value={s}>Set {STATUS_LABELS[s]}</option>)}
                    <option value="cancelled">Cancel order</option>
                  </select>
                )}
              </footer>
            </article>
          );
        })}
      </div>
    </div>
  );
}
