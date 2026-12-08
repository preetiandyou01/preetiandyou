import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Heart, Trash2, ShoppingBag, Lock, Tag, ArrowRight, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Breadcrumbs, EmptyState } from '../components/Common';

export default function Cart() {
  const { cart, updateQuantity, removeLine, applyCoupon, couponCode, getProduct, toggleWishlist, wishlist, isShopify, toast } = useStore();
  const [code, setCode] = useState(couponCode || '');
  const navigate = useNavigate();

  const missing = Math.max(0, 499 - (cart.subtotal - (cart.discount || 0)));

  const checkout = () => {
    if (isShopify && cart.checkoutUrl) {
      window.location.href = cart.checkoutUrl;
    } else if (cart.lines.length) {
      navigate('/checkout');
    } else {
      toast('Your bag is empty', 'error');
    }
  };

  return (
    <div className="container">
      <Breadcrumbs items={[{ label: 'Shopping Bag' }]} />
      <div className="page-head">
        <h1>Your Shopping Bag <span className="text-muted" style={{ fontSize: 16, fontWeight: 500 }}>({cart.totalQuantity} items)</span></h1>
      </div>

      {cart.lines.length === 0 ? (
        <EmptyState
          icon={<ShoppingBag />}
          title="Your bag is empty"
          description="Looks like you haven't added anything yet. Let's find something you love."
        />
      ) : (
        <div className="cart-layout">
          <div className="card">
            <div style={{ padding: '14px 16px', background: 'var(--amber-soft)', borderRadius: '12px 12px 0 0', fontSize: 12 }}>
              <Truck size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              {missing > 0 ? <>Add <b>₹{missing}</b> more to get free delivery</> : <b>Yay! You've unlocked free delivery.</b>}
              <div className="free-ship-bar"><div className="free-ship-fill" style={{ width: `${Math.min(100, ((499 - missing) / 499) * 100)}%` }} /></div>
            </div>

            {cart.lines.map((line) => {
              const product = getProduct(line.handle || line.productId);
              const saved = product && wishlist.includes(product.handle);
              return (
                <div className="cart-line" key={line.id}>
                  <Link to={`/products/${line.handle || ''}`}>
                    <img src={line.image || product?.images?.[0]} alt={line.title} />
                  </Link>
                  <div className="cart-line-info">
                    <Link to={`/products/${line.handle || ''}`} className="cart-line-title">{line.title}</Link>
                    {line.options?.length > 0
                      ? <div className="cart-line-variant">{line.options.map((o) => `${o.name}: ${o.value}`).join(' · ')}</div>
                      : line.variantTitle && line.variantTitle !== 'Default Title' && <div className="cart-line-variant">{line.variantTitle}</div>}
                    <div className="qty-control">
                      <button onClick={() => updateQuantity(line.id, line.quantity - 1)} aria-label="Decrease quantity">−</button>
                      <span>{line.quantity}</span>
                      <button onClick={() => updateQuantity(line.id, line.quantity + 1)} aria-label="Increase quantity">+</button>
                    </div>
                  </div>
                  <div className="cart-line-actions">
                    <b>₹{Math.round(line.price * line.quantity).toLocaleString('en-IN')}</b>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 5 }}>
                      <button className="link" onClick={() => {
                        if (product && !saved) toggleWishlist(product);
                        removeLine(line.id);
                      }}><Heart size={12} /> Save for later</button>
                      <button className="link text-muted" onClick={() => removeLine(line.id)}><Trash2 size={12} /> Remove</button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <aside className="card summary-card card-body">
            <h3 style={{ fontSize: 16, marginBottom: 14 }}>Price Details</h3>
            <div className="summary-row"><span>Subtotal ({cart.totalQuantity} items)</span><b>₹{Math.round(cart.subtotal).toLocaleString('en-IN')}</b></div>
            {cart.discount > 0 && <div className="summary-row text-amber"><span>Coupon discount</span><b>− ₹{Math.round(cart.discount).toLocaleString('en-IN')}</b></div>}
            <div className="summary-row"><span>Delivery fee</span><b>{isShopify ? <span className="text-muted">Calculated at checkout</span> : cart.shipping === 0 ? <span className="text-amber">FREE</span> : `₹${Math.round(cart.shipping)}`}</b></div>
            <div className="summary-row total"><span>{isShopify ? 'Subtotal before delivery' : 'Total Amount'}</span><span>₹{Math.round(cart.total).toLocaleString('en-IN')}</span></div>

            <div className="coupon-row">
              <input className="input" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Enter coupon code" />
              <button className="btn btn-outline btn-sm" onClick={() => applyCoupon(code)}>Apply</button>
            </div>
            {!isShopify && <p className="small text-muted">Try <b>NEW100</b> for ₹100 off.</p>}

            <button className="btn btn-primary btn-block" style={{ marginTop: 18 }} onClick={checkout}>
              <Lock size={15} /> Proceed to Checkout <ArrowRight size={15} />
            </button>
            <p className="small text-muted text-center" style={{ marginTop: 12 }}>
              <Tag size={12} /> Payments are processed securely by Shopify
            </p>
            <Link className="btn btn-ghost btn-block btn-sm" to="/shop">Continue Shopping</Link>
          </aside>
        </div>
      )}
    </div>
  );
}
