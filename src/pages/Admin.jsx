import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft, BadgePercent, Briefcase, FileText, Gift, Image as ImageIcon, Type, LayoutDashboard, Lock, LogOut, Megaphone, Menu, Package, PanelLeftClose, PanelLeftOpen, Palette,
  Plus, Search, Settings, ShoppingBag, Smartphone, Star, Store, Users, Wallet, X,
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
import BlogPanel from '../components/admin/BlogPanel';
import LeadsPanel from '../components/admin/LeadsPanel';
import ReviewsPanel from '../components/admin/ReviewsPanel';
import CreatorsPanel from '../components/admin/CreatorsPanel';
import DigitalGiftsPanel from '../components/admin/DigitalGiftsPanel';
import SiteContentPanel from '../components/admin/SiteContentPanel';
import { adminApi } from '../lib/adminApi';
import '../styles/admin.css';
import '../styles/market.css';

const LOCAL_SESSION_KEY = 'preetiandyou.adminSession';
const ADMIN_TAB_KEY = 'preetiandyou.adminTab';

const SIDEBAR_KEY = 'preetiandyou.adminSidebar';

const TABS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, live: true, group: 'General' },
  { id: 'orders', label: 'Orders', icon: ShoppingBag, live: true, group: 'General', badge: 'toShip' },
  { id: 'customers', label: 'Customers', icon: Users, live: true, group: 'General' },
  { id: 'products', label: 'Products & Stock', icon: Package, live: true, group: 'General', badge: 'lowStock' },
  { id: 'leads', label: 'Leads', icon: Briefcase, live: true, group: 'General', badge: 'newLeads' },
  { id: 'reviews', label: 'Reviews', icon: Star, live: true, group: 'General', badge: 'newReviews' },
  { id: 'creators', label: 'Creators', icon: BadgePercent, live: true, group: 'Grow', badge: 'newCreators' },
  { id: 'digital', label: 'Digital gifts', icon: Smartphone, live: true, group: 'General', badge: 'digitalWaiting' },
  { id: 'artists', label: 'Artists', icon: Palette, live: true, group: 'General' },
  { id: 'expenses', label: 'Kharcha & Profit', icon: Wallet, live: true, group: 'General' },
  { id: 'blog', label: 'Blog', icon: FileText, live: true, group: 'Grow' },
  { id: 'content', label: 'Site content', icon: Type, live: true, group: 'Grow' },
  { id: 'social', label: 'Marketing & Social', icon: Megaphone, group: 'Grow' },
  { id: 'images', label: 'Site images', icon: ImageIcon, group: 'Grow' },
  { id: 'setup', label: 'Setup', icon: Settings, group: 'Account' },
];
const GROUPS = ['General', 'Grow', 'Account'];

