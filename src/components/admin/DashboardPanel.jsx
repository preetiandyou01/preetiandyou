import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle, ArrowDownRight, ArrowUpRight, ChevronRight, Package, Plus, RefreshCw, ShoppingBag, Truck, Users, Wallet,
} from 'lucide-react';
import useAdminQuery from './useAdminQuery';
import { Empty, LoadError, Loading } from './BizCommon';
import { inr, shortDate, STATUS_LABELS } from '../../lib/adminApi';

/** ₹ in short form for axes: ₹950, ₹1.2k, ₹3.4L */
function inrShort(n) {
  const v = Math.round(Number(n) || 0);
  if (v >= 100000) return `₹${(v / 100000).toFixed(v >= 1000000 ? 0 : 1).replace(/\.0$/, '')}L`;
  if (v >= 1000) return `₹${(v / 1000).toFixed(v >= 10000 ? 0 : 1).replace(/\.0$/, '')}k`;
  return `₹${v}`;
}

function initials(name) {
  const parts = String(name || '?').trim().split(/\s+/);
  return ((parts[0]?.[0] || '') + (parts.length > 1 ? parts.at(-1)[0] : '')).toUpperCase() || '?';
}

const AVATAR_TONES = ['peach', 'mint', 'sky', 'lime', 'rose'];
function toneFor(text) {
  let h = 0;
  for (const ch of String(text)) h = (h * 31 + ch.charCodeAt(0)) % 997;
  return AVATAR_TONES[h % AVATAR_TONES.length];
}

// ---------------------------------------------------------------- KPI cards

function Change({ change, delta, format }) {
  if (change == null) {
    return <div className="dash-kpi-foot"><span className="dash-pill neutral">No data last month</span></div>;
  }
  const up = change >= 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  const sign = delta > 0 ? '+' : delta < 0 ? '−' : '';
  return (
    <div className="dash-kpi-foot">
      <span className={`dash-pill ${up ? 'up' : 'down'}`}>
        <Icon size={13} strokeWidth={2.5} /> {Math.abs(change).toFixed(1)}%
      </span>
      {delta != null && <span className="dash-kpi-delta">({sign}{format(Math.abs(delta))})</span>}
    </div>
  );
}

function Kpi({ tone, label, kpi, format, onClick }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag type={onClick ? 'button' : undefined} className={`dash-kpi ${tone}`} onClick={onClick}>
      <span className="dash-kpi-label">{label}</span>
      <b className="dash-kpi-value">{kpi.value == null ? '—' : format(kpi.value)}</b>
      <Change change={kpi.change} delta={kpi.delta} format={format} />
    </Tag>
  );
}

// ---------------------------------------------------------------- chart

/** Monotone cubic path (never overshoots below zero) through points [[x, y], …]. */
function smoothPath(pts) {
  if (pts.length < 2) return '';
  const n = pts.length;
  const dx = [];
  const m = [];
  for (let i = 0; i < n - 1; i += 1) {
    dx.push(pts[i + 1][0] - pts[i][0]);
    m.push((pts[i + 1][1] - pts[i][1]) / dx[i]);
  }
  const t = [m[0]];
  for (let i = 1; i < n - 1; i += 1) t.push(m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2);
  t.push(m[n - 2]);
  for (let i = 0; i < n - 1; i += 1) {
    if (m[i] === 0) {
      t[i] = 0;
      t[i + 1] = 0;
    } else {
      const a = t[i] / m[i];
      const b = t[i + 1] / m[i];
      const s = a * a + b * b;
      if (s > 9) {
        const k = 3 / Math.sqrt(s);
        t[i] = k * a * m[i];
        t[i + 1] = k * b * m[i];
      }
    }
  }
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < n - 1; i += 1) {
    const h = dx[i] / 3;
    d += ` C${pts[i][0] + h},${pts[i][1] + t[i] * h} ${pts[i + 1][0] - h},${pts[i + 1][1] - t[i + 1] * h} ${pts[i + 1][0]},${pts[i + 1][1]}`;
  }
  return d;
}

const NICE_STEPS = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];

/** Top of the y axis: 4 equal, round steps that cover v; whole-number steps when integer (order counts). */
function niceMax(v, integer = false) {
  if (v <= 0) return 4;
  const raw = v / 4;
  const p = 10 ** Math.floor(Math.log10(raw));
  let step = NICE_STEPS.find((m) => m >= raw / p) * p;
  if (integer) step = Math.max(1, Math.ceil(step));
  return 4 * step;
}

