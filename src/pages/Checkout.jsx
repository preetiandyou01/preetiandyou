import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, CreditCard, Wallet, Banknote, Smartphone, Lock, ArrowLeft, Plus, Pencil, Trash2, Truck, ShieldCheck, Tag, X, MessageCircle, Home, Briefcase } from 'lucide-react';
import { useStore, isHamperItem } from '../context/StoreContext';
import { isBox } from '../data/hamperBoxes';
import { Breadcrumbs, EmptyState } from '../components/Common';
import { Seo } from '../lib/seo';
import { read, write } from '../lib/storage';
import {
  INDIAN_STATES, blankAddress, validateAddress, toForm, tidyAddress, addressLine, toCartAddress, deliveryWindow, cleanMobile,
} from '../lib/checkoutAddress';

const demoMethods = [
  { id: 'card', label: 'Credit / Debit Card', icon: <CreditCard size={18} /> },
  { id: 'upi', label: 'UPI', icon: <Smartphone size={18} /> },
  { id: 'wallet', label: 'Wallet', icon: <Wallet size={18} /> },
  { id: 'cod', label: 'Cash on Delivery', icon: <Banknote size={18} /> },
];

// Shoppers who are not signed in keep their addresses on this device.
const GUEST_KEY = 'preetiandyou.checkoutAddresses';
const LAST_KEY = 'preetiandyou.checkoutAddressId';

const hamperOf = (line) => line.attributes?.find((a) => a.key === 'Hamper')?.value || '';
const money = (n) => `₹${Math.round(n || 0).toLocaleString('en-IN')}`;

const FIELDS = [
  { key: 'fullname', label: 'Name *', auto: 'name', section: 'contact' },
  { key: 'mobile', label: 'Mobile No *', auto: 'tel-national', inputMode: 'numeric', maxLength: 14, prefix: '+91', section: 'contact' },
  { key: 'email', label: 'Email *', auto: 'email', type: 'email', section: 'contact', guestOnly: true },
  { key: 'pincode', label: 'Pin Code *', auto: 'postal-code', inputMode: 'numeric', maxLength: 6, section: 'address' },
  { key: 'flatno', label: 'House / Flat No, Building *', auto: 'address-line1', section: 'address' },
  { key: 'area', label: 'Area, Street, Locality *', auto: 'address-line2', section: 'address' },
  { key: 'landmark', label: 'Landmark (optional)', section: 'address' },
  { key: 'city_district', label: 'City / District *', auto: 'address-level2', section: 'address', half: true },
];

