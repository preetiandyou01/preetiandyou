import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useOutletContext } from 'react-router-dom';
import { LayoutDashboard, Package, Heart, MapPin, Settings, RotateCcw, LogOut, Truck, Plus, Trash2, Star, Palette } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { artistApi, connectArtist } from '../lib/artistApi';
import { formatDate } from '../lib/format';
import { Seo } from '../lib/seo';

const linkIcons = {
  dashboard: LayoutDashboard, orders: Package, returns: RotateCcw, wishlist: Heart,
  addresses: MapPin, profile: Settings, track: Truck,
};
const links = [
  ['/account', 'Dashboard', 'dashboard'],
  ['/account/orders', 'My Orders', 'orders'],
  ['/account/returns', 'Returns & Exchanges', 'returns'],
  ['/wishlist', 'My Wishlist', 'wishlist'],
  ['/account/addresses', 'My Addresses', 'addresses'],
  ['/account/profile', 'Profile Settings', 'profile'],
  ['/track-order', 'Track Order', 'track'],
];

const ARTIST_STATUS = { pending: 'Approval pending', approved: 'Active', rejected: 'Not approved', suspended: 'Suspended' };

/**
 * The signed-in customer's artist profile and coins.
 * artist: undefined while loading, null if not an artist. coins: undefined while loading, null on error.
 */
function useCustomerExtras(user) {
  const [state, setState] = useState({ key: null, artist: undefined, coins: undefined });
  const key = user?.id || user?.email || null;
  useEffect(() => {
    if (!key) return undefined;
    let alive = true;
    connectArtist()
      .then(() => Promise.all([
        artistApi('me').then((me) => me.artist || null).catch(() => null),
        artistApi('coins').catch(() => null),
      ]))
      .then(([artist, coins]) => alive && setState({ key, artist, coins }))
      .catch(() => alive && setState({ key, artist: null, coins: null }));
    return () => {
      alive = false;
    };
  }, [key]);
  return state.key === key ? state : { artist: undefined, coins: undefined };
}

const COIN_LABEL = { order: 'Order par', monthly: 'Monthly bonus', used: 'Order mein use kiye', expired: 'Expire ho gaye' };

