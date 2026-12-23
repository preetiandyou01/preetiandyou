import { Link, useParams } from 'react-router-dom';
import { Check, ShoppingBag, MapPin, Mail } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatDate } from '../lib/format';
import { Seo } from '../lib/seo';

export default function OrderSuccess() {
  const { orderId } = useParams();
  const { orders, isShopify } = useStore();
  const order = orders.find((o) => o.id === orderId || o.name === orderId) || orders[0];

  return (
    <div className="container">
      <Seo title="Order placed" noindex />
      <div className="success-wrap">
        <div className="success-icon"><Check size={40} /></div>
        <h1 style={{ fontSize: 30, marginBottom: 10 }}>Your order is placed!</h1>
        <p className="text-muted">
          {isShopify
            ? 'Thank you for shopping with Preeti & You. Your payment went through and your order is confirmed. We will message you on WhatsApp with your design and delivery updates.'
            : 'Thank you for shopping with Preeti & You. This was a demo order — no payment was collected.'}
        </p>

        {order && (
          <div className="card card-body" style={{ textAlign: 'left', marginTop: 26 }}>
            <div className="summary-row"><span>Order ID</span><b>{order.name || order.id}</b></div>
            <div className="summary-row"><span>Placed on</span><b>{formatDate(order.date)}</b></div>
            <div className="summary-row"><span>Items</span><b>{order.items?.reduce((sum, item) => sum + item.quantity, 0) || 0}</b></div>
            <div className="summary-row total"><span>Amount</span><span>₹{Math.round(order.total).toLocaleString('en-IN')}</span></div>
            {order.address && (
              <div className="small text-muted" style={{ marginTop: 12, display: 'flex', gap: 8 }}>
                <MapPin size={14} /> {[
                  order.address.flatno || order.address.address1,
                  order.address.area || order.address.address2,
                  order.address.city_district || order.address.city,
                  order.address.pincode || order.address.zip,
                ].filter(Boolean).join(', ')}
              </div>
            )}
            <div className="small text-muted" style={{ marginTop: 8, display: 'flex', gap: 8 }}>
              <Mail size={14} /> Updates will be sent on WhatsApp and to your email address.
            </div>
          </div>
        )}

        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 24, flexWrap: 'wrap' }}>
          <Link className="btn btn-primary" to="/account/orders"><ShoppingBag size={15} /> View My Orders</Link>
          <Link className="btn btn-outline" to="/">Continue Shopping</Link>
        </div>
      </div>
    </div>
  );
}
