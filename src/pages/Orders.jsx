import { Link } from 'react-router-dom';
import { Package, Download, RotateCcw, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useSiteImage } from '../context/SiteImagesContext';
import { BreadcrumbAndTitle, EmptyState } from '../components/Common';
import { formatDate } from '../lib/format';

export default function Orders() {
  const { orders } = useStore();
  const placeholder = useSiteImage('store.placeholder') || '/images/placeholder.svg';

  return (
    <>
      <BreadcrumbAndTitle items={[{ label: 'My Account', to: '/account' }, { label: 'Orders' }]} title="My Orders" subtitle="Track and manage all your orders" />

      {orders.length === 0 ? (
        <EmptyState icon={<Package />} title="No orders yet" description="Your orders will appear here once you place one." />
      ) : (
        orders.map((order) => (
          <div className="order-card" key={order.id}>
            <div className="order-head">
              <span><b>{order.name || order.id}</b> · {formatDate(order.date)}</span>
              <span>
                <span className={`status-pill ${String(order.status).toLowerCase()}`}>{order.status}</span>
                {' '}<span className="status-pill pending">{order.fulfillment?.replace(/_/g, ' ')}</span>
              </span>
            </div>
            <div className="order-body">
              <img src={order.items?.[0]?.image || placeholder} alt="" />
              <div style={{ flex: 1, minWidth: 0 }}>
                <b style={{ fontSize: 13 }}>{order.items?.[0]?.title}</b>
                {order.items?.length > 1 && <div className="small text-muted">+ {order.items.length - 1} more item(s)</div>}
                <div className="small text-muted">Total: ₹{Math.round(order.total).toLocaleString('en-IN')} · {order.items?.reduce((sum, i) => sum + i.quantity, 0)} items</div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-end' }}>
                <Link className="btn btn-outline btn-sm" to={`/account/invoice/${order.id}`}><Download size={13} /> Invoice</Link>
                <Link className="link small" to="/returns"><RotateCcw size={12} /> Return / Exchange</Link>
                <Link className="link small" to="/track-order"><Truck size={12} /> Track Order</Link>
              </div>
            </div>
          </div>
        ))
      )}
    </>
  );
}