function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(640);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(260, Math.round(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

function SalesChart({ daily }) {
  const [metric, setMetric] = useState('sales');
  const [range, setRange] = useState(7);
  const [hover, setHover] = useState(null);
  const [wrapRef, width] = useWidth();
  const rows = daily.slice(-range);
  const fmt = metric === 'sales' ? inrShort : (v) => String(Math.round(v * 10) / 10);
  const values = rows.map((r) => r[metric]);
  const total = values.reduce((a, b) => a + b, 0);
  const max = niceMax(Math.max(...values, 0), metric === 'orders');

  const H = 240;
  const pad = { l: 46, r: 14, t: 16, b: 30 };
  const iw = width - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const x = (i) => pad.l + (rows.length === 1 ? iw / 2 : (i * iw) / (rows.length - 1));
  const y = (v) => pad.t + ih - (v / max) * ih;
  const line = smoothPath(values.map((v, i) => [x(i), y(v)]));
  const area = line ? `${line} L${x(rows.length - 1)},${pad.t + ih} L${x(0)},${pad.t + ih} Z` : '';
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max);
  // as many date labels as fit (about one per 64px), always including the last day
  const every = Math.ceil(rows.length / Math.max(2, Math.floor(iw / 64)));
  const day = (d) => new Date(`${d}T12:00:00`);
  const band = Math.min(44, iw / rows.length);

  const onMove = (event) => {
    const box = event.currentTarget.getBoundingClientRect();
    const px = ((event.clientX - box.left) / box.width) * width;
    const i = Math.round(((px - pad.l) / iw) * (rows.length - 1));
    setHover(Math.max(0, Math.min(rows.length - 1, i)));
  };

  const h = hover != null ? rows[hover] : null;

  return (
    <section className="dash-card dash-chart-card">
      <div className="dash-card-head">
        <div>
          <h2>Summary</h2>
          <p className="dash-sub">
            {metric === 'sales' ? inr(total) : `${total} order${total === 1 ? '' : 's'}`} in the last {range} days
          </p>
        </div>
        <div className="dash-chart-controls">
          <div className="dash-seg" role="group" aria-label="Show">
            <button type="button" className={metric === 'sales' ? 'on' : ''} aria-pressed={metric === 'sales'} onClick={() => setMetric('sales')}>Sales</button>
            <button type="button" className={metric === 'orders' ? 'on' : ''} aria-pressed={metric === 'orders'} onClick={() => setMetric('orders')}>Orders</button>
          </div>
          <select className="dash-select" value={range} onChange={(e) => { setRange(Number(e.target.value)); setHover(null); }} aria-label="Period">
            <option value={7}>Last 7 days</option>
            <option value={14}>Last 14 days</option>
            <option value={30}>Last 30 days</option>
          </select>
        </div>
      </div>

      <div className="dash-chart" ref={wrapRef}>
        <svg
          width={width}
          height={H}
          viewBox={`0 0 ${width} ${H}`}
          role="img"
          aria-label={`${metric === 'sales' ? 'Sales' : 'Orders'} per day for the last ${range} days, total ${metric === 'sales' ? inr(total) : total}`}
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
        >
          <defs>
            <linearGradient id="dashArea" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.16" />
              <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {ticks.map((v) => (
            <g key={v}>
              <line x1={pad.l} x2={width - pad.r} y1={y(v)} y2={y(v)} className="dash-grid" />
              <text x={pad.l - 10} y={y(v) + 4} textAnchor="end" className="dash-axis">{fmt(v)}</text>
            </g>
          ))}
          {rows.map((r, i) => ((rows.length - 1 - i) % every === 0) && (
            <text key={r.date} x={x(i)} y={H - 8} textAnchor={i === rows.length - 1 ? 'end' : 'middle'} className={`dash-axis${hover === i ? ' on' : ''}`}>
              {day(r.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
            </text>
          ))}
          {h && <rect x={x(hover) - band / 2} y={pad.t} width={band} height={ih} rx="8" className="dash-hover-band" />}
          <path d={area} fill="url(#dashArea)" />
          <path d={line} className="dash-line" />
          {h && <circle cx={x(hover)} cy={y(values[hover])} r="5" className="dash-dot" />}
        </svg>
        {h && (
          <div className="dash-tip" style={{ left: Math.min(Math.max(x(hover), 80), width - 80), top: Math.max(y(values[hover]) - 14, 0) }}>
            <b>{day(h.date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</b>
            <span>{inr(h.sales)} · {h.orders} order{h.orders === 1 ? '' : 's'}</span>
          </div>
        )}
        {total === 0 && <div className="dash-chart-empty">No {metric === 'sales' ? 'sales' : 'orders'} in the last {range} days</div>}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------- lists

function Thumb({ src, name }) {
  return src
    ? <img className="dash-thumb" src={src} alt="" loading="lazy" />
    : <span className={`dash-thumb dash-thumb-empty ${toneFor(name)}`} aria-hidden="true">{initials(name)}</span>;
}

function StatusPill({ status }) {
  return <span className={`dash-status s-${status}`}>{STATUS_LABELS[status] || status}</span>;
}

const num = (v) => Math.round(v).toLocaleString('en-IN');
const pct = (v) => `${v.toFixed(1)}%`;

export default function DashboardPanel({ go, onSummary }) {
  const { data, error, loading, reload } = useAdminQuery('dashboard');
  const s = data?.summary;
  const ins = data?.insights;
  const [monthName] = useState(() => new Date().toLocaleDateString('en-IN', { month: 'long' }));
  const [today] = useState(() => new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }));

  useEffect(() => {
    if (s && onSummary) onSummary({ toShip: s.toShip, lowStock: s.lowStock.length });
  }, [s, onSummary]);

  const kpis = useMemo(() => [
    { key: 'revenue', tone: 'peach', label: `${monthName} revenue`, format: inr, onClick: () => go('orders') },
    { key: 'newCustomers', tone: 'mint', label: 'New customers', format: num, onClick: () => go('customers') },
    { key: 'repeatRate', tone: 'sky', label: 'Repeat purchase rate', format: pct },
    { key: 'aov', tone: 'lime', label: 'Average order value', format: inr },
    { key: 'profit', tone: 'rose', label: `${monthName} profit`, format: inr, onClick: () => go('expenses') },
  ], [monthName, go]);

  return (
    <div className="dash">
      <div className="dash-head">
        <div>
          <h1>Welcome back!</h1>
          <p>Here’s what’s happening with your store today · {today}</p>
        </div>
        <div className="dash-head-actions">
          <button type="button" className="dash-btn outline" onClick={reload} disabled={loading}>
            <RefreshCw size={15} className={loading ? 'spin' : ''} /> Refresh
          </button>
          <button type="button" className="dash-btn dark" onClick={() => go('orders', { newOrder: true })}>
            <Plus size={16} /> New order
          </button>
        </div>
      </div>

      <LoadError error={error} onRetry={reload} />
      {loading && !data && <Loading label="Loading your store…" />}

      {s && ins && (
        <>
          <div>
            <div className="dash-kpis">
              {kpis.map((k) => <Kpi key={k.key} tone={k.tone} label={k.label} kpi={ins.kpis[k.key]} format={k.format} onClick={k.onClick} />)}
            </div>
            <p className="dash-note">{monthName} so far, compared with the same days of last month.</p>
          </div>

          <div className="dash-ops">
            <button type="button" className="dash-op" onClick={() => go('orders')}>
              <span className="dash-op-icon"><ShoppingBag size={17} /></span>
              <span><small>Today’s sales</small><b>{inr(s.todaySales)}</b><em>{s.todayOrders} order{s.todayOrders === 1 ? '' : 's'}</em></span>
            </button>
            <button type="button" className={`dash-op${s.toShip ? ' warn' : ''}`} onClick={() => go('orders', { filter: 'toship' })}>
              <span className="dash-op-icon"><Truck size={17} /></span>
              <span><small>To pack &amp; ship</small><b>{s.toShip}</b><em>{s.pendingOrders} not delivered yet</em></span>
            </button>
            <button type="button" className={`dash-op${s.unpaidOrders ? ' warn' : ''}`} onClick={() => go('orders', { filter: 'unpaid' })}>
              <span className="dash-op-icon"><Wallet size={17} /></span>
              <span><small>Payment pending</small><b>{inr(s.unpaidAmount)}</b><em>{s.unpaidOrders} unpaid order{s.unpaidOrders === 1 ? '' : 's'}</em></span>
            </button>
            <button type="button" className={`dash-op${s.lowStock.length ? ' danger' : ''}`} onClick={() => go('products', { filter: 'low' })}>
              <span className="dash-op-icon"><Package size={17} /></span>
              <span><small>Low stock</small><b>{s.lowStock.length}</b><em>products with 3 or less</em></span>
            </button>
          </div>

          <div className="dash-row">
            <SalesChart daily={ins.daily} />

            <section className="dash-card">
              <div className="dash-card-head">
                <div>
                  <h2>Most selling products</h2>
                  <p className="dash-sub">Last 30 days</p>
                </div>
                <button type="button" className="dash-link" onClick={() => go('products')}>All <ChevronRight size={14} /></button>
              </div>
              {ins.topProducts.length ? (
                <ul className="dash-list">
                  {ins.topProducts.map((p) => (
                    <li key={p.id}>
                      <Thumb src={p.image} name={p.title} />
                      <div className="dash-list-main">
                        <b title={p.title}>{p.title}</b>
                        <span>{inr(p.sales)} sales</span>
                      </div>
                      <span className="dash-count">{p.sold} sold</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty icon={<Package size={22} />} title="No sales yet">Best sellers show here once orders come in.</Empty>
              )}
            </section>
          </div>

          <div className="dash-row">
            <section className="dash-card dash-orders">
              <div className="dash-card-head">
                <h2>Recent orders</h2>
                <button type="button" className="dash-btn outline sm" onClick={() => go('orders')}>View all</button>
              </div>
              {data.recentOrders.length ? (
                <div className="dash-table-wrap">
                  <table className="dash-table">
                    <thead>
                      <tr><th>Product</th><th>Customer</th><th>Order</th><th>Date</th><th className="num">Total</th><th>Status</th></tr>
                    </thead>
                    <tbody>
                      {data.recentOrders.map((o) => {
                        const first = o.items[0];
                        const more = o.items.length - 1;
                        return (
                          <tr key={o.id}>
                            <td>
                              <div className="dash-prod">
                                <Thumb src={first?.image} name={first?.title || o.name} />
                                <span title={o.items.map((i) => `${i.quantity}× ${i.title}`).join(', ')}>
                                  {first ? first.title : 'Custom order'}
                                  {more > 0 && <small> +{more} more</small>}
                                </span>
                              </div>
                            </td>
                            <td><button type="button" className="dash-cust" title={o.customer.name} onClick={() => go('orders', { search: o.customer.phone || o.customer.name })}>{o.customer.name}</button></td>
                            <td className="dash-muted">{o.name}</td>
                            <td className="dash-muted">{shortDate(o.createdAt)}</td>
                            <td className="num">{inr(o.total)}{!o.paid && o.status !== 'cancelled' && <small className="dash-unpaid">Unpaid</small>}</td>
                            <td><StatusPill status={o.status} /></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <Empty icon={<ShoppingBag size={22} />} title="No orders yet">Add your first WhatsApp order with “New order”.</Empty>
              )}
            </section>

            <section className="dash-card">
              <div className="dash-card-head">
                <div>
                  <h2>Weekly top customers</h2>
                  <p className="dash-sub">Last 7 days, by amount</p>
                </div>
              </div>
              {ins.topCustomers.length ? (
                <ul className="dash-list">
                  {ins.topCustomers.map((c) => (
                    <li key={c.id || c.name}>
                      <span className={`dash-avatar ${toneFor(c.name)}`} aria-hidden="true">{initials(c.name)}</span>
                      <div className="dash-list-main">
                        <b>{c.name}</b>
                        <span>{c.orders} order{c.orders === 1 ? '' : 's'} · {inr(c.spent)}</span>
                      </div>
                      <button type="button" className="dash-btn outline sm" onClick={() => go('orders', { search: c.phone || c.name })} aria-label={`View orders of ${c.name}`}>View</button>
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty icon={<Users size={22} />} title="No orders this week">Customers who order this week show here.</Empty>
              )}
            </section>
          </div>

          <div className="dash-row even">
            <section className="dash-card">
              <div className="dash-card-head">
                <h2>{monthName} money</h2>
                <button type="button" className="dash-link" onClick={() => go('expenses')}>Kharcha <ChevronRight size={14} /></button>
              </div>
              <table className="biz-money">
                <tbody>
                  <tr><td>Sales</td><td>{inr(s.monthSales)}</td></tr>
                  <tr><td>Product cost <small>(only products with a cost price)</small></td><td>− {inr(s.monthProductCost)}</td></tr>
                  <tr><td>Kharcha (expenses)</td><td>− {inr(s.monthExpenses)}</td></tr>
                  <tr className={s.monthProfit < 0 ? 'loss' : 'profit'}><td>Profit</td><td>{inr(s.monthProfit)}</td></tr>
                </tbody>
              </table>
            </section>

            <section className="dash-card">
              <div className="dash-card-head">
                <h2>Low stock</h2>
                <button type="button" className="dash-link" onClick={() => go('products', { filter: 'low' })}>Restock <ChevronRight size={14} /></button>
              </div>
              {s.lowStock.length ? (
                <ul className="dash-list">
                  {s.lowStock.slice(0, 5).map((p) => (
                    <li key={p.id}>
                      <Thumb src={p.image} name={p.title} />
                      <div className="dash-list-main"><b title={p.title}>{p.title}</b></div>
                      <span className={`dash-count ${p.stock <= 0 ? 'out' : 'low'}`}>
                        {p.stock <= 0 ? <><AlertTriangle size={12} /> Out of stock</> : `${p.stock} left`}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty icon={<Package size={22} />} title="Stock looks good">No product is at 3 or less.</Empty>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
