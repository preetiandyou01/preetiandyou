import { Link, useNavigate } from 'react-router-dom';
import { Heart, ShoppingBag, Star } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useSiteImage } from '../context/SiteImagesContext';
import { discountPercent } from '../lib/format';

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
  const hasSizes = (product.variants?.length || 0) > 1;
  const trending = product.isTrending || product.homepageSection?.includes('best_sellers');
  const rating = Math.min(5, Math.max(0, Number(product.rating) || 4.8));
  const filledStars = Math.round(rating);
  const badge = trending ? 'Trending 🔥' : off > 0 ? `${off}% OFF` : '';

  return (
    <article className="product-card">
      <Link to={`/products/${product.handle}`} aria-label={product.title} className="pc-image-link">
        <div className="pc-image-wrap">
          <img src={image} alt={product.title} loading="lazy" />
          {second && <img className="pc-hover-img" src={second} alt="" loading="lazy" />}
          {badge && <span className="pc-badge">{badge}</span>}
        </div>
      </Link>
      <button
        className={`pc-wish ${saved ? 'active' : ''}`}
        onClick={() => toggleWishlist(product)}
        aria-label={saved ? 'Remove from wishlist' : 'Add to wishlist'}
        title={saved ? 'Remove from wishlist' : 'Add to wishlist'}
      >
        <Heart size={15} fill={saved ? 'currentColor' : 'none'} />
      </button>
      <div className="pc-body">
        <Link to={`/products/${product.handle}`} className="pc-title">{product.title}</Link>
        <div className="pc-stars" aria-label={`Rated ${rating.toFixed(1)} out of 5 stars`} title={`${rating.toFixed(1)} out of 5`}>
          {[0, 1, 2, 3, 4].map((index) => (
            <Star
              key={index}
              size={14}
              strokeWidth={1.5}
              fill={index < filledStars ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
          ))}
        </div>
        <div className="pc-price-row">
          <span className="pc-price">₹{Math.round(product.price).toLocaleString('en-IN')}</span>
          {product.compareAtPrice && (
            <span className="price-old">₹{Math.round(product.compareAtPrice).toLocaleString('en-IN')}</span>
          )}
        </div>
        {showQuickAdd && (
          <button
            className="pc-add"
            onClick={() =>
              hasSizes
                ? navigate(`/products/${product.handle}`)
                : addToCart(product, product.variants?.[0], 1)
            }
          >
            <ShoppingBag size={15} /> Add to Cart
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