function AddressForm({ initial, guest, canDefault, onCancel, onSave, saving }) {
  const [form, setForm] = useState(initial);
  const [touched, setTouched] = useState({});
  const [tried, setTried] = useState(false);
  const errors = validateAddress(form, { needEmail: guest });
  const show = (key) => (tried || touched[key]) && errors[key];
  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const submit = (event) => {
    event.preventDefault();
    setTried(true);
    if (Object.keys(errors).length) {
      document.querySelector('.ck-form .is-bad input, .ck-form .is-bad select')?.focus();
      return;
    }
    onSave(tidyAddress(form));
  };

  const input = (f) => (
    <div className={`ck-field ${f.half ? 'half' : ''} ${show(f.key) ? 'is-bad' : ''}`} key={f.key}>
      <label htmlFor={`ck-${f.key}`}>{f.label}</label>
      <div className={f.prefix ? 'ck-prefixed' : ''}>
        {f.prefix && <span>{f.prefix}</span>}
        <input
          id={`ck-${f.key}`}
          className="input"
          type={f.type || 'text'}
          inputMode={f.inputMode}
          maxLength={f.maxLength}
          autoComplete={f.auto}
          value={form[f.key]}
          onChange={(e) => set(f.key, f.key === 'pincode' ? e.target.value.replace(/\D/g, '') : e.target.value)}
          onBlur={() => {
            setTouched((t) => ({ ...t, [f.key]: true }));
            if (f.key === 'mobile') set('mobile', cleanMobile(form.mobile) || form.mobile);
          }}
          aria-invalid={Boolean(show(f.key))}
        />
      </div>
      {show(f.key) && <small className="ck-err">{errors[f.key]}</small>}
    </div>
  );

  return (
    <form className="ck-form card card-body" onSubmit={submit} noValidate>
      <div className="ck-form-head">
        <h2>{initial.id ? 'Edit address' : 'Add new address'}</h2>
        <button type="button" className="ck-icon-btn" onClick={onCancel} aria-label="Close"><X size={18} /></button>
      </div>
      <p className="ck-form-label">Contact details</p>
      {FIELDS.filter((f) => f.section === 'contact' && (guest || !f.guestOnly)).map(input)}
      <p className="ck-form-label">Address</p>
      <div className="ck-row">
        {FIELDS.filter((f) => f.section === 'address').map(input)}
        <div className={`ck-field half ${show('state') ? 'is-bad' : ''}`}>
          <label htmlFor="ck-state">State *</label>
          <select id="ck-state" className="input" autoComplete="address-level1" value={form.state} onChange={(e) => set('state', e.target.value)} onBlur={() => setTouched((t) => ({ ...t, state: true }))}>
            <option value="">Choose state</option>
            {INDIAN_STATES.map(([name]) => <option key={name} value={name}>{name}</option>)}
          </select>
          {show('state') && <small className="ck-err">{errors.state}</small>}
        </div>
      </div>
      <p className="ck-form-label">Save address as</p>
      <div className="ck-types">
        {[['Home', <Home size={14} key="h" />], ['Work', <Briefcase size={14} key="w" />]].map(([type, icon]) => (
          <button type="button" key={type} className={form.type === type ? 'on' : ''} onClick={() => set('type', type)}>{icon} {type}</button>
        ))}
      </div>
      {canDefault && (
        <label className="ck-check">
          <input type="checkbox" checked={Boolean(form.makeDefault)} onChange={(e) => set('makeDefault', e.target.checked)} /> Make this my default address
        </label>
      )}
      {tried && Object.keys(errors).length > 0 && <p className="ck-err" role="alert">Please fix the {Object.keys(errors).length === 1 ? 'field' : `${Object.keys(errors).length} fields`} marked in red.</p>}
      <div className="ck-form-btns">
        <button type="button" className="btn btn-outline" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save address'}</button>
      </div>
    </form>
  );
}

