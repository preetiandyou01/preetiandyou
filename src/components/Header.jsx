import { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Heart, Menu, Search, ShoppingBag, User, X, ChevronDown, Tag, Truck, Sparkles } from 'lucide-react';
import { useStore } from '../context/StoreContext';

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
  const { categories, products, cart, wishlist, user, searchProducts, isShopify } = useStore();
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

  const submitSearch = (event) => {
    event.preventDefault();
    setFocused(false);
    setQuery('');
    navigate(query.trim() ? `/shop?search=${encodeURIComponent(query.trim())}` : '/shop');
  };

  return (
    <>
      <div className="topbar">
        <div className="container topbar-inner">
          <span><Truck size={12} /> Personalized gifts for your people · Frames • Hampers • Keepsakes · DM ‘GIFT’</span>
          <div className="topbar-links">
            <Link to="/track-order">Track Order</Link>
            <Link to="/returns">Returns &amp; Exchange</Link>
            <Link to="/contact">Contact Us</Link>
            {!isShopify && products.length > 0 && <span title="Products and cart are local demo data until Shopify is connected">Demo store</span>}
          </div>
        </div>
      </div>

      <header className="site-header">
        <div className="container header-inner">
          <button className="icon-btn menu-toggle" onClick={() => setDrawer(true)} aria-label="Open menu">
            <Menu />
          </button>

          <Link to="/" className="brand" aria-label="Preeti & You home">
            <span className="brand-fallback">preeti<span>&amp;you</span></span>
          </Link>

          <nav className="main-nav" aria-label="Main navigation">
            <NavLink to="/" className="nav-link">Home</NavLink>
            {navRoots.map((root) => {
              const hasGrandChildren = root.children.some((child) => child.children.length > 0);
              return (
                <div className="nav-item" key={root.id}>
                  <NavLink to={`/shop?category=${root.slug}`} className="nav-link">
                    {root.name} <ChevronDown className="nav-caret" size={11} />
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
            <NavLink to="/shop?category=under-299-gifts" className="nav-link">Under ₹299</NavLink>
            <NavLink to="/shop?sort=discount" className="nav-link">Best Deals</NavLink>
          </nav>

          <form className="header-search" onSubmit={submitSearch} onClick={(e) => e.stopPropagation()}>
            <Search className="search-icon" size={16} />
            <input
              className="input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => setFocused(true)}
              placeholder="Search frames, hampers, jewellery & gifts"
              aria-label="Search gifts"
            />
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
            <Link to={user ? '/account' : '/login'} className="icon-btn" title={user ? 'My account' : 'Login'}>
              <User />
            </Link>
            <Link to="/wishlist" className="icon-btn" title="Wishlist">
              <Heart />
              {wishlist.length > 0 && <span className="count-badge">{wishlist.length}</span>}
            </Link>
            <Link to="/cart" className="icon-btn" title="Shopping bag">
              <ShoppingBag />
              {cart.totalQuantity > 0 && <span className="count-badge">{cart.totalQuantity}</span>}
            </Link>
          </div>
        </div>
      </header>

      {drawer && (
        <div className="mobile-drawer" onClick={() => setDrawer(false)}>
          <div className="mobile-drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div className="mobile-drawer-head">
              <b className="brand-fallback">preeti<span>&amp;you</span></b>
              <button className="icon-btn" onClick={() => setDrawer(false)} aria-label="Close menu"><X /></button>
            </div>
            <form onSubmit={submitSearch} style={{ marginBottom: 12 }}>
              <input className="input" placeholder="Search gifts, frames, hampers" value={query} onChange={(e) => setQuery(e.target.value)} />
            </form>
            <Link to="/" onClick={() => setDrawer(false)}>Home</Link>
            <Link to="/shop" onClick={() => setDrawer(false)}>Shop All Gifts</Link>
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
            <Link to={user ? '/account' : '/login'} onClick={() => setDrawer(false)}><User size={13} /> {user ? 'My Account' : 'Login'}</Link>
            <Link to="/shop?sort=discount" onClick={() => setDrawer(false)}><Tag size={13} /> Best Deals</Link>
          </div>
        </div>
      )}
    </>
  );
}
