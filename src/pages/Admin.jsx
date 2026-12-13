import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft, Image as ImageIcon, LayoutDashboard, Lock, LogOut, Megaphone, Package, Palette, Settings, ShoppingBag, Users, Wallet,
} from 'lucide-react';
import SocialStudio from '../components/admin/SocialStudio';
import SiteImagesPanel from '../components/admin/SiteImagesPanel';
import DashboardPanel from '../components/admin/DashboardPanel';
import OrdersPanel from '../components/admin/OrdersPanel';
import CustomersPanel from '../components/admin/CustomersPanel';
import ProductsPanel from '../components/admin/ProductsPanel';
import ExpensesPanel from '../components/admin/ExpensesPanel';
import SetupPanel from '../components/admin/SetupPanel';
import ArtistsPanel from '../components/admin/ArtistsPanel';
import { adminApi } from '../lib/adminApi';
import '../styles/admin.css';
import '../styles/market.css';

const LOCAL_SESSION_KEY = 'preetiandyou.adminSession';
const ADMIN_TAB_KEY = 'preetiandyou.adminTab';

const TABS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, live: true },
  { id: 'orders', label: 'Orders', icon: ShoppingBag, live: true },
  { id: 'customers', label: 'Customers', icon: Users, live: true },
  { id: 'products', label: 'Products & Stock', icon: Package, live: true },
  { id: 'artists', label: 'Artists', icon: Palette, live: true },
  { id: 'expenses', label: 'Kharcha & Profit', icon: Wallet, live: true },
  { id: 'social', label: 'Marketing & Social', icon: Megaphone },
  { id: 'images', label: 'Site images', icon: ImageIcon },
  { id: 'setup', label: 'Setup', icon: Settings },
];

export default function Admin() {
  // mode: 'checking' | 'signed-out' | 'live' (server session) | 'local' (server not set up: only browser tools)
  const [mode, setMode] = useState('checking');
  const [login, setLogin] = useState({ email: '', password: '' });
  const [loginError, setLoginError] = useState('');
  const [checking, setChecking] = useState(false);
  const [tab, setTabState] = useState(() => sessionStorage.getItem(ADMIN_TAB_KEY) || 'dashboard');
  const [intent, setIntent] = useState(null);

  useEffect(() => {
    let alive = true;
    adminApi('session')
      .then((s) => {
        if (!alive) return;
        if (s.signedIn) setMode('live');
        else setMode(sessionStorage.getItem(LOCAL_SESSION_KEY) === 'local' ? 'local' : 'signed-out');
      })
      .catch(() => alive && setMode(sessionStorage.getItem(LOCAL_SESSION_KEY) === 'local' ? 'local' : 'signed-out'));
    return () => {
      alive = false;
    };
  }, []);

  const go = (next, nextIntent = null) => {
    sessionStorage.setItem(ADMIN_TAB_KEY, next);
    setTabState(next);
    setIntent(nextIntent ? { ...nextIntent, at: Date.now() } : null);
    window.scrollTo({ top: 0 });
  };

  const signIn = async (event) => {
    event.preventDefault();
    setChecking(true);
    setLoginError('');
    try {
      const result = await adminApi('login', login);
      if (result.serverSession) {
        sessionStorage.removeItem(LOCAL_SESSION_KEY);
        setMode('live');
      } else {
        // Password is right but the server can't keep a session yet (no keys in Vercel): browser-only tools.
        sessionStorage.setItem(LOCAL_SESSION_KEY, 'local');
        setMode('local');
      }
      setLogin({ email: '', password: '' });
    } catch (error) {
      setLoginError(error.message);
    } finally {
      setChecking(false);
    }
  };

  const signOut = async () => {
    sessionStorage.removeItem(LOCAL_SESSION_KEY);
    try {
      await adminApi('logout');
    } catch {
      // ignore — cookie expires on its own
    }
    setMode('signed-out');
    setLoginError('');
  };

  if (mode === 'checking') {
    return <div className="admin-login-shell"><span className="spinner" /></div>;
  }

  if (mode === 'signed-out') {
    return (
      <div className="admin-login-shell">
        <form className="admin-login-card" onSubmit={signIn}>
          <div className="admin-login-brand"><Lock size={16} /> Preetiandyou</div>
          <h1>Admin sign in</h1>
          <p>Manage orders, customers, stock, kharcha and Instagram marketing — from any phone or computer.</p>
          <label className="admin-field">
            <span>Email</span>
            <input className="input" type="email" autoComplete="username" value={login.email} onChange={(event) => setLogin((prev) => ({ ...prev, email: event.target.value }))} required />
          </label>
          <label className="admin-field">
            <span>Password</span>
            <input className="input" type="password" autoComplete="current-password" value={login.password} onChange={(event) => setLogin((prev) => ({ ...prev, password: event.target.value }))} required />
          </label>
          {loginError && <div className="admin-login-error">{loginError}</div>}
          <button className="btn btn-primary btn-block" type="submit" disabled={checking}>{checking ? 'Checking…' : 'Sign in'}</button>
          <Link to="/" className="admin-login-back"><ArrowLeft size={14} /> Back to store</Link>
        </form>
      </div>
    );
  }

  const current = TABS.find((t) => t.id === tab) || TABS[0];
  const needsServer = mode === 'local' && current.live;

  return (
    <div className="admin-shell">
      <header className="admin-topbar">
        <div className="admin-topbar-inner">
          <div className="admin-title">
            <Link to="/" className="admin-back" aria-label="Back to store"><ArrowLeft size={16} /></Link>
            <div>
              <b>Preeti &amp; You Admin</b>
              <span>{mode === 'live' ? 'Live business manager' : 'Shopify not connected yet — see Setup'}</span>
            </div>
          </div>
          <div className="admin-toolbar">
            <button className="btn btn-outline btn-sm" onClick={signOut}><LogOut size={14} /> Sign out</button>
            <Link to="/" className="btn btn-primary btn-sm">View store</Link>
          </div>
        </div>
        <nav className="admin-tabs" aria-label="Admin sections">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" className={current.id === id ? 'on' : ''} aria-current={current.id === id ? 'page' : undefined} onClick={() => go(id)}>
              <Icon size={15} /> {label}
            </button>
          ))}
        </nav>
      </header>

      <main className={`admin-main ${current.id === 'images' ? '' : 'admin-main-wide'}`}>
        {needsServer ? (
          <SetupPanel local />
        ) : current.id === 'dashboard' ? (
          <DashboardPanel go={go} />
        ) : current.id === 'orders' ? (
          <OrdersPanel key={intent?.at || 'orders'} intent={intent} />
        ) : current.id === 'customers' ? (
          <CustomersPanel />
        ) : current.id === 'products' ? (
          <ProductsPanel key={intent?.at || 'products'} intent={intent} />
        ) : current.id === 'artists' ? (
          <ArtistsPanel />
        ) : current.id === 'expenses' ? (
          <ExpensesPanel />
        ) : current.id === 'social' ? (
          <SocialStudio />
        ) : current.id === 'images' ? (
          <SiteImagesPanel />
        ) : (
          <SetupPanel local={mode === 'local'} />
        )}
      </main>
    </div>
  );
}
