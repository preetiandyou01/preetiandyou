/* eslint-disable react/set-state-in-effect -- view state must reset when the :handle route param changes */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Heart, ShoppingBag, Truck, RefreshCcw, ShieldCheck, ChevronDown, ChevronLeft, ChevronRight,
  Share2, MessageCircle, BadgeCheck, Gift, Minus, Plus, Star,
} from 'lucide-react';
import { useStore, isHamperItem } from '../context/StoreContext';
import { GLOW_BOX_HANDLE, isBox } from '../data/hamperBoxes';
import { useSiteImage } from '../context/SiteImagesContext';
import ProductRow from '../components/ProductRow';
import CollageBuilder from '../components/CollageBuilder';
import RecentWork from '../components/RecentWork';
import { ProductReviews } from '../components/Reviews';
import { customiserFor } from '../lib/customiser';
import { DELIVERY } from '../lib/delivery';
import { Breadcrumbs, SectionHead } from '../components/Common';
import { discountPercent, slugify } from '../lib/format';
import { Seo, productSchema, breadcrumbSchema, productFaqs, faqSchema } from '../lib/seo';
import { categoryPagePath } from '../data/giftPages';

const rupees = (value) => `₹${Math.round(value).toLocaleString('en-IN')}`;

// Adds business days (Mon–Fri) to a date.
function addBusinessDays(from, days) {
  const date = new Date(from);
  let left = days;
  while (left > 0) {
    date.setDate(date.getDate() + 1);
    const day = date.getDay();
    if (day !== 0 && day !== 6) left -= 1;
  }
  return date;
}

// "16 – 19 Dec": the 4–7 business-day delivery window from today.
function deliveryWindow(now = new Date()) {
  const start = addBusinessDays(now, 4);
  const end = addBusinessDays(now, 7);
  const day = (d) => d.toLocaleDateString('en-IN', { day: 'numeric' });
  const month = (d) => d.toLocaleDateString('en-IN', { month: 'short' });
  return month(start) === month(end)
    ? `${day(start)} – ${day(end)} ${month(end)}`
    : `${day(start)} ${month(start)} – ${day(end)} ${month(end)}`;
}

