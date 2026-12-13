import { useState } from 'react';
import { MessageCircle, RefreshCw, Search, Users } from 'lucide-react';
import useAdminQuery from './useAdminQuery';
import { Empty, LoadError, Loading, PanelHead } from './BizCommon';
import { inr, shortDate, whatsappLink } from '../../lib/adminApi';

export default function CustomersPanel({ intent }) {
  const [search, setSearch] = useState(intent?.search || '');
  const [query, setQuery] = useState(intent?.search || '');
  const { data, error, loading, reload } = useAdminQuery('customers.list', { search: query });
  const customers = data?.customers || [];
  const repeat = customers.filter((c) => c.orders > 1).length;

  return (
    <div className="biz-panel">
      <PanelHead title="Customers" hint="Everyone who ordered from you. Customers are saved automatically when you add an order.">
        <button type="button" className="btn btn-outline" onClick={reload} disabled={loading}><RefreshCw size={15} /> Refresh</button>
      </PanelHead>

      <div className="biz-toolbar">
        <form className="biz-search" onSubmit={(e) => { e.preventDefault(); setQuery(search); }}>
          <Search size={15} />
          <input className="input" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or phone" />
          {query && <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setSearch(''); setQuery(''); }}>Clear</button>}
        </form>
        {data && <p className="biz-muted">{customers.length} customers · {repeat} ordered more than once</p>}
      </div>

      <LoadError error={error} onRetry={reload} />
      {loading && !data && <Loading />}
      {data && !customers.length && <Empty icon={<Users size={22} />} title="No customers yet">They appear here after their first order.</Empty>}

      {customers.length > 0 && (
        <div className="biz-table-wrap">
          <table className="biz-table">
            <thead>
              <tr><th>Name</th><th>Phone</th><th>City</th><th>Orders</th><th>Total spent</th><th>Last order</th><th /></tr>
            </thead>
            <tbody>
              {customers.map((c) => (
                <tr key={c.id}>
                  <td data-label="Name"><b>{c.name}</b>{c.orders > 1 && <span className="biz-badge good">Repeat</span>}</td>
                  <td data-label="Phone">{c.phone || <span className="biz-muted">—</span>}</td>
                  <td data-label="City">{c.city || <span className="biz-muted">—</span>}</td>
                  <td data-label="Orders">{c.orders}</td>
                  <td data-label="Spent">{inr(c.spent)}</td>
                  <td data-label="Last order">{c.lastOrder ? `${c.lastOrder.name} · ${shortDate(c.lastOrder.date)}` : '—'}</td>
                  <td>
                    {c.phone && (
                      <a className="btn btn-outline btn-sm biz-wa" href={whatsappLink(c.phone, `Hi ${c.name.split(' ')[0]}! 💖 This is Preeti & You.`)} target="_blank" rel="noreferrer">
                        <MessageCircle size={14} /> WhatsApp
                      </a>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
