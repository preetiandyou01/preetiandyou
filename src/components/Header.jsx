import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Heart, Menu, Search, ShoppingBag, User, X, ChevronDown, ChevronRight, ChevronLeft, LogOut, Package, LogIn,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useSiteContent, useSiteImages } from '../context/SiteImagesContext';
import { RECIPIENTS, occasionsByMonth, giftLink, shortDate } from '../data/giftFinder';
import { MOMENTS, MOMENT_PRICE, trendingMoments } from '../data/moments';
import { reelArt } from './moments/reelArt';
import { WELCOME } from '../lib/offer';

const WELCOME_LINE = `🎉 New here? ₹${WELCOME.amount} OFF on orders of ₹${WELCOME.min}+ · Code ${WELCOME.code}`;

// Shown until the owner sets their own in Admin > Site content.
const DEFAULT_ANNOUNCEMENTS = [
  '🚚 Free Delivery on Orders of ₹500+',
  '🎁 Pocket-friendly Gifts, Big Feels',
  '📸 Personalise with Your Photos — DM ‘GIFT’ on WhatsApp',
  '🔒 100% Secure Checkout',
  '💝 Frames • Hampers • Jewellery • Polaroids',
];

// Short labels for the top-level groups, so the desktop bar fits on one row.
const shortName = {
  'by-recipient': 'Gifts by Recipient',
  'by-occasion': 'Gifts by Occasion',
  'by-gift-type': 'Gifts by Type',
  budget: 'Gifts by Budget',
};

// Single links shown after the dropdown groups on desktop.
const quickLinks = [
  { to: '/collections/jewellery', label: 'Jewellery' },
  { to: '/collections/photo-frames', label: 'Photo Frames' },
  { to: '/build-your-hamper', label: 'Build Your Hamper', hot: true },
];

const TOP = 5; // how many each list shows before "See all"
const TOP_RECIPIENTS = ['her', 'him', 'couple', 'mother', 'friends'];

// Digital gifts: a dropdown of its own after the single links (desktop) and a row in the menu sheet (phones).
const DIGITAL_TOP = trendingMoments(TOP);
const DIGITAL = {
  id: 'digital-gifts',
  slug: 'digital-gifts',
  name: 'Digital Gifts',
  href: '/digital-gifts',
  total: MOMENTS.length,
  children: DIGITAL_TOP.map((m) => ({ id: m.key, name: m.name, link: `/digital-gifts/${m.slug}` })),
};

/** The best-known ones first, then the rest in their own order. */
const lead = (list, slugs) => [...slugs.map((x) => list.find((g) => g.slug === x)).filter(Boolean), ...list.filter((g) => !slugs.includes(g.slug))];
/** Birthday and anniversary, then the festivals coming up next. */
const topOccasions = () => lead(occasionsByMonth(), ['birthday', 'anniversary']);

function buildTree(categories) {
  const byId = new Map(categories.map((c) => [c.id, { ...c, children: [] }]));
  const roots = [];
  byId.forEach((node) => {
    if (node.parentId && byId.has(node.parentId)) byId.get(node.parentId).children.push(node);
    else roots.push(node);
  });
  const sortTree = (nodes) => nodes.sort((a, b) => a.id - b.id).forEach((n) => sortTree(n.children));
  sortTree(roots);
  return roots;
}

