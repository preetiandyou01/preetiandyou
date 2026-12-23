import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Heart, Trash2, ShoppingBag, Lock, ArrowRight, Truck, MessageCircle } from 'lucide-react';
import { useStore, isHamperItem } from '../context/StoreContext';
import { isBox } from '../data/hamperBoxes';
import { Breadcrumbs, EmptyState } from '../components/Common';
import { Seo } from '../lib/seo';
import { customLabel, readCustomAttributes } from '../lib/customiser';
import WelcomeNudge from '../components/WelcomeNudge';
import { DELIVERY, freeDeliveryShortfall } from '../lib/delivery';
import PincodeCheck from '../components/PincodeCheck';

// Lines added from Build Your Hamper carry a Hamper attribute naming their box.
const hamperOf = (line) => line.attributes?.find((a) => a.key === 'Hamper')?.value || '';

const WHATSAPP = '917303757736';

// Orders are paid online at checkout (Razorpay). This link only lets the shopper
// ask a question about the bag on WhatsApp before paying.
function whatsappCartLink(cart, { delivery = 0, payable = cart.total } = {}) {
  const items = cart.lines
    .map((line) => {
      const variant = line.options?.length
        ? line.options.map((o) => o.value).join(' / ')
        : line.variantTitle && line.variantTitle !== 'Default Title' ? line.variantTitle : '';
      const hamper = hamperOf(line);
      const { photos, details } = readCustomAttributes(line.attributes);
      const extra = photos.length
        ? `\n  ${details.filter((d) => d.key !== 'Photos').map((d) => `${d.key}: ${d.value}`).join('\n  ')}${details.length > 1 ? '\n  ' : ''}Photos: ${photos.join(' ')}`
        : '';
      return `• ${line.title}${variant ? ` (${variant})` : ''} × ${line.quantity} = ₹${Math.round(line.price * line.quantity)}${hamper ? ` [${hamper}]` : ''}${extra}`;
    })
    .join('\n');
  const text = `Hi Preeti & You! I have a question about these gifts:\n${items}${delivery ? `\nDelivery: ₹${delivery}` : ''}\nTotal: ₹${Math.round(payable)}`;
  return `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`;
}

export default function Cart() {
  const { cart, updateQuantity, removeLine, applyCoupon, removeCoupon, couponCode, getProduct, toggleWishlist, wishlist, isShopify, toast, itemsTotal, delivery, payable } = useStore();
  const shortfall = freeDeliveryShortfall(itemsTotal);
  const [code, setCode] = useState('');
  // Shopify gives the total after discounts; the demo cart gives the discount itself.
  const discount = cart.discount || Math.max(0, (cart.subtotal || 0) - (cart.total || 0));
  const navigate = useNavigate();


  // Hamper items are sold only inside a hamper. If the box was removed from the
  // bag, its items cannot be ordered on their own.
  const boxed = new Set(cart.lines.filter((l) => isBox(getProduct(l.handle) || { handle: l.handle })).map(hamperOf).filter(Boolean));
  const loose = cart.lines.filter((l) => {
    const p = getProduct(l.handle);
    return p && isHamperItem(p) && !(hamperOf(l) && boxed.has(hamperOf(l)));
  });

  const checkout = () => {
    if (loose.length) {
      toast('Some gifts can only go inside a hamper box. Remove them or build a hamper.', 'error');
      return;
    }
    if (cart.lines.length) {
      navigate('/checkout');
    } else {
      toast('Your bag is empty', 'error');
    }
  };

  return (
    <div className="container">
      <Seo title="Shopping Bag" noindex />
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
              {shortfall > 0
                ? <span>Add <b>₹{shortfall}</b> more for <b>FREE delivery</b> (₹{DELIVERY.fee} below ₹{DELIVERY.freeFrom}).</span>
                : <b>Yay! You get FREE delivery on this order.</b>}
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
                    {hamperOf(line) && <div className="cart-line-hamper">🎁 In {hamperOf(line)}</div>}
                    {customLabel(line.attributes) && <div className="cart-line-variant">{customLabel(line.attributes)}</div>}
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
            {discount > 0 && <div className="summary-row text-amber"><span>Coupon discount</span><b>− ₹{Math.round(discount).toLocaleString('en-IN')}</b></div>}
            <div className="summary-row"><span>Delivery fee</span><b>{delivery ? `₹${delivery}` : <span className="text-amber">FREE</span>}</b></div>
            <div className="summary-row total"><span>Total Amount</span><span>₹{Math.round(payable).toLocaleString('en-IN')}</span></div>
            <PincodeCheck personalised={cart.lines.some((l) => l.attributes?.some((a) => a.key === 'Photos'))} />

            <WelcomeNudge />
            {couponCode ? (
              <div className="ck-coupon-on">
                <span>✓ <b>{couponCode}</b> {cart.discountCodes?.some((d) => d.code?.toUpperCase() === couponCode && d.applicable === false) ? 'saved' : 'applied'}</span>
                <button type="button" className="link" onClick={removeCoupon}>Remove</button>
              </div>
            ) : (
              <form className="coupon-row" onSubmit={async (e) => { e.preventDefault(); if (await applyCoupon(code)) setCode(''); }}>
                <input className="input" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Enter coupon code" aria-label="Coupon code" />
                <button className="btn btn-outline btn-sm" disabled={!code.trim()}>Apply</button>
              </form>
            )}
            {!isShopify && <p className="small text-muted">Try <b>NEW100</b> for ₹100 off.</p>}

            {isShopify && (
              <div className="gl-cart-note">
                <b>🎁 Don&apos;t know their address?</b>
                <span>Choose <b>Send as a gift link</b> at checkout. They add the address themselves.</span>
              </div>
            )}
            <div className="wa-order-note">
              <b>Pay online, safely</b>
              <span>Pay by UPI, card, net banking or wallet at checkout (Razorpay). Your order is placed once the payment goes through. No Cash on Delivery.</span>
            </div>
            {loose.length > 0 && (
              <div className="bh-cart-warn" role="alert">
                <b>These gifts need a hamper box</b>
                <span>{loose.map((l) => l.title).join(', ')}. Remove them, or put them in a box on Build Your Hamper.</span>
                <Link to="/build-your-hamper">Build Your Hamper →</Link>
              </div>
            )}
            <button className="btn btn-primary btn-block" style={{ marginTop: 12 }} onClick={checkout} disabled={loose.length > 0}>
              <Lock size={15} /> Proceed to Checkout <ArrowRight size={15} />
            </button>
            <a className="btn btn-outline btn-block wa-order-btn" href={whatsappCartLink(cart, { delivery, payable })} target="_blank" rel="noreferrer">
              <MessageCircle size={15} /> Ask on WhatsApp first
            </a>
            <Link className="btn btn-ghost btn-block btn-sm" to="/shop">Continue Shopping</Link>
          </aside>
        </div>
      )}
    </div>
  );
}
