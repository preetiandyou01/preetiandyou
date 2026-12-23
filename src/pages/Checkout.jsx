import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, CreditCard, Wallet, Smartphone, Lock, ArrowLeft, Plus, Pencil, Trash2, Truck, ShieldCheck, Tag, MessageCircle } from 'lucide-react';
import { useStore, isHamperItem } from '../context/StoreContext';
import { isBox } from '../data/hamperBoxes';
import { Breadcrumbs, EmptyState } from '../components/Common';
import AddressForm from '../components/AddressForm';
import { DeliveryModeTabs, GiftLinkForm, GiftLinkSummary, GiftLinkDone } from '../components/GiftLinkCheckout';
import { giftApi, giftFormErrors } from '../lib/giftApi';
import { Seo } from '../lib/seo';
import { read, write } from '../lib/storage';
import { customLabel } from '../lib/customiser';
import { DELIVERY, freeDeliveryShortfall } from '../lib/delivery';
import { deliveryEstimate } from '../lib/pincode';
import { payApi, openRazorpay } from '../lib/razorpay';
import WelcomeNudge from '../components/WelcomeNudge';
import {
  blankAddress, validateAddress, toForm, addressLine, cleanMobile,
} from '../lib/checkoutAddress';

const demoMethods = [
  { id: 'card', label: 'Credit / Debit Card', icon: <CreditCard size={18} /> },
  { id: 'upi', label: 'UPI', icon: <Smartphone size={18} /> },
  { id: 'wallet', label: 'Wallet', icon: <Wallet size={18} /> },
];

// Shoppers who are not signed in keep their addresses on this device.
const GUEST_KEY = 'preetiandyou.checkoutAddresses';
const LAST_KEY = 'preetiandyou.checkoutAddressId';
const GIFT_KEY = 'preetiandyou.giftSender';

const hamperOf = (line) => line.attributes?.find((a) => a.key === 'Hamper')?.value || '';
const money = (n) => `₹${Math.round(n || 0).toLocaleString('en-IN')}`;

function PriceDetails({ cart, couponCode, applyCoupon, removeCoupon, delivery, payable, itemsTotal }) {
  const shortfall = freeDeliveryShortfall(itemsTotal);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  // Shopify gives the total after discounts; the demo cart gives the discount itself.
  const discount = cart.discount || Math.max(0, (cart.subtotal || 0) - (cart.total || 0));
  const apply = async (event) => {
    event.preventDefault();
    setBusy(true);
    const ok = await applyCoupon(code);
    setBusy(false);
    if (ok) setCode('');
  };
  return (
    <div className="ck-price">
      <div className="ck-coupon">
        <p className="ck-side-label"><Tag size={14} /> Coupons</p>
        <WelcomeNudge />
        {couponCode ? (
          <div className="ck-coupon-on">
            <span><Check size={14} /> <b>{couponCode}</b> {cart.discountCodes?.some((d) => d.code?.toUpperCase() === couponCode && d.applicable === false) ? 'saved' : 'applied'}</span>
            <button type="button" className="link" onClick={removeCoupon}>Remove</button>
          </div>
        ) : (
          <form className="coupon-row" onSubmit={apply}>
            <input className="input" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Enter coupon code" aria-label="Coupon code" />
            <button className="btn btn-outline btn-sm" disabled={busy || !code.trim()}>{busy ? '…' : 'Apply'}</button>
          </form>
        )}
      </div>
      <p className="ck-side-label">Price details ({cart.totalQuantity} {cart.totalQuantity === 1 ? 'item' : 'items'})</p>
      <div className="summary-row"><span>Bag total</span><b>{money(cart.subtotal)}</b></div>
      {discount > 0 && <div className="summary-row ck-green"><span>Coupon discount</span><b>− {money(discount)}</b></div>}
      <div className="summary-row"><span>Delivery fee</span>{delivery ? <b>{money(delivery)}</b> : <b className="ck-green">FREE</b>}</div>
      {shortfall > 0 && <p className="ck-ship-tip">Add {money(shortfall)} more for free delivery (free on orders of ₹{DELIVERY.freeFrom}+).</p>}
      <div className="summary-row total"><span>Total amount</span><span>{money(payable)}</span></div>
      {discount > 0 && <p className="ck-saving">You save {money(discount)} on this order 🎉</p>}
    </div>
  );
}