const money = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`;

export default function Header() {
  const { categories, products, cart, wishlist, user, searchProducts, isShopify, logout } = useStore();
  const { images } = useSiteImages();
  const logo = images['brand.logo'];
  const navigate = useNavigate();
  const location = useLocation();

  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [panel, setPanel] = useState(null); // slug of the group open inside the drawer
  const [full, setFull] = useState(''); // slug of the list showing everything
  const [scrolled, setScrolled] = useState(false);
  const searchRef = useRef(null);

  const firstName = (user?.firstName || user?.displayName || user?.email?.split('@')[0] || '').split(' ')[0];
  // Occasion and recipient groups list every occasion/relation (occasions in month order);
  // the other groups keep their store categories.
  const tree = useMemo(() => buildTree(categories).map((root) => {
    const asLinks = (list) => list.map((g) => ({ id: g.slug, name: g.name, link: giftLink(g.slug), soon: g.soon ? shortDate(g.when) : null }));
    if (root.slug === 'by-occasion') return { ...root, children: asLinks(topOccasions()) };
    if (root.slug === 'by-recipient') return { ...root, children: asLinks(lead(RECIPIENTS, TOP_RECIPIENTS)) };
    return { ...root, children: root.children.map((c) => ({ ...c, link: `/shop?category=${c.slug}` })) };
  }).concat(DIGITAL), [categories]);
  const navRoots = tree.filter((root) => root.children.length && root.slug !== 'budget' && root !== DIGITAL);
  const openGroup = tree.find((root) => root.slug === panel);
  const suggestions = useMemo(() => (query.trim() ? searchProducts(query).slice(0, 6) : []), [query, searchProducts]);

  const closeAll = () => { setDrawer(false); setPanel(null); setFull(''); setSearchOpen(false); };
  const signOut = async () => { closeAll(); await logout(); navigate('/'); };

  // Close menus whenever the route changes (adjusting state during render, no effect needed).
  const routeKey = `${location.pathname}${location.search}`;
  const [lastRoute, setLastRoute] = useState(routeKey);
  if (lastRoute !== routeKey) {
    setLastRoute(routeKey);
    closeAll();
  }

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!drawer && !searchOpen) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') closeAll(); };
    window.addEventListener('keydown', onKey);
    // Stop the page scrolling behind the sheet on phones.
    const prev = document.body.style.overflow;
    if (drawer) document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [drawer, searchOpen]);

  useEffect(() => { if (searchOpen) searchRef.current?.focus(); }, [searchOpen]);

  const submitSearch = (event) => {
    event.preventDefault();
    const q = query.trim();
    closeAll();
    setQuery('');
    navigate(q ? `/shop?search=${encodeURIComponent(q)}` : '/shop');
  };

  const cartCount = cart.totalQuantity || 0;
  const published = useSiteContent().announcements;
  // The new-customer offer always leads the bar, whatever is set in Admin > Site content.
  const announcements = [WELCOME_LINE, ...(published?.length ? published : DEFAULT_ANNOUNCEMENTS)];

  // The digital gift in season, shown beside every list.
  const season = DIGITAL_TOP[2];
  const promo = { to: `/digital-gifts/${season.slug}`, name: season.name, img: reelArt(season) };

  // One dropdown group in the desktop bar.
  const hrefOf = (root) => root.href || `/shop?category=${root.slug}`;
  const shown = (root) => (full === root.slug ? root.children : root.children.slice(0, TOP));
  // "See all" opens the rest of a list in place; a list with its own page goes there.
  const seeAll = (root, className) => {
    const total = root.total || root.children.length;
    if (!root.href && total > TOP && full !== root.slug) return <button type="button" className={className} onClick={() => setFull(root.slug)}>See all {total}</button>;
    return <Link to={hrefOf(root)} className={className}>{root.href ? `See all ${total}` : 'Shop all'}</Link>;
  };
  const renderGroup = (root) => {
    const href = hrefOf(root);
    return (
      <div className={`nv-item ${root === DIGITAL ? 'nv-item-digital' : ''}`} key={root.id} onMouseLeave={() => setFull('')}>
        <NavLink to={href} className="nv-link">
          {shortName[root.slug] || root.name}{root === DIGITAL && <span className="nv-new">New</span>} <ChevronDown className="nv-caret" size={14} strokeWidth={1.8} />
        </NavLink>
        <div className="nv-menu">
          <div className="nv-menu-inner">
            <div className="nv-menu-list">
              <span className="nv-menu-kicker">{full === root.slug ? 'All' : 'Trending'}</span>
              <div className="nv-menu-links">
                {shown(root).map((child) => <Link key={child.id} to={child.link}>{child.name}{child.soon && <small className="nv-soon">{child.soon}</small>}</Link>)}
              </div>
              {seeAll(root, 'nv-menu-all')}
            </div>
            <Link to={promo.to} className="nv-promo" style={{ backgroundImage: `url("${promo.img}")` }}>
              <b>{promo.name}</b>
              <small>Digital gift · ₹{MOMENT_PRICE}</small>
            </Link>
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      <div className="topbar" aria-label="Store announcements">
        <div className="topbar-marquee">
          <div className="topbar-track">
            {[0, 1].map((dup) => (
              <div className="topbar-group" key={dup} aria-hidden={dup === 1}>
                {announcements.map((item) => (
                  <span key={`${dup}-${item}`}>
                    <span>{item}</span>
                    <span className="topbar-dot" aria-hidden="true">•</span>
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>

      <header className={`site-header nv ${scrolled ? 'nv-scrolled' : ''} ${searchOpen ? 'nv-searching' : ''}`}>
        <div className="container nv-bar">
          <button type="button" className="nv-icon nv-burger" onClick={() => setDrawer(true)} aria-label="Open menu" aria-expanded={drawer}>
            <Menu size={22} strokeWidth={1.8} />
          </button>

          <Link to="/" className="nv-logo" aria-label="Preeti & You home">
            {logo ? <img src={logo} alt="Preeti & You" width="132" height="82" /> : <span className="brand-fallback">Preeti &amp; You</span>}
            {!isShopify && products.length > 0 && <span className="badge nv-demo" title="Products and cart are local demo data until Shopify is connected">Demo</span>}
          </Link>

          <nav className="nv-links" aria-label="Main navigation">
            {navRoots.map(renderGroup)}
            {quickLinks.map((l) => (
              <NavLink key={l.to} to={l.to} className={`nv-link ${l.hot ? 'nv-hot' : ''}`}>{l.label}</NavLink>
            ))}
            {renderGroup(DIGITAL)}
          </nav>

          <div className="nv-actions">
            <button type="button" className="nv-icon" onClick={() => setSearchOpen((v) => !v)} aria-label={searchOpen ? 'Close search' : 'Search'} aria-expanded={searchOpen}>
              {searchOpen ? <X size={21} strokeWidth={1.8} /> : <Search size={21} strokeWidth={1.8} />}
            </button>
            {user ? (
              <div className="nv-acct">
                <Link to="/account" className="nv-icon nv-hide-sm" aria-label="My account">
                  <span className="nv-avatar">{(firstName[0] || 'U').toUpperCase()}</span>
                </Link>
                <div className="nv-acct-menu" role="menu">
                  <div className="nv-acct-head"><b>Hi, {firstName || 'there'}</b><small>{user.email}</small></div>
                  <Link to="/account" role="menuitem"><User size={15} /> My Account</Link>
                  <Link to="/account/orders" role="menuitem"><Package size={15} /> My Orders</Link>
                  <Link to="/wishlist" role="menuitem"><Heart size={15} /> Wishlist</Link>
                  <button type="button" role="menuitem" onClick={signOut}><LogOut size={15} /> Logout</button>
                </div>
              </div>
            ) : (
              <Link to="/login" className="nv-icon nv-hide-sm" aria-label="Login or sign up" title="Login">
                <User size={21} strokeWidth={1.8} />
              </Link>
            )}
            <Link to="/wishlist" className="nv-icon nv-hide-sm" aria-label="Wishlist" title="Wishlist">
              <Heart size={21} strokeWidth={1.8} />
              {wishlist.length > 0 && <span className="count-badge">{wishlist.length}</span>}
            </Link>
            <Link to="/cart" className="nv-icon" aria-label="Shopping bag" title="Shopping bag">
              <ShoppingBag size={21} strokeWidth={1.8} />
              {cartCount > 0 && <span className="count-badge">{cartCount}</span>}
            </Link>
          </div>
        </div>

        {searchOpen && (
          <div className="nv-search">
            <form className="container nv-search-form" onSubmit={submitSearch}>
              <label className="nv-search-field">
                <Search size={18} className="nv-search-icon" />
                <input
                  ref={searchRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder='Search "pendant", "photo frame", "hamper"'
                  aria-label="Search gifts"
                />
              </label>
              <button type="submit" className="btn btn-primary btn-sm">Search</button>
            </form>
            {suggestions.length > 0 && (
              <div className="container nv-results" onClick={(e) => { if (e.target.closest('a')) closeAll(); }}>
                {suggestions.map((product) => (
                  <Link className="nv-result" key={product.id} to={`/products/${product.handle}`}>
                    <img src={product.images?.[0]} alt="" />
                    <span>{product.title}<b>{money(product.price)}</b></span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}
      </header>
      {searchOpen && <button type="button" className="nv-scrim nv-scrim-search" aria-label="Close search" onClick={() => setSearchOpen(false)} />}

      {drawer && (
        <div className="nv-sheet-wrap" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" className="nv-scrim" aria-label="Close menu" onClick={closeAll} />
          {/* Any link tap closes the sheet, even when it points at the page already open. */}
          <div className="nv-sheet" onClick={(e) => { if (e.target.closest('a')) closeAll(); }}>
            <div className="nv-sheet-grip" aria-hidden="true" />
            <div className="nv-sheet-head">
              {openGroup ? (
                <button type="button" className="nv-back" onClick={() => { setPanel(null); setFull(''); }}><ChevronLeft size={18} /> {shortName[openGroup.slug] || openGroup.name}</button>
              ) : (
                <span className="nv-sheet-title">Menu</span>
              )}
              <button type="button" className="nv-icon" onClick={closeAll} aria-label="Close menu"><X size={20} /></button>
            </div>

            <div className="nv-sheet-body" key={panel || 'root'}>
              {openGroup ? (
                <>
                  <span className="nv-row-head">{full === openGroup.slug ? 'All' : 'Trending'}</span>
                  {shown(openGroup).map((child) => <Link key={child.id} to={child.link} className="nv-row">{child.name}{child.soon && <small className="nv-soon">{child.soon}</small>}</Link>)}
                  {seeAll(openGroup, 'nv-row nv-row-all')}
                </>
              ) : (
                <>
                  <div className="nv-chips">
                    <Link to="/build-your-hamper" className="nv-chip nv-chip-hot">Build Your Hamper</Link>
                    <Link to="/digital-gifts" className="nv-chip">Digital Gifts</Link>
                    <Link to="/shop" className="nv-chip">Shop All</Link>
                  </div>
                  {tree.map((root) => (
                    root.children.length ? (
                      <button type="button" key={root.id} className="nv-row" onClick={() => setPanel(root.slug)}>
                        <span>{shortName[root.slug] || root.name}{root === DIGITAL && <span className="nv-new">New</span>}</span> <ChevronRight size={18} />
                      </button>
                    ) : (
                      <Link key={root.id} to={`/shop?category=${root.slug}`} className="nv-row">{root.name}</Link>
                    )
                  ))}
                  <Link to="/" className="nv-row nv-row-soft"><span>Home</span></Link>
                  <Link to="/categories" className="nv-row nv-row-soft"><span>Browse Categories</span></Link>
                  <Link to="/shop?sort=discount" className="nv-row nv-row-soft"><span>Best Deals</span></Link>
                  <Link to="/artists" className="nv-row nv-row-soft"><span>Our Artists · Become a Vendor</span></Link>
                  <Link to="/wishlist" className="nv-row nv-row-soft"><span>Wishlist</span>{wishlist.length > 0 && <em>{wishlist.length}</em>}</Link>
                  {user && <Link to="/account/orders" className="nv-row nv-row-soft"><span>My Orders</span></Link>}
                </>
              )}
            </div>

            <div className="nv-sheet-foot">
              {user ? (
                <>
                  <Link to="/account" className="nv-foot-acct">
                    <span className="nv-avatar">{(firstName[0] || 'U').toUpperCase()}</span>
                    <span><small>Logged in as</small><b>{firstName || user.email}</b></span>
                  </Link>
                  <button type="button" className="nv-pill nv-pill-ghost" onClick={signOut}><LogOut size={15} /> Logout</button>
                </>
              ) : (
                <>
                  <Link to="/login" className="nv-pill"><LogIn size={15} /> Login</Link>
                  <Link to="/register" className="nv-pill nv-pill-ghost">Sign up</Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
