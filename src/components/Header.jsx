import { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Heart, Menu, Search, ShoppingBag, User, X, ChevronDown, Tag, Sparkles, LogOut, Package, LogIn, UserPlus, Gift } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useSiteImages } from '../context/SiteImagesContext';

const announcements = [
  '🚚 Free Delivery on Every Order',
  '🎁 Pocket-friendly Gifts, Big Feels',
  '📸 Personalise with Your Photos — DM ‘GIFT’ on WhatsApp',
  '🔒 100% Secure Checkout',
  '💝 Frames • Hampers • Jewellery • Polaroids',
];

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

export default function Header() {
  const { categories, products, cart, wishlist, user, searchProducts, isShopify, logout } = useStore();
  const firstName = (user?.firstName || user?.displayName || user?.email?.split('@')[0] || '').split(' ')[0];
  const signOut = async () => { setDrawer(false); await logout(); navigate('/'); };
  const { images } = useSiteImages();
  const logo = images['brand.logo'];
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const navigate = useNavigate();

  const tree = useMemo(() => buildTree(categories), [categories]);
  const navRoots = tree.filter((root) => root.children.length && root.slug !== 'budget');

  const suggestions = useMemo(() => (query.trim() ? searchProducts(query) : []), [query, searchProducts]);

  useEffect(() => {
    const close = () => setFocused(false);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, []);

  useEffect(() => {
    if (!drawer) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setDrawer(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawer]);

  const submitSearch = (event) => {
    event.preventDefault();
    setFocused(false);
    setDrawer(false);
    setQuery('');
    navigate(query.trim() ? `/shop?search=${encodeURIComponent(query.trim())}` : '/shop');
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

      <header className="site-header">
        <div className="container">
          <div className="header-inner">
            <button className="icon-btn menu-toggle" onClick={() => setDrawer(true)} aria-label="Open menu">
              <Menu />
            </button>

            <div className="header-brand-wrap">
              <Link to="/" className="brand" aria-label="Preeti & You home">
                {logo ? <img src={logo} alt="Preeti & You" width="132" height="82" /> : <span className="brand-fallback">Preeti &amp; You</span>}
              </Link>
              {!isShopify && products.length > 0 && (
                <span className="badge hide-md" title="Products and cart are local demo data until Shopify is connected">Demo store</span>
              )}
            </div>

            <form className="header-search" onSubmit={submitSearch} onClick={(e) => e.stopPropagation()}>
              <input
                className="input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onFocus={() => setFocused(true)}
                placeholder='Search "pendant", "photo frame", "hamper"'
                aria-label="Search gifts"
              />
              <button type="submit" className="search-submit" aria-label="Search">
                <Search size={18} />
              </button>
              {focused && suggestions.length > 0 && (
                <div className="search-dropdown">
                  {suggestions.map((product) => (
                    <Link className="search-result" key={product.id} to={`/products/${product.handle}`} onClick={() => { setFocused(false); setQuery(''); }}>
                      <img src={product.images?.[0]} alt="" />
                      <span>{product.title}<br /><b className="text-amber">₹{Math.round(product.price).toLocaleString('en-IN')}</b></span>
                    </Link>
                  ))}
                  <button type="submit" className="btn btn-ghost btn-sm btn-block">See all results for “{query}”</button>
                </div>
              )}
            </form>

            <div className="header-actions">
              {user ? (
                <div className="acct-menu">
                  <Link to="/account" className="acct-btn" aria-label="My account">
                    <span className="acct-avatar">{(firstName[0] || 'U').toUpperCase()}</span>
                    <span className="acct-label"><small>Hi,</small>{firstName || 'Account'}</span>
                    <ChevronDown size={14} className="acct-caret" />
                  </Link>
                  <div className="acct-dropdown" role="menu">
                    <div className="acct-dropdown-head"><b>{user.displayName || firstName}</b><small>{user.email}</small></div>
                    <Link to="/account" role="menuitem"><User size={15} /> My Account</Link>
                    <Link to="/account/orders" role="menuitem"><Package size={15} /> My Orders</Link>
                    <Link to="/wishlist" role="menuitem"><Heart size={15} /> Wishlist</Link>
                    <button type="button" role="menuitem" className="acct-logout" onClick={signOut}><LogOut size={15} /> Logout</button>
                  </div>
                </div>
              ) : (
                <Link to="/login" className="acct-btn acct-login" aria-label="Login or sign up">
                  <User size={19} strokeWidth={1.9} />
                  <span className="acct-label"><small>Hello,</small>Login</span>
                </Link>
              )}
              <Link to="/wishlist" className="icon-btn" title="Wishlist" aria-label="Wishlist">
                <Heart size={21} strokeWidth={1.75} />
                {wishlist.length > 0 && <span className="count-badge">{wishlist.length}</span>}
              </Link>
              <Link to="/cart" className="icon-btn" title="Shopping bag" aria-label="Shopping bag">
                <ShoppingBag size={21} strokeWidth={1.75} />
                {cart.totalQuantity > 0 && <span className="count-badge">{cart.totalQuantity}</span>}
              </Link>
            </div>
          </div>

          <nav className="main-nav" aria-label="Main navigation">
            {navRoots.map((root) => {
              const hasGrandChildren = root.children.some((child) => child.children.length > 0);
              return (
                <div className="nav-item" key={root.id}>
                  <NavLink to={`/shop?category=${root.slug}`} className="nav-link">
                    {root.name} <ChevronDown className="nav-caret" size={14} strokeWidth={1.8} />
                  </NavLink>
                  <div className="mega-menu">
                    {hasGrandChildren ? (
                      <>
                        <div className="mega-col">
                          <h4>Quick Links</h4>
                          <Link to={`/shop?category=${root.slug}`}>All {root.name}</Link>
                          <Link to="/shop?sort=discount">Best Deals</Link>
                          <Link to="/categories">Browse Categories</Link>
                        </div>
                        {root.children.slice(0, 2).map((group) => (
                          <div className="mega-col" key={group.id}>
                            <h4>{group.name}</h4>
                            {group.children.length
                              ? group.children.map((leaf) => (
                                  <Link key={leaf.id} to={`/shop?category=${leaf.slug}`}>{leaf.name}</Link>
                                ))
                              : <Link to={`/shop?category=${group.slug}`}>{group.name}</Link>}
                          </div>
                        ))}
                      </>
                    ) : (
                      <>
                        <div className="mega-col">
                          <h4>{root.name}</h4>
                          {root.children.map((child) => (
                            <Link key={child.id} to={`/shop?category=${child.slug}`}>{child.name}</Link>
                          ))}
                        </div>
                        <div className="mega-col">
                          <h4>Quick Links</h4>
                          <Link to="/shop">Shop All Gifts</Link>
                          <Link to="/shop?category=under-299-gifts">Under ₹299 Gifts</Link>
                          <Link to="/shop?sort=discount">Best Deals</Link>
                          <Link to="/categories">Browse Categories</Link>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
            <NavLink to="/shop?category=jewellery-accessories" className="nav-link">Jewellery</NavLink>
            <NavLink to="/shop?category=photo-frames" className="nav-link">Photo Frames</NavLink>
            <NavLink to="/shop?category=gift-hampers" className="nav-link">Gift Hampers</NavLink>
            <NavLink to="/build-your-hamper" className="nav-link nav-hot">Build Your Hamper</NavLink>
            <NavLink to="/shop?category=crochet-gifts" className="nav-link">Crochet</NavLink>
            <NavLink to="/shop?category=portrait-sketches" className="nav-link">Sketches</NavLink>
            <NavLink to="/shop?category=under-299-gifts" className="nav-link nav-hot">Under ₹299</NavLink>
            <NavLink to="/shop" className="nav-link" end>Shop All</NavLink>
          </nav>
        </div>
      </header>

      {drawer && (
        <div className="mobile-drawer" role="dialog" aria-modal="true" aria-label="Mobile navigation" onClick={() => setDrawer(false)}>
          <div className="mobile-drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div className="mobile-drawer-head">
              {logo ? (
                <img src={logo} alt="Preeti & You" style={{ height: 44, width: 'auto', objectFit: 'contain' }} />
              ) : (
                <b className="brand-fallback">Preeti &amp; You</b>
              )}
              <button className="icon-btn" onClick={() => setDrawer(false)} aria-label="Close menu"><X /></button>
            </div>
            <form onSubmit={submitSearch} style={{ marginBottom: 12 }}>
              <input className="input" placeholder='Search "Photo Frames"' value={query} onChange={(e) => setQuery(e.target.value)} />
            </form>
            {user ? (
              <div className="drawer-acct">
                <span className="acct-avatar">{(firstName[0] || 'U').toUpperCase()}</span>
                <span><small>Logged in as</small><b>{firstName || user.email}</b></span>
                <Link to="/account" onClick={() => setDrawer(false)} className="drawer-acct-link">My Account</Link>
                <button type="button" className="drawer-logout" onClick={signOut}><LogOut size={14} /> Logout</button>
              </div>
            ) : (
              <div className="drawer-auth">
                <Link to="/login" className="btn btn-primary btn-sm" onClick={() => setDrawer(false)}><LogIn size={14} /> Login</Link>
                <Link to="/register" className="btn btn-outline btn-sm" onClick={() => setDrawer(false)}><UserPlus size={14} /> Sign up</Link>
              </div>
            )}
            <Link to="/" onClick={() => setDrawer(false)}>Home</Link>
            <Link to="/shop" onClick={() => setDrawer(false)}>Shop All Gifts</Link>
            <Link to="/build-your-hamper" onClick={() => setDrawer(false)}><Gift size={13} /> Build Your Hamper</Link>
            {tree.map((root) => (
              <div key={root.id}>
                <Link to={`/shop?category=${root.slug}`} onClick={() => setDrawer(false)}>{root.name}</Link>
                {root.children.map((child) => (
                  <Link key={child.id} to={`/shop?category=${child.slug}`} onClick={() => setDrawer(false)} style={{ paddingLeft: 24, fontSize: 12, fontWeight: 500 }}>
                    {child.name}
                  </Link>
                ))}
              </div>
            ))}
            <div className="divider" />
            <Link to="/categories" onClick={() => setDrawer(false)}><Sparkles size={13} /> Browse Categories</Link>
            <Link to="/wishlist" onClick={() => setDrawer(false)}><Heart size={13} /> Wishlist</Link>
            <Link to="/cart" onClick={() => setDrawer(false)}><ShoppingBag size={13} /> Bag</Link>
            <Link to="/shop?sort=discount" onClick={() => setDrawer(false)}><Tag size={13} /> Best Deals</Link>
          </div>
        </div>
      )}
    </>
  );
}