export default function Checkout() {
  const {
    cart, user, addAddress, editAddress, removeAddress, makeDefaultAddress, placeDemoOrder, isShopify, toast,
    getProduct, couponCode, applyCoupon, removeCoupon, clearCart, delivery, payable, itemsTotal,
  } = useStore();
  const navigate = useNavigate();
  const guest = !user;
  const [guestBook, setGuestBook] = useState(() => read(GUEST_KEY, []));
  const addresses = useMemo(() => (guest ? guestBook : user?.addresses || []), [guest, guestBook, user]);
  const [step, setStep] = useState('address');
  const [selectedId, setSelectedId] = useState(() => read(LAST_KEY, null));
  const [editing, setEditing] = useState(null); // null, or the address being added/edited
  const [saving, setSaving] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [payment, setPayment] = useState('upi');
  const [placing, setPlacing] = useState(false);
  const [payError, setPayError] = useState('');
  // 'address': we deliver to an address the shopper gives. 'gift': they get a link and the receiver adds it.
  const [mode, setMode] = useState('address');
  const [gift, setGift] = useState(() => {
    const saved = read(GIFT_KEY, {});
    return { senderName: saved.senderName || '', senderPhone: saved.senderPhone || '', senderEmail: saved.senderEmail || '', recipientName: '', message: '', surprise: false };
  });
  const [giftTried, setGiftTried] = useState(false);
  const [giftDone, setGiftDone] = useState(null);
  const giftMode = isShopify && mode === 'gift';

  useEffect(() => write(GUEST_KEY, guestBook), [guestBook]);
  useEffect(() => { if (selectedId) write(LAST_KEY, selectedId); }, [selectedId]);
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'smooth' }); }, [step]);

  const selected = addresses.find((a) => a.id === selectedId) || addresses.find((a) => a.isDefault) || addresses[0] || null;
  const selectedProblems = selected ? validateAddress(toForm(selected), { needEmail: guest }) : {};
  const selectedOk = selected && !Object.keys(selectedProblems).length;
  const showForm = Boolean(editing) || (!addresses.length && step === 'address');
  // Standard delivery dates for the chosen address's PIN code.
  const eta = deliveryEstimate(selected ? toForm(selected).pincode : '', {
    personalised: cart.lines.some((l) => l.attributes?.some((a) => a.key === 'Photos')),
  });

  // Hamper items are sold only inside a hamper box that is also in the bag.
  const boxed = new Set(cart.lines.filter((l) => isBox(getProduct(l.handle) || { handle: l.handle })).map(hamperOf).filter(Boolean));
  const loose = cart.lines.filter((l) => {
    const p = getProduct(l.handle);
    return p && isHamperItem(p) && !(hamperOf(l) && boxed.has(hamperOf(l)));
  });

  const saveAddress = async (form) => {
    setSaving(true);
    try {
      const { makeDefault, ...address } = form;
      let id = editing?.id;
      if (guest) {
        if (id) setGuestBook((book) => book.map((a) => (a.id === id ? { ...address, id } : a)));
        else {
          id = `addr-${Date.now()}`;
          setGuestBook((book) => [{ ...address, id }, ...book]);
        }
        toast(editing?.id ? 'Address updated' : 'Address saved');
      } else if (id) {
        await editAddress(id, address);
      } else {
        id = await addAddress(address);
      }
      if (!guest && makeDefault && id) await makeDefaultAddress(id);
      if (id) setSelectedId(id);
      setEditing(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      toast(error.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const deleteAddress = async (address) => {
    if (!window.confirm('Remove this address?')) return;
    try {
      if (guest) {
        setGuestBook((book) => book.filter((a) => a.id !== address.id));
        toast('Address removed', 'info');
      } else await removeAddress(address.id);
      if (selectedId === address.id) setSelectedId(null);
    } catch (error) {
      toast(error.message, 'error');
    }
  };

  const toReview = () => {
    if (giftMode) {
      setGiftTried(true);
      if (Object.keys(giftFormErrors(gift)).length) return toast('Please fill in the gift link details', 'error');
      write(GIFT_KEY, { senderName: gift.senderName, senderPhone: gift.senderPhone, senderEmail: gift.senderEmail });
      setConfirmed(false);
      setStep('review');
      return;
    }
    if (!selected) return toast('Add a delivery address to continue', 'error');
    if (!selectedOk) {
      toast('This address is missing some details. Please edit it.', 'error');
      setEditing({ ...toForm(selected), id: selected.id });
      return;
    }
    setConfirmed(false);
    setStep('review');
  };

  const placeOrder = async () => {
    if (loose.length) return toast('Some gifts can only go inside a hamper box. Fix your bag first.', 'error');
    if (giftMode) {
      if (!confirmed) return toast('Please tick the box to confirm', 'error');
      setPlacing(true);
      try {
        const made = await giftApi('create', {
          ...gift,
          lines: cart.lines.map((l) => ({ variantId: l.variantId, quantity: l.quantity, attributes: l.attributes || [] })),
        });
        setGiftDone(made);
        clearCart();
      } catch (error) {
        toast(error.message, 'error');
      } finally {
        setPlacing(false);
      }
      return;
    }
    if (!selectedOk) return setStep('address');
    if (!confirmed) return toast('Please tick the box to confirm your address and mobile number', 'error');
    setPlacing(true);
    try {
      if (isShopify) {
        // Online payment only: Razorpay first, then the paid order is made on our server.
        setPayError('');
        const form = toForm(selected);
        const email = guest ? form.email : user?.email || '';
        const made = await payApi('order', { cartId: cart.id, address: { ...selected, ...form } });
        const paid = await openRazorpay({
          keyId: made.keyId,
          orderId: made.orderId,
          amount: made.amount,
          description: `${cart.totalQuantity} gift${cart.totalQuantity === 1 ? '' : 's'} from Preeti & You`,
          prefill: { name: form.fullname, contact: `+91${form.mobile}`, ...(email ? { email } : {}) },
          onFailed: (reason) => setPayError(reason),
        });
        setPayError('');
        const done = await payApi('verify', { ...paid, cartId: cart.id, address: { ...selected, ...form }, email });
        const order = placeDemoOrder({ ...selected, ...form }, 'Paid online (Razorpay)', { id: done.orderName, name: done.orderName, total: done.paid });
        navigate(`/order-success/${encodeURIComponent(order.id)}`, { replace: true });
        return;
      }
      const order = placeDemoOrder({ ...selected, ...toForm(selected) }, demoMethods.find((m) => m.id === payment)?.label);
      navigate(`/order-success/${order.id}`, { replace: true });
    } catch (error) {
      const msg = error.message || 'Something went wrong. Please try again.';
      if (error.code !== 'cancelled') setPayError(msg);
      toast(msg, error.code === 'cancelled' ? 'info' : 'error');
    } finally {
      setPlacing(false);
    }
  };

  if (giftDone) return (<><Seo title="Gift link ready" noindex /><GiftLinkDone gift={giftDone} /></>);

  if (!cart.lines.length) {
    return (
      <div className="container">
        <Seo title="Checkout" noindex />
        <EmptyState title="Your bag is empty" description="Add something to your bag before checking out." />
      </div>
    );
  }

  const selectedForm = selected ? toForm(selected) : null;
  const sideButton = step === 'address'
    ? <button className="btn btn-primary btn-block ck-go" onClick={toReview} disabled={giftMode ? loose.length > 0 : (showForm || !selected || loose.length > 0)}>Continue</button>
    : (
      <button className="btn btn-primary btn-block ck-go" onClick={placeOrder} disabled={placing || loose.length > 0}>
        <Lock size={15} /> {placing ? 'Please wait…' : `${giftMode ? 'Create gift link' : isShopify ? 'Pay' : 'Place Order'} · ${money(payable)}`}
      </button>
    );

  return (
    <div className="container ck-page">
      <Seo title="Checkout" noindex />
      <Breadcrumbs items={[{ label: 'Shopping Bag', to: '/cart' }, { label: 'Checkout' }]} />

      <ol className="ck-steps" aria-label="Checkout steps">
        <li className="done"><Link to="/cart">Bag</Link></li>
        <li className={step === 'address' ? 'on' : 'done'}>
          {step === 'review' ? <button type="button" onClick={() => setStep('address')}>{giftMode ? 'Gift link' : 'Address'}</button> : giftMode ? 'Gift link' : 'Address'}
        </li>
        <li className={step === 'review' ? 'on' : ''}>Review &amp; Pay</li>
      </ol>

      {!isShopify && <div className="badge ck-demo">Demo checkout — no real payment is taken.</div>}

      {loose.length > 0 && (
        <div className="bh-cart-warn ck-warn" role="alert">
          <b>These gifts need a hamper box</b>
          <span>{loose.map((l) => l.title).join(', ')}. Remove them, or put them in a box on Build Your Hamper.</span>
          <Link to="/cart">Go to bag →</Link>
        </div>
      )}

      <div className="ck-layout">
        <div className="ck-main">
          {step === 'address' && isShopify && !editing && <DeliveryModeTabs mode={mode} onChange={setMode} />}
          {step === 'address' && giftMode && <GiftLinkForm value={gift} onChange={setGift} showErrors={giftTried} />}
          {step === 'address' && !giftMode && (
            <>
              {showForm ? (
                <AddressForm
                  key={editing?.id || 'new'}
                  initial={editing || { ...blankAddress, fullname: user?.displayName && !user.displayName.includes('@') ? user.displayName : '', mobile: cleanMobile(user?.phone), email: '' }}
                  guest={guest}
                  canDefault={!guest && addresses.length > 0}
                  saving={saving}
                  onCancel={() => (addresses.length ? setEditing(null) : navigate('/cart'))}
                  onSave={saveAddress}
                />
              ) : (
                <>
                  <div className="ck-head">
                    <h1>Select delivery address</h1>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditing({ ...blankAddress })}><Plus size={14} /> Add new address</button>
                  </div>
                  {addresses.map((address) => {
                    const f = toForm(address);
                    const on = selected?.id === address.id;
                    const problems = validateAddress(f, { needEmail: guest });
                    return (
                      <div className={`ck-addr ${on ? 'on' : ''}`} key={address.id}>
                        <label>
                          <input type="radio" name="address" checked={on} onChange={() => setSelectedId(address.id)} />
                          <span className="ck-addr-body">
                            <span className="ck-addr-top">
                              <b>{f.fullname || 'No name'}</b>
                              {f.type && <em>{f.type}</em>}
                              {address.isDefault && <em className="def">Default</em>}
                            </span>
                            <span className="ck-addr-line">{addressLine(address)}</span>
                            <span className="ck-addr-line">Mobile: <b>{f.mobile ? `+91 ${f.mobile}` : '—'}</b></span>
                            {guest && f.email && <span className="ck-addr-line">Email: {f.email}</span>}
                            {Object.keys(problems).length > 0 && <span className="ck-err">Missing details: {Object.values(problems)[0]}</span>}
                            {on && !Object.keys(problems).length && <span className="ck-eta"><Truck size={13} /> Delivery by {eta.from} – {eta.to}</span>}
                          </span>
                        </label>
                        {on && (
                          <div className="ck-addr-btns">
                            <button type="button" className="btn btn-outline btn-sm" onClick={() => deleteAddress(address)}><Trash2 size={13} /> Remove</button>
                            <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditing({ ...f, id: address.id })}><Pencil size={13} /> Edit</button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                  <button type="button" className="ck-add" onClick={() => setEditing({ ...blankAddress })}><Plus size={16} /> Add new address</button>
                  {guest && isShopify && (
                    <p className="small text-muted ck-note">Have an account? <Link className="link" to="/login?redirect=/checkout">Log in</Link> to use your saved addresses.</p>
                  )}
                </>
              )}
            </>
          )}

          {step === 'review' && (giftMode || selectedForm) && (
            <>
              {giftMode ? <GiftLinkSummary value={gift} onChange={() => setStep('address')} /> : (
              <section className="card card-body ck-box">
                <div className="ck-box-head">
                  <h2>Deliver to</h2>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setStep('address')}>Change</button>
                </div>
                <p><b>{selectedForm.fullname}</b>{selectedForm.type && <em className="ck-tag">{selectedForm.type}</em>}</p>
                <p className="ck-addr-line">{addressLine(selected)}</p>
                <p className="ck-addr-line">Mobile: <b>+91 {selectedForm.mobile}</b>{guest && selectedForm.email ? ` · ${selectedForm.email}` : ''}</p>
              </section>
              )}

              <section className="card card-body ck-box">
                <div className="ck-box-head">
                  <h2>Items ({cart.totalQuantity})</h2>
                  <Link className="btn btn-outline btn-sm" to="/cart">Edit bag</Link>
                </div>
                {cart.lines.map((line) => (
                  <div className="ck-item" key={line.id}>
                    <img src={line.image || getProduct(line.handle)?.images?.[0]} alt="" />
                    <div>
                      <b>{line.title}</b>
                      <span className="small text-muted">
                        {line.options?.length ? line.options.map((o) => `${o.name}: ${o.value}`).join(' · ') : line.variantTitle && line.variantTitle !== 'Default Title' ? line.variantTitle : ''}
                        {' '}Qty {line.quantity}
                      </span>
                      {hamperOf(line) && <span className="small">🎁 In {hamperOf(line)}</span>}
                      {customLabel(line.attributes) && <span className="small">{customLabel(line.attributes)}</span>}
                      <span className="ck-eta"><Truck size={13} /> {giftMode ? 'Ships once they add the address' : `Delivery by ${eta.to}`}</span>
                    </div>
                    <b>{money(line.price * line.quantity)}</b>
                  </div>
                ))}
              </section>

              <section className="card card-body ck-box">
                <h2>Payment</h2>
                {isShopify && giftMode ? (
                  <div className="ck-pay">
                    <MessageCircle size={20} />
                    <div>
                      <b>Gift link: pay on WhatsApp</b>
                      <span>We confirm the gift with you on WhatsApp and you pay by UPI or bank transfer, so they never pay anything. Nothing is charged now.</span>
                    </div>
                  </div>
                ) : isShopify ? (
                  <div className="ck-pay ck-pay-online">
                    <ShieldCheck size={20} />
                    <div>
                      <b>Pay online, safely with Razorpay</b>
                      <span>UPI, cards, net banking or wallets. You pay {money(payable)} now; your order is placed as soon as the payment goes through. No Cash on Delivery.</span>
                      <span className="ck-pay-icons" aria-hidden="true"><Smartphone size={15} /> UPI <CreditCard size={15} /> Cards <Wallet size={15} /> Wallets</span>
                    </div>
                  </div>
                ) : demoMethods.map((method) => (
                  <label className={`address-option ${payment === method.id ? 'active' : ''}`} key={method.id}>
                    <input type="radio" name="payment" checked={payment === method.id} onChange={() => setPayment(method.id)} />
                    {method.icon} <b style={{ marginLeft: 8 }}>{method.label}</b>
                  </label>
                ))}
                <label className="ck-check ck-confirm">
                  <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
                  {giftMode
                    ? <>My mobile number (+91 {String(gift.senderPhone).replace(/\D/g, '').slice(-10)}) is right, and I will share the gift link with {gift.recipientName}.</>
                    : <>I have checked my address, PIN code and mobile number (+91 {selectedForm.mobile}).</>}
                </label>
                {giftMode
                  ? <p className="small text-muted">Next, you get the gift link to share. We confirm payment with you on WhatsApp.</p>
                  : isShopify && <p className="small text-muted">Next, Razorpay’s secure payment window opens. Your order is placed once the payment is confirmed.</p>}
                {payError && !giftMode && <p className="ck-pay-error" role="alert">{payError}</p>}
              </section>
            </>
          )}
        </div>

        <aside className="ck-side card card-body">
          {step === 'address' && !giftMode && selectedOk && !showForm && (
            <div className="ck-side-eta"><Truck size={15} /><span>Delivery by <b>{eta.from} – {eta.to}</b> to {selectedForm.pincode}</span></div>
          )}
          <PriceDetails cart={cart} couponCode={couponCode} applyCoupon={applyCoupon} removeCoupon={removeCoupon} delivery={delivery} payable={payable} itemsTotal={itemsTotal} />
          {sideButton}
          {step === 'review'
            ? <button type="button" className="btn btn-ghost btn-block btn-sm" onClick={() => setStep('address')}><ArrowLeft size={13} /> {giftMode ? 'Back to gift details' : 'Back to address'}</button>
            : <Link className="btn btn-ghost btn-block btn-sm" to="/cart"><ArrowLeft size={13} /> Back to bag</Link>}
          <p className="ck-safe"><ShieldCheck size={14} /> Safe and secure · Free delivery on ₹{DELIVERY.freeFrom}+ · Easy returns</p>
        </aside>
      </div>

      <div className="ck-bar">
        <div><b>{money(payable)}</b><span>{cart.totalQuantity} {cart.totalQuantity === 1 ? 'item' : 'items'}</span></div>
        {sideButton}
      </div>
    </div>
  );
}
