import { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { formatDate } from '../lib/format';

export default function Invoice() {
  const { orderId } = useParams();
  const { orders, user } = useStore();
  const order = orders.find((o) => o.id === orderId || o.name === orderId) || orders[0];

  useEffect(() => {
    if (order) setTimeout(() => window.print(), 500);
  }, [order]);

  if (!order) return <div className="empty-state"><h3>Invoice not found</h3></div>;

  const address = order.address || {};
  const name = address.fullname || [address.firstName, address.lastName].filter(Boolean).join(' ') || user?.displayName || 'Customer';

  return (
    <div className="container">
      <div className="invoice">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 20 }}>
          <div>
            <img src="/images/greyoca_logo.png" alt="Greyoca" style={{ height: 42, marginBottom: 10 }} onError={(e) => { e.currentTarget.style.display = 'none'; }} />
            <h2 style={{ fontSize: 20 }}>GREYOCA</h2>
            <p className="small text-muted">Fashion for every version of you.<br />support@greyoca.com · +91 8796187569</p>
          </div>
          <div style={{ textAlign: 'right' }}>
            <h3 style={{ fontSize: 16 }}>TAX INVOICE</h3>
            <p className="small text-muted">Order: {order.name || order.id}<br />Date: {formatDate(order.date)}<br />Status: {order.status}</p>
          </div>
        </div>
        <div className="divider" />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
          <div>
            <h4 className="small uppercase">Billed To</h4>
            <p className="small">{name}<br />
              {[address.flatno || address.address1, address.area || address.address2, address.city_district || address.city, address.state || address.province, address.pincode || address.zip].filter(Boolean).join(', ')}<br />
              {address.mobile || address.phone}
            </p>
          </div>
          <div style={{ textAlign: 'right' }}>
            <h4 className="small uppercase">Payment</h4>
            <p className="small">Method: {order.paymentMethod || 'Shopify Payments'}<br />Status: {order.status}</p>
          </div>
        </div>
        <table className="invoice-table">
          <thead><tr><th>Item</th><th>Size</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead>
          <tbody>
            {(order.items || []).map((item, index) => (
              <tr key={index}>
                <td>{item.title}</td>
                <td>{item.variantTitle || '—'}</td>
                <td>{item.quantity}</td>
                <td>₹{Math.round(item.price).toLocaleString('en-IN')}</td>
                <td>₹{Math.round(item.price * item.quantity).toLocaleString('en-IN')}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div style={{ marginTop: 20, maxWidth: 280, marginLeft: 'auto' }}>
          <div className="summary-row"><span>Subtotal</span><b>₹{Math.round(order.subtotal ?? order.total).toLocaleString('en-IN')}</b></div>
          {order.discount > 0 && <div className="summary-row"><span>Discount</span><b>− ₹{Math.round(order.discount)}</b></div>}
          <div className="summary-row"><span>Delivery</span><b>₹{Math.round(order.shipping || 0)}</b></div>
          <div className="summary-row total"><span>Grand Total</span><span>₹{Math.round(order.total).toLocaleString('en-IN')}</span></div>
        </div>
        <p className="text-center small text-muted" style={{ marginTop: 40 }}>Thank you for shopping with Greyoca.</p>
      </div>
    </div>
  );
}
