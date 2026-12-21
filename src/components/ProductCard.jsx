import { Link, useNavigate } from 'react-router-dom';
import { Heart, ShoppingBag, Star } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useSiteImage } from '../context/SiteImagesContext';
import { discountPercent } from '../lib/format';
import { DELIVERY } from '../lib/delivery';

const rupees = (value) => `₹${Math.round(value).toLocaleString('en-IN')}`;

export default function ProductCard({ product, showQuickAdd = true }) {
  const { wishlist, toggleWishlist, addToCart } = useStore();
  const placeholder = useSiteImage('store.placeholder') || '/images/placeholder.svg';
  const navigate = useNavigate();
  const saved = wishlist.includes(product.handle);
  const off = product.compareAtPrice
    ? discountPercent(product.price, product.compareAtPrice)
    : Number(product.discount || 0);
  const image = product.images?.[0] || placeholder;
  const second = product.images?.[1];
  const hasChoices = (product.variants?.length || 0) > 1;
  const soldOut = product.available === false;
  const stockLeft = Math.min(...(product.variants || []).map((v) => v.quantityAvailable).filter((n) => Number.isFinite(n) && n > 0));
  const lowStock = Number.isFinite(stockLeft) && stockLeft <= 5;
  // Only real review data is shown; no made-up ratings.
  const rating = Number(product.rating) || 0;
  const reviews = Number(product.reviewCount) || 0;
  const badge = soldOut
    ? { text: 'Sold out', tone: 'muted' }
    : off > 0
      ? { text: `${off}% off`, tone: 'sale' }
      : product.isTrending
        ? { text: 'Bestseller', tone: 'ink' }
        : null;
  const quickLabel = soldOut ? 'Sold out' : hasChoices ? 'Choose options' : 'Add to cart';
  const quickAdd = () => (hasChoices ? navigate(`/products/${product.handle}`) : addToCart(product, product.variants?.[0], 1));

  return (
    <article className={`product-card ${soldOut ? 'is-soldout' : ''} ${second ? 'has-second' : ''}`}>
      <div className="pc-media">
        <Link to={`/products/${product.handle}`} aria-label={product.title} className="pc-image-link">
          <div className="pc-image-wrap">
            <img className="pc-main-img" src={image} alt={product.title} loading="lazy" width="400" height="500" />
            {second && <img className="pc-hover-img" src={second} alt="" loading="lazy" />}
          </div>
        </Link>
        {badge && <span className={`pc-badge pc-badge-${badge.tone}`}>{badge.text}</span>}
        <button
          type="button"
          className={`pc-wish ${saved ? 'active' : ''}`}
          onClick={() => toggleWishlist(product)}
          aria-label={saved ? 'Remove from wishlist' : 'Add to wishlist'}
          aria-pressed={saved}
          title={saved ? 'Remove from wishlist' : 'Add to wishlist'}
        >
          <Heart size={16} strokeWidth={1.8} fill={saved ? 'currentColor' : 'none'} />
        </button>
      </div>
      <div className="pc-body">
        {product.productType && <div className="pc-kicker">{product.productType}</div>}
        <Link to={`/products/${product.handle}`} className="pc-title">{product.title}</Link>
        {rating > 0 && (
          <div className="pc-rating" aria-label={`Rated ${rating.toFixed(1)} out of 5`}>
            <Star size={12} fill="currentColor" aria-hidden="true" /> {rating.toFixed(1)}
            {reviews > 0 && <span>({reviews})</span>}
          </div>
        )}
        <div className="pc-price-row">
          <span className="pc-price">{rupees(product.price)}</span>
          {product.compareAtPrice > product.price && (
            <>
              <span className="price-old">{rupees(product.compareAtPrice)}</span>
              <span className="pc-off">{off}% off</span>
            </>
          )}
        </div>
        {lowStock && !soldOut
          ? <div className="pc-meta pc-meta-alert">Only {stockLeft} left</div>
          : <div className="pc-meta">{Number(product.price) >= DELIVERY.freeFrom ? 'Free delivery' : `Free delivery on ₹${DELIVERY.freeFrom}+`}</div>}
        {showQuickAdd && (
          <button type="button" className="pc-add" disabled={soldOut} onClick={quickAdd} aria-label={`${quickLabel}: ${product.title}`}>
            {hasChoices || soldOut ? quickLabel : <><ShoppingBag size={14} strokeWidth={2} aria-hidden="true" /> Add to Cart</>}
          </button>
        )}
      </div>
    </article>
  );
}

export function ProductGrid({ products = [], emptyText = 'No products found.' }) {
  if (!products.length) return <div className="empty-state"><p>{emptyText}</p></div>;
  return (
    <div className="product-grid">
      {products.map((product) => <ProductCard key={product.id} product={product} />)}
    </div>
  );
}
