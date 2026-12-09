import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, CreditCard, Wallet, Banknote, Smartphone, Lock, ArrowLeft, MapPin, Plus } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Breadcrumbs, EmptyState } from '../components/Common';
import { Seo } from '../lib/seo';

const methods = [
  { id: 'card', label: 'Credit / Debit Card', icon: <CreditCard size={18} /> },
  { id: 'upi', label: 'UPI', icon: <Smartphone size={18} /> },
  { id: 'wallet', label: 'Wallet', icon: <Wallet size={18} /> },
  { id: 'cod', label: 'Cash on Delivery', icon: <Banknote size={18} /> },
];

const blankAddress = { fullname: '', mobile: '', flatno: '', area: '', landmark: '', city_district: '', state: '', pincode: '' };

export default function Checkout() {
  const { cart, user, addAddress, placeDemoOrder, isShopify, toast, goToCheckout } = useStore();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [addressId, setAddressId] = useState(null);
  const [showForm, setShowForm] = useState(!user?.addresses?.length);
  const [form, setForm] = useState(blankAddress);
  const [payment, setPayment] = useState('card');
  const [placing, setPlacing] = useState(false);

  const addresses = user?.addresses || [];

  useEffect(() => {
    if (isShopify && cart.checkoutUrl) goToCheckout({ replace: true });
    // Run once per checkout URL, not every time goToCheckout is recreated.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isShopify, cart.checkoutUrl]);

  const selectedAddress = addresses.find((a) => a.id === addressId) || addresses[0];
  const canContinue = showForm
    ? Object.entries(form).filter(([key]) => key !== 'landmark').every(([, value]) => String(value).trim())
    : Boolean(selectedAddress);

  const saveAddress = async () => {
    try {
      const id = await addAddress(form);
      if (id) setAddressId(id);
      setShowForm(false);
      setForm(blankAddress);
      setStep(2);
    } catch (error) {
      toast(error.message, 'error');
    }
  };

  const placeOrder = async () => {
    if (!selectedAddress) {
      toast('Please select a delivery address', 'error');
      return;
    }
    setPlacing(true);
    try {
      const order = placeDemoOrder(selectedAddress, methods.find((m) => m.id === payment)?.label);
      navigate(`/order-success/${order.id}`, { replace: true });
    } finally {
      setPlacing(false);
    }
  };

  if (!cart.lines.length) {
    return (
      <div className="container">
        <EmptyState title="Your bag is empty" description="Add something to your bag before checking out." />
      </div>
    );
  }

  return (
    <div className="container">
      <Seo title="Checkout" noindex />
      <Breadcrumbs items={[{ label: 'Checkout' }]} />
      <div className="steps">
        <div className={`step ${step === 1 ? 'active' : 'done'}`}><span>1</span> Address</div>
        <div className="step-line" />
        <div className={`step ${step === 2 ? 'active' : ''}`}><span>2</span> Payment</div>
        <div className="step-line" />
        <div className="step"><span>3</span> Done</div>
      </div>

      {!isShopify && (
        <div className="badge" style={{ marginBottom: 18, display: 'inline-flex' }}>
          Demo checkout — no real payment is taken. Connect Shopify for live orders.
        </div>
      )}

      <div className="checkout-layout">
        <div>
          {step === 1 ? (
            <div className="card card-body">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <h2 style={{ fontSize: 18 }}>Delivery Address</h2>
                <button className="btn btn-outline btn-sm" onClick={() => setShowForm((v) => !v)}><Plus size={14} /> Add New</button>
              </div>

              {!showForm && addresses.length === 0 && (
                <p className="text-muted">No saved addresses yet. Add a new address to continue.</p>
              )}

              {!showForm && addresses.map((address) => (
                <label className={`address-option ${addressId === address.id ? 'active' : ''}`} key={address.id}>
                  <input type="radio" name="address" checked={addressId === address.id} onChange={() => setAddressId(address.id)} />
                  <b>{address.fullname || `${address.firstName || ''} ${address.lastName || ''}`.trim()}</b>
                  {' '}<span className="text-muted">· {address.mobile || address.phone}</span>
                  <div className="small text-muted" style={{ marginTop: 6, paddingLeft: 24 }}>
                    {[address.flatno || address.address1, address.area || address.address2, address.city_district || address.city, address.state || address.province, address.pincode || address.zip].filter(Boolean).join(', ')}
                  </div>
                </label>
              ))}

              {showForm && (
                <div className="form-grid">
                  {[
                    ['fullname', 'Full Name'], ['mobile', 'Mobile Number'], ['flatno', 'Flat / House No.'],
                    ['area', 'Area / Locality'], ['landmark', 'Landmark (optional)'], ['city_district', 'City / District'],
                    ['state', 'State'], ['pincode', 'PIN Code'],
                  ].map(([key, label]) => (
                    <div className="field" key={key}>
                      <label>{label}</label>
                      <input className="input" value={form[key]} onChange={(e) => setForm((prev) => ({ ...prev, [key]: e.target.value }))} />
                    </div>
                  ))}
                  <div className="field" style={{ gridColumn: '1 / -1' }}>
                    <button className="btn btn-primary" onClick={saveAddress} disabled={!canContinue}>Save Address &amp; Continue</button>
                  </div>
                </div>
              )}

              {!showForm && (
                <button className="btn btn-primary btn-block" style={{ marginTop: 16 }} disabled={!canContinue} onClick={() => setStep(2)}>
                  Continue to Payment
                </button>
              )}
              <Link className="btn btn-ghost btn-block btn-sm" to="/cart"><ArrowLeft size={13} /> Back to Bag</Link>
            </div>
          ) : (
            <div className="card card-body">
              <h2 style={{ fontSize: 18, marginBottom: 6 }}>Payment Method</h2>
              <p className="small text-muted" style={{ marginBottom: 18 }}>Choose how you'd like to pay for your order.</p>
              {methods.map((method) => (
                <label className={`address-option ${payment === method.id ? 'active' : ''}`} key={method.id}>
                  <input type="radio" name="payment" checked={payment === method.id} onChange={() => setPayment(method.id)} />
                  {method.icon} <b style={{ marginLeft: 8 }}>{method.label}</b>
                </label>
              ))}
              <div style={{ background: 'var(--amber-soft)', padding: 14, borderRadius: 10, margin: '10px 0 18px', fontSize: 12 }}>
                <Lock size={14} /> In demo mode no payment is collected. With Shopify connected, checkout is hosted by Shopify and supports cards, UPI, wallets and more.
              </div>
              <button className="btn btn-primary btn-block" onClick={placeOrder} disabled={placing}>
                {placing ? 'Placing order…' : `Place Order · ₹${Math.round(cart.total).toLocaleString('en-IN')}`}
              </button>
              <button className="btn btn-ghost btn-block btn-sm" onClick={() => setStep(1)}><ArrowLeft size={13} /> Back to Address</button>
            </div>
          )}
        </div>

        <aside className="card summary-card card-body">
          <h3 style={{ fontSize: 16, marginBottom: 14 }}>Order Summary</h3>
          {cart.lines.map((line) => (
            <div key={line.id} style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 12 }}>
              <img src={line.image} alt="" style={{ width: 42, height: 52, objectFit: 'cover', borderRadius: 5 }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="small bold" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{line.title}</div>
                <div className="small text-muted">Qty: {line.quantity}{line.variantTitle ? ` · ${line.variantTitle}` : ''}</div>
              </div>
              <b className="small">₹{Math.round(line.price * line.quantity).toLocaleString('en-IN')}</b>
            </div>
          ))}
          <div className="divider" />
          <div className="summary-row"><span>Subtotal</span><b>₹{Math.round(cart.subtotal).toLocaleString('en-IN')}</b></div>
          {cart.discount > 0 && <div className="summary-row text-amber"><span>Discount</span><b>− ₹{Math.round(cart.discount)}</b></div>}
          <div className="summary-row"><span>Delivery</span><b>{cart.shipping ? `₹${Math.round(cart.shipping)}` : 'FREE'}</b></div>
          <div className="summary-row total"><span>Total</span><span>₹{Math.round(cart.total).toLocaleString('en-IN')}</span></div>
          {selectedAddress && (
            <div className="small text-muted" style={{ marginTop: 14 }}><MapPin size={12} /> Delivering to {selectedAddress.city_district || selectedAddress.city}</div>
          )}
          <div className="small text-muted" style={{ marginTop: 8 }}><Check size={12} /> 100% secure checkout</div>
        </aside>
      </div>
    </div>
  );
}