function Accordion({ title, children, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={`accordion-item ${open ? 'is-open' : ''}`}>
      <button type="button" className="accordion-head" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        {title} <ChevronDown size={16} style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }} />
      </button>
      {/* Kept in the page when closed so search engines can read the answers. */}
      <div className="accordion-body" hidden={!open}>{children}</div>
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
  const [qty, setQty] = useState(1);
  const trackRef = useRef(null);
  const customiserRef = useRef(null);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    let active = true;
    setImageIndex(0);
    setSelected({});
    setQty(1);
    trackRef.current?.scrollTo({ left: 0 });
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

  const eta = useMemo(() => deliveryWindow(), []);

  // The gallery is one swipeable strip; thumbnails and arrows scroll it.
  const showImage = useCallback((index) => {
    const track = trackRef.current;
    if (!track) return;
    const count = track.children.length;
    const next = Math.max(0, Math.min(count - 1, index));
    track.scrollTo({ left: next * track.clientWidth, behavior: 'smooth' });
    setImageIndex(next);
  }, []);

  const onTrackScroll = useCallback(() => {
    const track = trackRef.current;
    if (!track || !track.clientWidth) return;
    setImageIndex(Math.round(track.scrollLeft / track.clientWidth));
  }, []);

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
  const freeShip = Number(displayPrice) * qty >= DELIVERY.freeFrom;
  const displayCompareAt = variant?.compareAtPrice ?? product.compareAtPrice;
  const saved = wishlist.includes(product.handle);
  const off = displayCompareAt > displayPrice ? discountPercent(displayPrice, displayCompareAt) : 0;
  const images = product.images?.length ? product.images : [placeholder];
  const categorySlug = slugify(product.productType || '') || '';
  const rating = Number(product.rating) || 0;
  const reviews = Number(product.reviewCount) || 0;
  const stockLeft = variant?.quantityAvailable;
  const lowStock = variant?.available && Number.isFinite(stockLeft) && stockLeft > 0 && stockLeft <= 5;
  const similar = products.filter((p) => p.id !== product.id && (
    p.categoryId === product.categoryId || p.productType === product.productType || p.vendor === product.vendor
  )).slice(0, 12);
  const recentlyViewed = recent.filter((h) => h !== product.handle).map((h) => getProduct(h)).filter(Boolean);

  const specs = [
    [product.tags?.includes('marketplace') ? 'Handmade by' : 'Brand', product.vendor || 'Preeti & You'],
    ['Gift Type', product.productType || product.type],
    ['Colour', product.color || selected.Colour || selected.Color],
    ['Material', product.fabric],
    ['Design Options', '2 Custom Design Options Available'],
    ['SKU', variant?.sku || product.sku],
  ].filter(([, value]) => value);

  // Categories with their own collection page link there, not to a /shop filter that redirects.
  const categoryPath = categorySlug ? (categoryPagePath(categorySlug) || `/shop?category=${categorySlug}`) : '/shop';
  const questions = productFaqs(product, rupees(displayPrice));
  const crumbs = [
    { name: 'Home', path: '/' },
    { name: 'Shop', path: '/shop' },
    ...(product.productType && categorySlug ? [{ name: product.productType, path: categoryPath }] : []),
    { name: product.title, path: `/products/${product.handle}` },
  ];
  const summary = String(product.description || '').replace(/\s+/g, ' ').trim();
  const metaDescription = `${product.title} at ₹${Math.round(displayPrice)} with free delivery across India on orders of ₹500+. ${summary}`;
  const hamperOnly = isHamperItem(product);
  const custom = hamperOnly ? null : customiserFor(product);
  // Which strip of real photos and clips (RecentWork) suits this product.
  const kindText = [product.productType, product.title, ...(product.tags || [])].join(' ');
  const isPersonalised = !hamperOnly && /photo|frame|polaroid|personalis|custom/i.test(kindText);
  const workSet = /hamper/i.test(kindText) ? 'hampers'
    : (custom || isPersonalised) ? 'frames'
    : /jewel|necklace|earring|bracelet|pendant|bangle|anklet|jhumka|hand ?chain/i.test(kindText) ? 'jewellery'
    : 'packing';
  // A customised product carries its photos, name and message on the cart line.
  const addWithPhotos = async () => {
    if (!custom) return addToCart(product, variant, qty);
    setAdding(true);
    try {
      const notes = await customiserRef.current?.prepare();
      if (!notes) return false;
      // If the bag refuses it, the photos stay on the page to try again.
      return await addToCart(product, variant, qty, notes);
    } catch (error) {
      toast(error.message, 'error');
      document.getElementById('customise')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return false;
    } finally {
      setAdding(false);
    }
  };
  const addToBag = async () => {
    if (await addWithPhotos() && custom) customiserRef.current?.reset();
  };
  const buyNow = async () => {
    if (await addWithPhotos()) navigate('/checkout');
  };

  return (
    <div className="container pdp-page">
      <Seo
        title={`${product.title} – ₹${Math.round(displayPrice)}`}
        description={metaDescription}
        image={images[0]}
        type="product"
        path={`/products/${product.handle}`}
        product={{ price: displayPrice, currency: product.currency, available: variant?.available ?? product.available }}
        schema={[productSchema(product, { price: displayPrice, available: variant?.available ?? product.available, sku: variant?.sku }), breadcrumbSchema(crumbs), faqSchema(questions)]}
      />
      <Breadcrumbs items={[
        { label: 'Shop Gifts', to: '/shop' },
        ...(product.productType ? [{ label: product.productType, to: categoryPath }] : []),
        { label: product.title },
      ]} />

      <div className="pdp">
        <div className={`pdp-gallery ${images.length > 1 ? '' : 'is-single'}`}>
          {images.length > 1 && (
            <div className="pdp-thumbs" aria-label="Product photos">
              {images.map((image, index) => (
                <button
                  type="button"
                  aria-label={`Show photo ${index + 1}`}
                  aria-current={index === imageIndex}
                  className={`pdp-thumb ${index === imageIndex ? 'active' : ''}`}
                  key={`${image}-${index}`}
                  onClick={() => showImage(index)}
                >
                  <img src={image} alt="" loading="lazy" />
                </button>
              ))}
            </div>
          )}
          <div className="pdp-stage">
            <div className="pdp-track" ref={trackRef} onScroll={onTrackScroll}>
              {images.map((image, index) => (
                <div className="pdp-main-img" key={`${image}-${index}`}>
                  <img
                    src={image}
                    alt={index === 0 ? product.title : `${product.title} view ${index + 1}`}
                    fetchPriority={index === 0 ? 'high' : undefined}
                    loading={index === 0 ? 'eager' : 'lazy'}
                  />
                </div>
              ))}
            </div>
            {off > 0 && <span className="pdp-stage-badge">{off}% off</span>}
            {images.length > 1 && (
              <>
                <button type="button" className="pdp-nav prev" onClick={() => showImage(imageIndex - 1)} disabled={imageIndex === 0} aria-label="Previous photo"><ChevronLeft size={20} /></button>
                <button type="button" className="pdp-nav next" onClick={() => showImage(imageIndex + 1)} disabled={imageIndex === images.length - 1} aria-label="Next photo"><ChevronRight size={20} /></button>
                <div className="pdp-dots" aria-hidden="true">
                  {images.map((image, index) => <span key={`${image}-dot-${index}`} className={index === imageIndex ? 'active' : ''} />)}
                </div>
              </>
            )}
          </div>
        </div>

        <div className="pdp-info">
          <div className="pdp-brand">
            {[product.productType, product.vendor || 'Preeti & You'].filter(Boolean).join(' · ')}
          </div>
          {product.tags?.includes('marketplace') && product.vendor && (
            <div className="pdp-artist">🎨 Handmade by {product.vendor}</div>
          )}
          <h1 className="pdp-title">{product.title}</h1>
          {rating > 0 && (
            <div className="pdp-rating" aria-label={`Rated ${rating.toFixed(1)} out of 5`}>
              <span className="pdp-stars" aria-hidden="true">
                {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={14} fill={n <= Math.round(rating) ? 'currentColor' : 'none'} />)}
              </span>
              {rating.toFixed(1)}{reviews > 0 && <span> · {reviews} reviews</span>}
            </div>
          )}
          <div className="pdp-price">
            <span className="pdp-price-now">{rupees(displayPrice)}</span>
            {off > 0 && (
              <>
                <span className="price-old">{rupees(displayCompareAt)}</span>
                <span className="pdp-save">Save {rupees(displayCompareAt - displayPrice)} ({off}% off)</span>
              </>
            )}
          </div>
          <p className="pdp-tax">Inclusive of all taxes · {freeShip ? 'Free delivery across India' : `Free delivery on orders of ₹${DELIVERY.freeFrom}+`}</p>

          {/* The collage builder asks for the size (and frame) itself. */}
          {!(!isHamperItem(product) && customiserFor(product)) && Object.entries(product.options || {}).map(([name, values]) => (
            <div className="pdp-option" key={name}>
              <div className="pdp-option-head"><span>{name}</span><b>{selected[name] || values?.[0]}</b></div>
              <div className="size-grid">
                {(values || []).map((value) => {
                  const optionVariant = product.variants.find((v) => Object.entries(selected).every(([k, val]) => k === name || v.options?.[k] === val) && v.options?.[name] === value);
                  return (
                    <button
                      type="button"
                      key={value}
                      className={`size-btn ${selected[name] === value ? 'active' : ''}`}
                      disabled={optionVariant && !optionVariant.available}
                      aria-pressed={selected[name] === value}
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
          {lowStock && <p className="pdp-low">Only {stockLeft} left. Order soon.</p>}

          {(isHamperItem(product) || product.handle === GLOW_BOX_HANDLE) && (
            <Link to="/build-your-hamper" className="bh-pdp-cta">
              <Gift size={18} />
              <span>
                <b>{isBox(product) ? 'Fill this box with gifts' : 'Put this inside a hamper'}</b>
                <small>Pick an occasion box, then add the gifts you like. We pack it all together.</small>
              </span>
              <span className="bh-pdp-go">Build Your Hamper →</span>
            </Link>
          )}

          {hamperOnly ? (
            <div className="pdp-buybox bh-only-box">
              <p className="bh-only-note"><Gift size={16} /> Sold only inside a gift hamper, not on its own. Photos and details are shared on WhatsApp.</p>
              <a className="btn btn-outline btn-block" href={`https://wa.me/917303757736?text=${encodeURIComponent(`Hi Preeti & You, I want this in my hamper: ${product.title}. Please share a photo.`)}`} target="_blank" rel="noreferrer">
                <MessageCircle size={15} /> Ask for a photo on WhatsApp
              </a>
            </div>
          ) : (
          <>
          {custom && <CollageBuilder key={product.id} product={product} selected={selected} onSelect={(name, value) => setSelected((prev) => ({ ...prev, [name]: value }))} apiRef={customiserRef} />}
          <div className="pdp-buybox">
            <div className="pdp-actions">
              <div className="pdp-qty" role="group" aria-label="Quantity">
                <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1} aria-label="Decrease quantity"><Minus size={15} /></button>
                <span aria-live="polite">{qty}</span>
                <button type="button" onClick={() => setQty((q) => Math.min(10, q + 1))} disabled={qty >= 10} aria-label="Increase quantity"><Plus size={15} /></button>
              </div>
              <button type="button" className="btn btn-primary btn-cart" disabled={!variant?.available || adding} onClick={addToBag}>
                <ShoppingBag size={17} /> {adding ? 'Adding…' : 'Add to Bag'}
              </button>
              <button
                type="button"
                className={`btn btn-outline pdp-icon-btn ${saved ? 'is-saved' : ''}`}
                onClick={() => toggleWishlist(product)}
                aria-pressed={saved}
                aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}
                title="Save to wishlist"
              >
                <Heart size={18} fill={saved ? 'currentColor' : 'none'} />
              </button>
            </div>
            <button type="button" className="btn btn-dark pdp-buy" disabled={!variant?.available || adding} onClick={buyNow}>Buy it now</button>
            <div className="pdp-secondary">
              <a
                href={`https://wa.me/917303757736?text=${encodeURIComponent(`Hi Preeti & You, I want to customize: ${product.title}`)}`}
                target="_blank"
                rel="noreferrer"
              >
                <MessageCircle size={15} /> Customize on WhatsApp
              </a>
              <button type="button" onClick={async () => {
                try {
                  await navigator.clipboard?.writeText(window.location.href);
                  toast('Gift link copied');
                } catch {
                  toast('Unable to copy link', 'error');
                }
              }}><Share2 size={15} /> Share</button>
            </div>
          </div>
          </>
          )}

          <div className="pdp-delivery">
            <Truck size={20} strokeWidth={1.6} />
            <span>
              <b>{freeShip ? 'Free delivery' : `Delivery ₹${DELIVERY.fee} (free on ₹${DELIVERY.freeFrom}+)`} · arrives {eta}</b>
              <small>Usually 4–7 business days across India</small>
            </span>
          </div>

          <ul className="pdp-trust">
            <li><Gift size={18} strokeWidth={1.6} /><span><b>Gift-ready</b><small>Beautifully packed</small></span></li>
            <li><RefreshCcw size={18} strokeWidth={1.6} /><span><b>Easy returns</b><small>Within 14 days</small></span></li>
            <li><ShieldCheck size={18} strokeWidth={1.6} /><span><b>Secure checkout</b><small>Safe &amp; private</small></span></li>
            <li><BadgeCheck size={18} strokeWidth={1.6} /><span><b>2 design options</b><small>Personalise it</small></span></li>
          </ul>

          <RecentWork compact set={workSet} />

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
              Delivery is free on orders of ₹500+. Orders are typically delivered in 4–7 business days. Uncustomized items can be returned or exchanged within 14 days in unused, original condition.
            </Accordion>
            <Accordion title="Questions about this gift">
              {questions.map(([question, answer]) => (
                <div key={question} style={{ marginBottom: 12 }}>
                  <h3 style={{ fontSize: 14, margin: '0 0 4px' }}>{question}</h3>
                  <p style={{ margin: 0 }}>{answer}</p>
                </div>
              ))}
            </Accordion>
          </div>

          {!hamperOnly && <ProductReviews product={product} />}
        </div>
      </div>

      {hamperOnly ? (
      <div className="pdp-sticky" role="region" aria-label="Quick buy">
        <div className="pdp-sticky-price">
          <b>{rupees(displayPrice)}</b>
          <small>Hamper gift</small>
        </div>
        <Link to="/build-your-hamper" className="btn btn-primary">Add to a hamper</Link>
      </div>
      ) : (
      <div className="pdp-sticky" role="region" aria-label="Quick buy">
        <div className="pdp-sticky-price">
          <b>{rupees(displayPrice)}</b>
          <small>{freeShip ? 'Free delivery' : `Free delivery on ₹${DELIVERY.freeFrom}+`}</small>
        </div>
        <button type="button" className="btn btn-outline btn-cart-outline" disabled={!variant?.available || adding} onClick={addToBag}>{adding ? 'Adding…' : 'Add to Bag'}</button>
        <button type="button" className="btn btn-primary" disabled={!variant?.available || adding} onClick={buyNow}>Buy Now</button>
      </div>
      )}

      {similar.length > 0 && (
        <section className="section">
          <SectionHead title="You May Also Like" description="More thoughtful gifts from Preeti & You" action={categoryPath} />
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
