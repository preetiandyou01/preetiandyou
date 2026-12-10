/* eslint-disable react/set-state-in-effect -- view state must reset when the :handle route param changes */
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Heart, ShoppingBag, Truck, RefreshCcw, ShieldCheck, ChevronDown, Share2, MessageCircle, BadgeCheck, Gift } from 'lucide-react';
import { useStore, isHamperItem } from '../context/StoreContext';
import { GLOW_BOX_HANDLE } from './BuildHamper';
import { useSiteImage } from '../context/SiteImagesContext';
import ProductRow from '../components/ProductRow';
import { Breadcrumbs, SectionHead } from '../components/Common';
import { discountPercent, slugify } from '../lib/format';
import { Seo, productSchema, breadcrumbSchema } from '../lib/seo';

function Accordion({ title, children, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="accordion-item">
      <button className="accordion-head" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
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
  const placeholder = useSiteImage('store.placeholder') || '/images/placeholder.svg';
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
        <Seo title="Gift not found" noindex />
        <div className="empty-state">
          <h3>Gift not found</h3>
          <p>This product may no longer be available.</p>
          <Link className="btn btn-primary" to="/shop">Explore All Gifts</Link>
        </div>
      </div>
    );
  }

  const displayPrice = variant?.price ?? product.price;
  const displayCompareAt = variant?.compareAtPrice ?? product.compareAtPrice;
  const saved = wishlist.includes(product.handle);
  const off = displayCompareAt ? discountPercent(displayPrice, displayCompareAt) : Number(product.discount || 0);
  const images = product.images?.length ? product.images : [placeholder];
  const categorySlug = slugify(product.productType || '') || '';
  const similar = products.filter((p) => p.id !== product.id && (
    p.categoryId === product.categoryId || p.productType === product.productType || p.vendor === product.vendor
  )).slice(0, 10);
  const recentlyViewed = recent.filter((h) => h !== product.handle).map((h) => getProduct(h)).filter(Boolean);

  const specs = [
    ['Brand', product.vendor || 'Preeti & You'],
    ['Gift Type', product.productType || product.type],
    ['Colour', product.color || selected.Colour || selected.Color],
    ['Material', product.fabric],
    ['Design Options', '2 Custom Design Options Available'],
    ['SKU', variant?.sku || product.sku],
  ].filter(([, value]) => value);

  const crumbs = [
    { name: 'Home', path: '/' },
    { name: 'Shop', path: '/shop' },
    ...(product.productType && categorySlug ? [{ name: product.productType, path: `/shop?category=${categorySlug}` }] : []),
    { name: product.title, path: `/products/${product.handle}` },
  ];
  const summary = String(product.description || '').replace(/s+/g, ' ').trim();
  const metaDescription = `${product.title} at ₹${Math.round(displayPrice)} with free delivery across India. ${summary}`;
  const buyNow = async () => {
    await addToCart(product, variant, 1);
    navigate('/checkout');
  };

  return (
    <div className="container pdp-page">
      <Seo
        title={`${product.title} – ₹${Math.round(displayPrice)}`}
        description={metaDescription}
        image={images[0]}
        type="product"
        path={`/products/${product.handle}`}
        schema={[productSchema(product, { price: displayPrice, available: variant?.available ?? product.available, sku: variant?.sku }), breadcrumbSchema(crumbs)]}
      />
      <Breadcrumbs items={[
        { label: 'Shop Gifts', to: '/shop' },
        ...(product.productType ? [{ label: product.productType, to: categorySlug ? `/shop?category=${categorySlug}` : '/shop' }] : []),
        { label: product.title },
      ]} />

      <div className="pdp">
        <div className="pdp-gallery">
          <div className="pdp-thumbs">
            {images.map((image, index) => (
              <button className={`pdp-thumb ${index === imageIndex ? 'active' : ''}`} key={`${image}-${index}`} onClick={() => setImageIndex(index)}>
                <img src={image} alt={`${product.title} view ${index + 1}`} loading="lazy" />
              </button>
            ))}
          </div>
          <div className="pdp-main-img">
            <img src={images[imageIndex]} alt={product.title} fetchPriority="high" />
          </div>
        </div>

        <div className="pdp-info">
          <div className="pdp-brand">{product.vendor || 'Preeti & You'}</div>
          <h1 className="pdp-title">{product.title}</h1>
          <div className="pdp-price">
            ₹{Math.round(displayPrice).toLocaleString('en-IN')}
            {displayCompareAt && displayCompareAt > displayPrice && (
              <>
                <span className="price-old">₹{Math.round(displayCompareAt).toLocaleString('en-IN')}</span>
                <span className="badge">{off}% OFF</span>
              </>
            )}
          </div>
          <p className="pdp-tax">Inclusive of all taxes · Free delivery on all orders</p>

          <ul className="pdp-chips">
            <li><Truck size={14} /> Free delivery</li>
            <li><BadgeCheck size={14} /> Ready to gift</li>
            <li><ShieldCheck size={14} /> Secure checkout</li>
          </ul>

          {Object.entries(product.options || {}).map(([name, values]) => (
            <div className="pdp-option" key={name}>
              <div className="pdp-option-head"><span>{name}: <b>{selected[name] || values?.[0]}</b></span></div>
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

          {!product.available && <p className="form-error">This item is currently out of stock.</p>}

          {(isHamperItem(product) || product.handle === GLOW_BOX_HANDLE) && (
            <Link to="/build-your-hamper" className="bh-pdp-cta">
              <Gift size={18} />
              <span>
                <b>{isHamperItem(product) ? 'Put this inside a hamper' : 'Fill this box with gifts'}</b>
                <small>Pick an occasion box, then add the gifts you like. We pack it all together.</small>
              </span>
              <span className="bh-pdp-go">Build Your Hamper →</span>
            </Link>
          )}

          <div className="pdp-actions">
            <button className="btn btn-primary btn-cart" disabled={!variant?.available} onClick={() => addToCart(product, variant, 1)}>
              <ShoppingBag size={17} /> Add to Bag
            </button>
            <button className={`btn btn-outline ${saved ? 'text-amber' : ''}`} onClick={() => toggleWishlist(product)} title="Save to wishlist">
              <Heart size={17} fill={saved ? 'currentColor' : 'none'} />
            </button>
            <button className="btn btn-outline" onClick={async () => {
              try {
                await navigator.clipboard?.writeText(window.location.href);
                toast('Gift link copied');
              } catch {
                toast('Unable to copy link', 'error');
              }
            }} title="Share"><Share2 size={16} /></button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <button className="btn btn-dark" disabled={!variant?.available} onClick={buyNow}>Buy Now</button>
            <a
              className="btn btn-outline"
              href={`https://wa.me/917303757736?text=${encodeURIComponent(`Hi Preeti & You, I want to customize: ${product.title}`)}`}
              target="_blank"
              rel="noreferrer"
            >
              <MessageCircle size={15} /> Customize on WhatsApp
            </a>
          </div>

          <div className="pdp-note" style={{ marginTop: 18 }}><Truck size={14} /> Free delivery on all orders · Estimated 4–7 days</div>
          <div className="pdp-note"><RefreshCcw size={14} /> Easy returns and exchange within 14 days</div>
          <div className="pdp-note"><ShieldCheck size={14} /> Beautiful gift packaging &amp; secure checkout</div>

          <div className="pdp-details">
            <Accordion title="Gift Description" defaultOpen>
              {(product.description || '').split(/\n{2,}/).map((paragraph, index) => (
                <p key={index} style={{ marginBottom: 10 }}>{paragraph.replace(/\r/g, '')}</p>
              ))}
            </Accordion>
            <Accordion title="2 Design Options & Personalisation">
              <p style={{ marginBottom: 10 }}>
                We offer <b>2 design options</b> on personalized frames, hampers and keepsakes. To share your photos, names or custom note, DM <b>‘GIFT’</b> on WhatsApp at <b>+91 73037 57736</b> or email <b>preetiandyou01@gmail.com</b> with your order number.
              </p>
              <a className="link" href={`https://wa.me/917303757736?text=${encodeURIComponent(`GIFT - ${product.title}`)}`} target="_blank" rel="noreferrer">
                Send customisation details on WhatsApp →
              </a>
            </Accordion>
            <Accordion title="Gift Details & Specifications">
              <table className="spec-table">
                <tbody>{specs.map(([label, value]) => <tr key={label}><td>{label}</td><td><b>{value}</b></td></tr>)}</tbody>
              </table>
            </Accordion>
            <Accordion title="Delivery & Returns">
              Delivery is free on every order. Orders are typically delivered in 4–7 business days. Uncustomized items can be returned or exchanged within 14 days in unused, original condition.
            </Accordion>
          </div>
        </div>
      </div>

      <div className="pdp-sticky" role="region" aria-label="Quick buy">
        <div className="pdp-sticky-price">
          <b>₹{Math.round(displayPrice).toLocaleString('en-IN')}</b>
          <small>Free delivery</small>
        </div>
        <button className="btn btn-outline btn-cart-outline" disabled={!variant?.available} onClick={() => addToCart(product, variant, 1)}>Add to Cart</button>
        <button className="btn btn-primary" disabled={!variant?.available} onClick={buyNow}>Buy Now</button>
      </div>

      {similar.length > 0 && (
        <section className="section">
          <SectionHead title="You May Also Like" description="More thoughtful gifts from Preeti & You" action={categorySlug ? `/shop?category=${categorySlug}` : '/shop'} />
          <ProductRow products={similar} />
        </section>
      )}
      {recentlyViewed.length > 0 && (
        <section className="section">
          <SectionHead title="Recently Viewed" action="/shop" actionLabel="Shop All Gifts" />
          <ProductRow products={recentlyViewed} />
        </section>
      )}
    </div>
  );
}