function CoinsCard({ coins }) {
  const [open, setOpen] = useState(false);
  if (coins === undefined) return null;
  const rules = coins?.rules || { perOrder: 25, monthly: 20, months: 3, expiryMonths: 6, maxRedeemPercent: 20 };
  return (
    <div className="card card-body" style={{ marginBottom: 24 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <span>
          <b style={{ fontSize: 22 }}>🪙 {coins ? coins.balance : '—'} coins</b>
          <div className="small text-muted">
            {coins ? <>= ₹{coins.balance} off agle order par</> : 'Coins abhi load nahi ho paaye.'}
            {coins?.expiringSoon ? <> · {coins.expiringSoon} coins 30 din mein expire honge</> : null}
          </div>
          {coins?.nextMonthly && <div className="small text-muted">Agle {rules.monthly} coins: {formatDate(coins.nextMonthly)}</div>}
        </span>
        <a className="btn btn-primary btn-sm" href={`https://wa.me/917303757736?text=${encodeURIComponent('Hi! Mujhe order karna hai aur apne coins use karne hain.')}`} target="_blank" rel="noreferrer">Coins use karo (WhatsApp)</a>
      </div>
      <ul className="small text-muted" style={{ margin: '12px 0 0', paddingLeft: 18 }}>
        <li>Har order par <b>{rules.perOrder} coins</b>.</li>
        <li>Order ke baad agle <b>{rules.months} mahine har mahine {rules.monthly} coins</b>. Naya order kiya to {rules.months} mahine phir se shuru.</li>
        <li>1 coin = ₹1. Ek order par bill ka max {rules.maxRedeemPercent}% coins se. Coins {rules.expiryMonths} mahine mein expire.</li>
        <li>Coins aapke WhatsApp number wale orders se judte hain, Profile mein wahi mobile number rakho.</li>
      </ul>
      {coins?.history?.length > 0 && (
        <>
          <button type="button" className="link small" style={{ marginTop: 10, background: 'none', border: 0, padding: 0 }} onClick={() => setOpen((o) => !o)}>
            {open ? 'Hisaab chhupao' : 'Coins ka hisaab dekho'}
          </button>
          {open && coins.history.map((h, i) => (
            <div className="summary-row" key={`${h.at}-${i}`}>
              <span>{COIN_LABEL[h.type] || h.type}{h.order ? ` · ${h.order}` : ''} · {formatDate(h.at)}</span>
              <b style={{ color: h.amount > 0 ? 'var(--success, #1a7f37)' : 'inherit' }}>{h.amount > 0 ? '+' : ''}{h.amount}</b>
            </div>
          ))}
        </>
      )}
    </div>
  );
}

export function AccountLayout() {
  const { user, logout } = useStore();
  const name = user?.displayName || [user?.firstName, user?.lastName].filter(Boolean).join(' ') || user?.email || 'Customer';
  const { artist, coins } = useCustomerExtras(user);

  return (
    <div className="container">
      <Seo title="My Account" noindex />
      <div className="account-layout">
        <aside className="account-side">
          <div className="account-user">
            <span className="avatar">{name.charAt(0)}</span>
            <span><b>{name}</b><span>{user?.email}</span></span>
          </div>
          {links.map(([to, label, icon]) => {
            const Icon = linkIcons[icon];
            return (
              <NavLink end={to === '/account'} className={({ isActive }) => `account-link ${isActive ? 'active' : ''}`} to={to} key={to}>
                <Icon size={15} /> {label}
              </NavLink>
            );
          })}
          <Link className="account-link" to="/artist">
            <Palette size={15} />
            {artist ? <>{artist.sellerType === 'vendor' ? 'My Vendor Account' : 'My Artist Account'} <span className="small text-muted">· {ARTIST_STATUS[artist.status] || artist.status}</span></> : 'Become a Vendor'}
          </Link>
          <button className="account-link" style={{ width: '100%', border: 0, background: 'transparent' }} onClick={logout}><LogOut size={15} /> Sign Out</button>
        </aside>
        <div><Outlet context={{ artist, coins }} /></div>
      </div>
    </div>
  );
}

export function Dashboard() {
  const { user, orders, wishlist } = useStore();
  const { artist, coins } = useOutletContext() || {};
  const name = user?.firstName || user?.displayName || 'there';
  return (
    <>
      <div className="page-head"><h1>Hello, {name} 👋</h1><p>Here's what's happening with your preetiandyou account.</p></div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14, marginBottom: 24 }}>
        <div className="card card-body"><b style={{ fontSize: 22 }}>{orders.length}</b><div className="small text-muted">Orders placed</div></div>
        <div className="card card-body"><b style={{ fontSize: 22 }}>{wishlist.length}</b><div className="small text-muted">Saved items</div></div>
        <div className="card card-body"><b style={{ fontSize: 22 }}>{user?.addresses?.length || 0}</b><div className="small text-muted">Saved addresses</div></div>
      </div>
      <CoinsCard coins={coins} />
      {artist !== undefined && (
        <div className="card card-body" style={{ marginBottom: 24, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          {artist ? (
            <>
              <span>
                <b>🎨 {artist.storeName}</b>
                <div className="small text-muted">Artist account · {ARTIST_STATUS[artist.status] || artist.status}</div>
              </span>
              <Link className="btn btn-primary btn-sm" to="/artist">{artist.status === 'approved' ? 'Open artist dashboard' : 'View status'}</Link>
            </>
          ) : (
            <>
              <span>
                <b>🎨 Handmade gifts banate ho?</b>
                <div className="small text-muted">Artist bano aur apne products Preeti &amp; You par becho.</div>
              </span>
              <Link className="btn btn-outline btn-sm" to="/artist">Become a Vendor</Link>
            </>
          )}
        </div>
      )}
      <div className="card card-body">
        <h3 style={{ fontSize: 16, marginBottom: 12 }}>Recent Orders</h3>
        {orders.length ? orders.slice(0, 3).map((order) => (
          <div className="summary-row" key={order.id}>
            <span><b>{order.name || order.id}</b> · {formatDate(order.date)}</span>
            <span className="status-pill">{order.status}</span>
          </div>
        )) : <p className="text-muted small">No orders yet. <Link className="link" to="/shop">Start shopping</Link>.</p>}
        <Link className="btn btn-outline btn-sm" style={{ marginTop: 14 }} to="/account/orders">View All Orders</Link>
      </div>
    </>
  );
}

export function Profile() {
  const { user, updateProfile } = useStore();
  const [form, setForm] = useState({
    firstName: user?.firstName || '', lastName: user?.lastName || '',
    email: user?.email || '', phone: user?.phone || '',
  });
  const [saved, setSaved] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    await updateProfile({ firstName: form.firstName, lastName: form.lastName, phone: form.phone });
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <>
      <div className="page-head"><h1>Profile Settings</h1><p>Update your personal details.</p></div>
      <form className="card card-body" onSubmit={submit} style={{ maxWidth: 620 }}>
        <div className="form-grid">
          <div className="field"><label>First Name</label><input className="input" value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} /></div>
          <div className="field"><label>Last Name</label><input className="input" value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} /></div>
        </div>
        <div className="field"><label>Email Address</label><input className="input" value={form.email} disabled /></div>
        <div className="field"><label>Phone Number</label><input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Your phone number" /></div>
        {saved && <div className="form-success">Your profile has been updated.</div>}
        <button className="btn btn-primary">Save Changes</button>
      </form>
    </>
  );
}