export default function Admin() {
  // mode: 'checking' | 'signed-out' | 'live' (server session) | 'local' (server not set up: only browser tools)
  const [mode, setMode] = useState('checking');
  const [login, setLogin] = useState({ email: '', password: '' });
  const [loginError, setLoginError] = useState('');
  const [checking, setChecking] = useState(false);
  const [tab, setTabState] = useState(() => sessionStorage.getItem(ADMIN_TAB_KEY) || 'dashboard');
  const [intent, setIntent] = useState(null);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(SIDEBAR_KEY) === 'collapsed');
  const [drawer, setDrawer] = useState(false);
  const [topSearch, setTopSearch] = useState('');
  const [badges, setBadges] = useState({});
  // Keep the leads badge when the dashboard reports its own numbers.
  const onSummary = useCallback((summary) => setBadges((b) => ({ ...b, ...summary })), []);
  const setCreatorCount = useCallback((n) => setBadges((b) => ({ ...b, newCreators: n })), []);

  // New corporate enquiries show as a badge on the Leads tab.
  useEffect(() => {
    if (mode !== 'live') return undefined;
    let alive = true;
    adminApi('leads.list').then((r) => alive && setBadges((b) => ({ ...b, newLeads: r.newCount }))).catch(() => {});
    adminApi('reviews.list').then((r) => alive && setBadges((b) => ({ ...b, newReviews: r.pendingCount }))).catch(() => {});
    adminApi('creators.list').then((r) => alive && setBadges((b) => ({ ...b, newCreators: r.pendingCount }))).catch(() => {});
    adminApi('moments.list').then((r) => alive && setBadges((b) => ({ ...b, digitalWaiting: r.waiting }))).catch(() => {});
    return () => { alive = false; };
  }, [mode]);

  useEffect(() => {
    if (!drawer) return undefined;
    const onKey = (event) => event.key === 'Escape' && setDrawer(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawer]);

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
    setDrawer(false);
    window.scrollTo({ top: 0 });
  };

  const toggleSidebar = () => {
    setCollapsed((was) => {
      localStorage.setItem(SIDEBAR_KEY, was ? 'open' : 'collapsed');
      return !was;
    });
  };

  const searchOrders = (event) => {
    event.preventDefault();
    const q = topSearch.trim();
    go('orders', q ? { search: q } : null);
    setTopSearch('');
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
    <div className={`adm${collapsed ? ' adm-collapsed' : ''}${drawer ? ' adm-drawer-open' : ''}`}>
      <aside className="adm-side" aria-label="Admin menu">
        <div className="adm-brand">
          <span className="adm-brand-mark" aria-hidden="true"><Gift size={18} /></span>
          <span className="adm-brand-name">Preeti &amp; You</span>
          <button type="button" className="adm-side-toggle adm-only-desktop" onClick={toggleSidebar} aria-label={collapsed ? 'Expand menu' : 'Collapse menu'} title={collapsed ? 'Expand menu' : 'Collapse menu'}>
            {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
          </button>
          <button type="button" className="adm-side-toggle adm-only-mobile" onClick={() => setDrawer(false)} aria-label="Close menu">
            <X size={18} />
          </button>
        </div>

        <nav className="adm-nav" aria-label="Admin sections">
          {GROUPS.map((group) => (
            <div className="adm-nav-group" key={group}>
              <p className="adm-nav-label">{group}</p>
              {TABS.filter((t) => t.group === group).map(({ id, label, icon: Icon, badge }) => {
                const count = badge ? badges[badge] : 0;
                return (
                  <button key={id} type="button" className={`adm-nav-item${current.id === id ? ' on' : ''}`} aria-current={current.id === id ? 'page' : undefined} onClick={() => go(id)} title={collapsed ? label : undefined}>
                    <Icon size={18} />
                    <span className="adm-nav-text">{label}</span>
                    {count > 0 && <span className="adm-nav-badge" aria-label={`${count} need attention`}>{count > 99 ? '99+' : count}</span>}
                  </button>
                );
              })}
              {group === 'Account' && (
                <Link to="/" className="adm-nav-item" title={collapsed ? 'View store' : undefined}>
                  <Store size={18} />
                  <span className="adm-nav-text">View store</span>
                </Link>
              )}
            </div>
          ))}
        </nav>

        <button type="button" className="adm-nav-item adm-logout" onClick={signOut} title={collapsed ? 'Logout' : undefined}>
          <LogOut size={18} />
          <span className="adm-nav-text">Logout</span>
        </button>
      </aside>
      <button type="button" className="adm-scrim" aria-label="Close menu" tabIndex={drawer ? 0 : -1} onClick={() => setDrawer(false)} />

      <div className="adm-body">
        <header className="adm-top">
          <button type="button" className="adm-icon-btn adm-only-mobile" onClick={() => setDrawer(true)} aria-label="Open menu">
            <Menu size={18} />
          </button>
          <form className="adm-search" role="search" onSubmit={searchOrders}>
            <Search size={16} />
            <input value={topSearch} onChange={(e) => setTopSearch(e.target.value)} placeholder="Search orders by name, phone or #" aria-label="Search orders" />
          </form>
          <div className="adm-top-actions">
            {mode === 'local' && <button type="button" className="adm-chip-warn" onClick={() => go('setup')}>Shopify not connected</button>}
            <button type="button" className="adm-icon-btn" onClick={() => go('orders', { newOrder: true })} aria-label="New order" title="New order"><Plus size={17} /></button>
            <Link to="/" className="adm-icon-btn" aria-label="View store" title="View store"><Store size={17} /></Link>
            <span className="adm-avatar" title={mode === 'live' ? 'Signed in · Live from Shopify' : 'Signed in · Shopify not connected'}>
              PY
              <i className={mode === 'live' ? 'live' : ''} aria-hidden="true" />
            </span>
          </div>
        </header>

        <main className={`adm-main ${current.id === 'images' ? 'adm-main-narrow' : ''}`}>
          {needsServer ? (
            <SetupPanel local />
          ) : current.id === 'dashboard' ? (
            <DashboardPanel go={go} onSummary={onSummary} />
          ) : current.id === 'orders' ? (
            <OrdersPanel key={intent?.at || 'orders'} intent={intent} />
          ) : current.id === 'customers' ? (
            <CustomersPanel key={intent?.at || 'customers'} intent={intent} />
          ) : current.id === 'products' ? (
            <ProductsPanel key={intent?.at || 'products'} intent={intent} />
          ) : current.id === 'leads' ? (
            <LeadsPanel onCount={(n) => setBadges((b) => ({ ...b, newLeads: n }))} />
          ) : current.id === 'creators' ? (
            <CreatorsPanel onCount={setCreatorCount} />
          ) : current.id === 'reviews' ? (
            <ReviewsPanel onCount={(n) => setBadges((b) => ({ ...b, newReviews: n }))} />
          ) : current.id === 'digital' ? (
            <DigitalGiftsPanel onCount={(n) => setBadges((b) => ({ ...b, digitalWaiting: n }))} />
          ) : current.id === 'artists' ? (
            <ArtistsPanel />
          ) : current.id === 'expenses' ? (
            <ExpensesPanel />
          ) : current.id === 'blog' ? (
            <BlogPanel />
          ) : current.id === 'content' ? (
            <SiteContentPanel />
          ) : current.id === 'social' ? (
            <SocialStudio />
          ) : current.id === 'images' ? (
            <SiteImagesPanel live={mode === 'live'} />
          ) : (
            <SetupPanel local={mode === 'local'} />
          )}
        </main>
      </div>
    </div>
  );
}
