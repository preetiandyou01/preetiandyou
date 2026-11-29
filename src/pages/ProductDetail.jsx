/* eslint-disable react/set-state-in-effect -- view state must reset when the :handle route param changes */
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Heart, ShoppingBag, Truck, RefreshCcw, ShieldCheck, ChevronDown, Star, Share2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import ProductRow from '../components/ProductRow';
import { Breadcrumbs, SectionHead } from '../components/Common';
import { discountPercent } from '../lib/format';

const sizeChart = [
  ['Size', 'Bust (in)', 'Waist (in)', 'Hip (in)'],
  ['XS', '32', '26', '34'],
  ['S', '34', '28', '36'],
  ['M', '36', '30', '38'],
  ['L', '38', '32', '40'],
  ['XL', '40', '34', '42'],
  ['XXL', '42', '36', '44'],
];

function Accordion({ title, children, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="accordion-item">
      <button className="accordion-head" onClick={() => setOpen((v) => !v)}>
        {title} <ChevronDown size={15} style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }} />
      </button>
      {open && <div className="accordion-body">{children}</div>}
    </div>
  );
}

export default function ProductDetail() {
  const { handle } = useParams();
  const navigate = useNavigate();
  const { getProduct, getProductAsync, addToCart, wishlist, toggleWishlist, trackView, products, recent, toast } = useStore();
  const [product, setProduct] = useState(() => getProduct(handle));
  const [loading, setLoading] = useState(!product);
  const [imageIndex, setImageIndex] = useState(0);
  const [selected, setSelected] = useState({});

  useEffect(() => {
    let active = true;
    setImageIndex(0);
    setSelected({});
    setLoading(true);
    getProductAsync(handle).then((found) => {
      if (!active) return;
      setProduct(found);
      setLoading(false);
      if (found) {
        trackView(found);
        const initial = Object.fromEntries(
          Object.entries(found.options || {}).map(([name, values]) => [name, values?.[0] || ''])
        );
        setSelected(initial);
      }
    });
    return () => { active = false; };
  }, [handle, getProductAsync, trackView]);

  const variant = useMemo(() => {
    if (!product?.variants?.length) return null;
    const entries = Object.entries(selected).filter(([, value]) => value);
    const exact = product.variants.find((v) => entries.every(([name, value]) => v.options?.[name] === value));
    return exact || product.variants.find((v) => v.available) || product.variants[0];
  }, [product, selected]);

  if (loading) return <div className="container"><div className="spinner" /></div>;
  if (!product) {
    return (
      <div className="container">
        <div className="empty-state">
          <h3>Product not found</h3>
          <p>This product may no longer be available.</p>
          <Link className="btn btn-primary" to="/shop">Continue Shopping</Link>
        </div>
      </div>
    );
  }

  const saved = wishlist.includes(product.handle);
  const off = product.compareAtPrice ? discountPercent(product.price, product.compareAtPrice) : Number(product.discount || 0);
  const images = product.images?.length ? product.images : ['/images/placeholder.svg'];
  const similar = products.filter((p) => p.id !== product.id && (
    p.categoryId === product.categoryId || p.productType === product.productType || p.vendor === product.vendor
  )).slice(0, 10);
  const recentlyViewed = recent.filter((h) => h !== product.handle).map((h) => getProduct(h)).filter(Boolean);

  const specs = [
    ['Brand', product.vendor],
    ['Product Type', product.productType || product.type],
    ['Colour', product.color || selected.Colour || selected.Color],
    ['Fabric', product.fabric],
    ['Fit', product.fit],
    ['Pattern', product.design],
    ['Sleeve', product.sleeve],
    ['Neck', product.neck],
    ['SKU', product.sku || variant?.sku],
  ].filter(([, value]) => value);

  return (
    <div className="container">
      <Breadcrumbs items={[
        { label: product.gender || 'Shop', to: '/shop' },
        { label: product.productType || 'Products', to: `/shop?category=${product.categoryId || ''}` },
        { label: product.title },
      ]} />

      <div className="pdp">
        <div className="pdp-gallery">
          <div className="pdp-thumbs">
            {images.map((image, index) => (
              <button className={`pdp-thumb ${index === imageIndex ? 'active' : ''}`} key={image} onClick={() => setImageIndex(index)}>
                <img src={image} alt={`${product.title} view ${index + 1}`} />
              </button>
            ))}
          </div>
          <div className="pdp-main-img">
            <img src={images[imageIndex]} alt={product.title} />
          </div>
        </div>

        <div className="pdp-info">
          <div className="pdp-brand">{product.vendor || 'preetiandyou'}</div>
          <h1 className="pdp-title">{product.title}</h1>
          <div className="pdp-price">
            ₹{Math.round(product.price).toLocaleString('en-IN')}
            {product.compareAtPrice && <><span className="price-old">₹{Math.round(product.compareAtPrice).toLocaleString('en-IN')}</span><span className="badge">{off}% OFF</span></>}
          </div>
          <p className="pdp-tax">Inclusive of all taxes · Free delivery above ₹499</p>

          <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 18 }}>
            <span className="stars"><Star size={13} fill="currentColor" /> <Star size={13} fill="currentColor" /> <Star size={13} fill="currentColor" /> <Star size={13} fill="currentColor" /> <Star size={13} /></span>
            <span className="small text-muted">Loved by preetiandyou shoppers</span>
          </div>

          {Object.entries(product.options || {}).map(([name, values]) => (
            <div className="pdp-option" key={name}>
              <div className="pdp-option-head"><span>{name}: <b>{selected[name] || values?.[0]}</b></span>{name.toLowerCase().includes('size') && <button className="link small" onClick={() => document.getElementById('size-chart')?.scrollIntoView({ behavior: 'smooth' })}>Size Chart</button>}</div>
              <div className="size-grid">
                {(values || []).map((value) => {
                  const optionVariant = product.variants.find((v) => Object.entries(selected).every(([k, val]) => k === name || v.options?.[k] === val) && v.options?.[name] === value);
                  return (
                    <button
                      key={value}
                      className={`size-btn ${selected[name] === value ? 'active' : ''}`}
                      disabled={optionVariant && !optionVariant.available}
                      onClick={() => setSelected((prev) => ({ ...prev, [name]: value }))}
                    >
                      {value}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {!product.available && <p className="form-error">This product is currently out of stock.</p>}

          <div className="pdp-actions">
            <button className="btn btn-primary" disabled={!variant?.available} onClick={() => addToCart(product, variant, 1)}>
              <ShoppingBag size={17} /> Add to Bag
            </button>
            <button className={`btn btn-outline ${saved ? 'text-amber' : ''}`} onClick={() => toggleWishlist(product)} title="Save to wishlist">
              <Heart size={17} fill={saved ? 'currentColor' : 'none'} />
            </button>
            <button className="btn btn-outline" onClick={() => {
              navigator.clipboard?.writeText(window.location.href);
              toast('Product link copied');
            }} title="Share"><Share2 size={16} /></button>
          </div>
          <button className="btn btn-dark btn-block" disabled={!variant?.available} onClick={async () => {
            await addToCart(product, variant, 1);
            navigate('/checkout');
          }}>Buy Now</button>

          <div className="pdp-note"><Truck size={14} /> Free delivery on orders above ₹499 · Estimated 4–7 days</div>
          <div className="pdp-note"><RefreshCcw size={14} /> Easy returns and exchange within 14 days</div>
          <div className="pdp-note"><ShieldCheck size={14} /> Secure checkout powered by Shopify Payments</div>

          <div className="pdp-details">
            <Accordion title="Product Description" defaultOpen>
              {(product.description || '').split(/\n{2,}/).map((paragraph, index) => (
                <p key={index} style={{ marginBottom: 10 }}>{paragraph.replace(/\r/g, '')}</p>
              ))}
            </Accordion>
            <Accordion title="Product Details & Specifications">
              <table className="spec-table">
                <tbody>{specs.map(([label, value]) => <tr key={label}><td>{label}</td><td><b>{value}</b></td></tr>)}</tbody>
              </table>
            </Accordion>
            <Accordion title="Size Chart & Fit Guide">
              <div id="size-chart">
                <p style={{ marginBottom: 12 }}>Our sizes are designed for a relaxed, comfortable fit. If you are between sizes, we recommend sizing up.</p>
                <table className="size-chart-table">
                  <tbody>
                    {sizeChart.map((row, index) => (
                      <tr key={row[0]} style={index === 0 ? { fontWeight: 800, background: '#f6f6f6' } : {}}>
                        {row.map((cell) => index === 0 ? <th key={cell}>{cell}</th> : <td key={cell}>{cell}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p style={{ marginTop: 12 }}>Model height: 5'8" · Model wears size M</p>
              </div>
            </Accordion>
            <Accordion title="Delivery & Returns">
              Free delivery on orders above ₹499; a flat ₹49 is charged below that. Orders are typically delivered in 4–7 business days. Returns and exchanges are accepted within 14 days of delivery in unused, original condition.
            </Accordion>
          </div>
        </div>
      </div>

      {similar.length > 0 && (
        <section className="section">
          <SectionHead title="You May Also Like" description="More styles from the same collection" action={`/shop?category=${product.categoryId || ''}`} />
          <ProductRow products={similar} />
        </section>
      )}
      {recentlyViewed.length > 0 && (
        <section className="section">
          <SectionHead title="Recently Viewed" action="/shop" actionLabel="Shop More" />
          <ProductRow products={recentlyViewed} />
        </section>
      )}
    </div>
  );
}