export function Addresses() {
  const { user, addAddress, removeAddress, makeDefaultAddress } = useStore();
  const [show, setShow] = useState(false);
  const [form, setForm] = useState({ fullname: '', mobile: '', flatno: '', area: '', landmark: '', city_district: '', state: '', pincode: '' });
  const addresses = user?.addresses || [];

  return (
    <>
      <div className="page-head">
        <h1>My Addresses</h1>
        <button className="btn btn-primary btn-sm" onClick={() => setShow((v) => !v)}><Plus size={14} /> Add New Address</button>
      </div>
      {show && (
        <form className="card card-body" style={{ maxWidth: 720, marginBottom: 20 }} onSubmit={async (e) => {
          e.preventDefault();
          await addAddress(form);
          setForm({ fullname: '', mobile: '', flatno: '', area: '', landmark: '', city_district: '', state: '', pincode: '' });
          setShow(false);
        }}>
          <div className="form-grid">
            {[['fullname', 'Full Name'], ['mobile', 'Mobile Number'], ['flatno', 'Flat / House No.'], ['area', 'Area / Locality'], ['landmark', 'Landmark'], ['city_district', 'City / District'], ['state', 'State'], ['pincode', 'PIN Code']].map(([key, label]) => (
              <div className="field" key={key}><label>{label}</label><input className="input" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} required={key !== 'landmark'} /></div>
            ))}
          </div>
          <button className="btn btn-primary">Save Address</button>
        </form>
      )}
      {addresses.length === 0 ? <div className="empty-state"><p>No saved addresses yet.</p></div> : addresses.map((address) => (
        <div className="address-option" key={address.id} style={{ cursor: 'default' }}>
          <b>{address.fullname || [address.firstName, address.lastName].filter(Boolean).join(' ')}</b>
          {address.isDefault && <span className="badge" style={{ marginLeft: 8 }}>Default</span>}
          <div className="small text-muted" style={{ marginTop: 6 }}>
            {[address.flatno || address.address1, address.area || address.address2, address.city_district || address.city, address.state || address.province, address.pincode || address.zip].filter(Boolean).join(', ')}
          </div>
          <div style={{ display: 'flex', gap: 14, marginTop: 10 }}>
            {!address.isDefault && <button className="link small" onClick={() => makeDefaultAddress(address.id)}>Set as default</button>}
            <button className="link small" onClick={() => removeAddress(address.id)}><Trash2 size={12} /> Remove</button>
          </div>
        </div>
      ))}
    </>
  );
}

export function ReturnsPage() {
  const { orders } = useStore();
  return (
    <>
      <div className="page-head"><h1>Returns &amp; Exchanges</h1><p>Manage return and exchange requests for your orders.</p></div>
      {orders.length === 0 ? (
        <div className="empty-state"><p>No orders available for return or exchange.</p><Link className="btn btn-primary" to="/shop">Shop Now</Link></div>
      ) : (
        <div className="card card-body">
          <p className="text-muted">Need to return something? Reach out to our support team and we'll help you start a return or exchange within 14 days of delivery.</p>
          {orders.map((order) => (
            <div className="summary-row" key={order.id}>
              <span><b>{order.name || order.id}</b> · {formatDate(order.date)}</span>
              <a className="btn btn-outline btn-sm" href={`https://wa.me/917303757736?text=${encodeURIComponent(`Hi Preeti & You, I need help with a return for order ${order.name || order.id}`)}`} target="_blank" rel="noreferrer">
                <Star size={12} /> Request Return
              </a>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