function PriceDetails({ cart, couponCode, applyCoupon, removeCoupon }) {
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
        {couponCode ? (
          <div className="ck-coupon-on">
            <span><Check size={14} /> <b>{couponCode}</b> applied</span>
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
      <div className="summary-row"><span>Delivery fee</span><b className="ck-green">FREE</b></div>
      <div className="summary-row total"><span>Total amount</span><span>{money(cart.total)}</span></div>
      {discount > 0 && <p className="ck-saving">You save {money(discount)} on this order 🎉</p>}
    </div>
  );
}

export default function Checkout() {
  const {
    cart, user, addAddress, editAddress, removeAddress, makeDefaultAddress, placeDemoOrder, isShopify, toast,
    goToCheckout, getProduct, couponCode, applyCoupon, removeCoupon,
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

  useEffect(() => write(GUEST_KEY, guestBook), [guestBook]);
  useEffect(() => { if (selectedId) write(LAST_KEY, selectedId); }, [selectedId]);
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'smooth' }); }, [step]);

  const selected = addresses.find((a) => a.id === selectedId) || addresses.find((a) => a.isDefault) || addresses[0] || null;
  const selectedProblems = selected ? validateAddress(toForm(selected), { needEmail: guest }) : {};
  const selectedOk = selected && !Object.keys(selectedProblems).length;
  const showForm = Boolean(editing) || (!addresses.length && step === 'address');
  const eta = deliveryWindow();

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
    if (!selectedOk) return setStep('address');
    if (!confirmed) return toast('Please tick the box to confirm your address and mobile number', 'error');
    setPlacing(true);
    try {
      if (isShopify) {
        const form = toForm(selected);
        const ok = await goToCheckout({
          address: toCartAddress(selected),
          email: guest ? form.email : '',
          phone: `+91${form.mobile}`,
        });
        if (!ok) toast('Checkout is not ready yet. Please try again in a moment.', 'error');
        return;
      }
      const order = placeDemoOrder({ ...selected, ...toForm(selected) }, demoMethods.find((m) => m.id === payment)?.label);
      navigate(`/order-success/${order.id}`, { replace: true });
    } finally {
      setPlacing(false);
    }
  };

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
    ? <button className="btn btn-primary btn-block ck-go" onClick={toReview} disabled={showForm || !selected || loose.length > 0}>Continue</button>
    : (
      <button className="btn btn-primary btn-block ck-go" onClick={placeOrder} disabled={placing || loose.length > 0}>
        <Lock size={15} /> {placing ? 'Please wait…' : `Place Order · ${money(cart.total)}`}
      </button>
    );

  return (
    <div className="container ck-page">
      <Seo title="Checkout" noindex />
      <Breadcrumbs items={[{ label: 'Shopping Bag', to: '/cart' }, { label: 'Checkout' }]} />

      <ol className="ck-steps" aria-label="Checkout steps">
        <li className="done"><Link to="/cart">Bag</Link></li>
        <li className={step === 'address' ? 'on' : 'done'}>
          {step === 'review' ? <button type="button" onClick={() => setStep('address')}>Address</button> : 'Address'}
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
          {step === 'address' && (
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

          {step === 'review' && selectedForm && (
            <>
              <section className="card card-body ck-box">
                <div className="ck-box-head">
                  <h2>Deliver to</h2>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setStep('address')}>Change</button>
                </div>
                <p><b>{selectedForm.fullname}</b>{selectedForm.type && <em className="ck-tag">{selectedForm.type}</em>}</p>
                <p className="ck-addr-line">{addressLine(selected)}</p>
                <p className="ck-addr-line">Mobile: <b>+91 {selectedForm.mobile}</b>{guest && selectedForm.email ? ` · ${selectedForm.email}` : ''}</p>
              </section>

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
                      <span className="ck-eta"><Truck size={13} /> Delivery by {eta.to}</span>
                    </div>
                    <b>{money(line.price * line.quantity)}</b>
                  </div>
                ))}
              </section>

              <section className="card card-body ck-box">
                <h2>Payment</h2>
                {isShopify ? (
                  <div className="ck-pay">
                    <MessageCircle size={20} />
                    <div>
                      <b>Order now, pay on WhatsApp</b>
                      <span>We confirm your order and design on WhatsApp, then you pay by UPI or Cash on Delivery. Nothing is charged now.</span>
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
                  I have checked my address, PIN code and mobile number (+91 {selectedForm.mobile}).
                </label>
                {isShopify && <p className="small text-muted">Next, Shopify’s secure page opens with this address already filled in. Tap <b>Complete order</b> there to place it.</p>}
              </section>
            </>
          )}
        </div>

        <aside className="ck-side card card-body">
          {step === 'address' && selectedOk && !showForm && (
            <div className="ck-side-eta"><Truck size={15} /><span>Delivery by <b>{eta.from} – {eta.to}</b> to {selectedForm.pincode}</span></div>
          )}
          <PriceDetails cart={cart} couponCode={couponCode} applyCoupon={applyCoupon} removeCoupon={removeCoupon} />
          {sideButton}
          {step === 'review'
            ? <button type="button" className="btn btn-ghost btn-block btn-sm" onClick={() => setStep('address')}><ArrowLeft size={13} /> Back to address</button>
            : <Link className="btn btn-ghost btn-block btn-sm" to="/cart"><ArrowLeft size={13} /> Back to bag</Link>}
          <p className="ck-safe"><ShieldCheck size={14} /> Safe and secure · Free delivery · Easy returns</p>
        </aside>
      </div>

      <div className="ck-bar">
        <div><b>{money(cart.total)}</b><span>{cart.totalQuantity} {cart.totalQuantity === 1 ? 'item' : 'items'}</span></div>
        {sideButton}
      </div>
    </div>
  );
}
