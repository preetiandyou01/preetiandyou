import { useState } from 'react';
import {
  AlertTriangle, IndianRupee, Package, PiggyBank, Plus, RefreshCw, ShoppingBag, Truck, Wallet,
} from 'lucide-react';
import useAdminQuery from './useAdminQuery';
import { Empty, LoadError, Loading, PaidBadge, PanelHead, StatusBadge } from './BizCommon';
import { inr, shortDate } from '../../lib/adminApi';

function Stat({ icon, label, value, sub, tone = '', onClick }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag type={onClick ? 'button' : undefined} className={`biz-stat ${tone}`} onClick={onClick}>
      <span className="biz-stat-icon">{icon}</span>
      <span className="biz-stat-label">{label}</span>
      <b className="biz-stat-value">{value}</b>
      {sub && <span className="biz-stat-sub">{sub}</span>}
    </Tag>
  );
}

export default function DashboardPanel({ go }) {
  const { data, error, loading, reload } = useAdminQuery('dashboard');
  const s = data?.summary;
  const [monthName] = useState(() => new Date().toLocaleDateString('en-IN', { month: 'long' }));

  return (
    <div className="biz-panel">
      <PanelHead title="Dashboard" hint="Your business today and this month, live from Shopify.">
        <button type="button" className="btn btn-primary" onClick={() => go('orders', { newOrder: true })}><Plus size={16} /> New order</button>
        <button type="button" className="btn btn-outline" onClick={reload} disabled={loading}><RefreshCw size={15} /> Refresh</button>
      </PanelHead>
      <LoadError error={error} onRetry={reload} />
      {loading && !data && <Loading />}
      {s && (
        <>
          <div className="biz-stats">
            <Stat icon={<IndianRupee size={18} />} label="Today's sales" value={inr(s.todaySales)} sub={`${s.todayOrders} order${s.todayOrders === 1 ? '' : 's'}`} />
            <Stat icon={<ShoppingBag size={18} />} label={`${monthName} sales`} value={inr(s.monthSales)} sub={`${s.monthOrders} orders`} />
            <Stat icon={<Truck size={18} />} label="To pack & ship" value={s.toShip} sub={`${s.pendingOrders} not delivered yet`} tone={s.toShip ? 'warn' : ''} onClick={() => go('orders', { filter: 'toship' })} />
            <Stat icon={<Wallet size={18} />} label="Payment pending" value={inr(s.unpaidAmount)} sub={`${s.unpaidOrders} unpaid order${s.unpaidOrders === 1 ? '' : 's'}`} tone={s.unpaidOrders ? 'warn' : ''} onClick={() => go('orders', { filter: 'unpaid' })} />
            <Stat icon={<Package size={18} />} label="Low stock" value={s.lowStock.length} sub="products with 3 or less" tone={s.lowStock.length ? 'danger' : ''} onClick={() => go('products', { filter: 'low' })} />
            <Stat icon={<PiggyBank size={18} />} label={`${monthName} profit`} value={inr(s.monthProfit)} sub="sales − product cost − kharcha" tone={s.monthProfit < 0 ? 'danger' : 'good'} onClick={() => go('expenses')} />
          </div>

          <div className="biz-grid-2">
            <section className="biz-card">
              <div className="biz-card-head">
                <h2>Latest orders</h2>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => go('orders')}>See all</button>
              </div>
              {data.recentOrders.length ? (
                <ul className="biz-list">
                  {data.recentOrders.map((o) => (
                    <li key={o.id}>
                      <div>
                        <b>{o.name} · {o.customer.name}</b>
                        <span>{shortDate(o.createdAt)} · {o.items.map((i) => `${i.quantity}× ${i.title}`).join(', ')}</span>
                      </div>
                      <div className="biz-list-end">
                        <b>{inr(o.total)}</b>
                        <span><StatusBadge status={o.status} /> <PaidBadge paid={o.paid} /></span>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty icon={<ShoppingBag size={22} />} title="No orders yet">Add your first WhatsApp order with “New order”.</Empty>
              )}
            </section>

            <section className="biz-card">
              <div className="biz-card-head">
                <h2>{monthName} money</h2>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => go('expenses')}>Kharcha</button>
              </div>
              <table className="biz-money">
                <tbody>
                  <tr><td>Sales</td><td>{inr(s.monthSales)}</td></tr>
                  <tr><td>Product cost <small>(only products with a cost price)</small></td><td>− {inr(s.monthProductCost)}</td></tr>
                  <tr><td>Kharcha (expenses)</td><td>− {inr(s.monthExpenses)}</td></tr>
                  <tr className={s.monthProfit < 0 ? 'loss' : 'profit'}><td>Profit</td><td>{inr(s.monthProfit)}</td></tr>
                </tbody>
              </table>
              {s.lowStock.length > 0 && (
                <div className="biz-low">
                  <h3><AlertTriangle size={15} /> Low stock</h3>
                  <ul>
                    {s.lowStock.slice(0, 6).map((p) => (
                      <li key={p.id}>
                        <span>{p.title}</span>
                        <b className={p.stock <= 0 ? 'out' : ''}>{p.stock <= 0 ? 'Out of stock' : `${p.stock} left`}</b>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
