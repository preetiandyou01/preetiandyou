import { Link, useNavigate } from 'react-router-dom';
import { Heart, ShoppingBag, Star } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { discountPercent } from '../lib/format';

export default function ProductCard({ product, showQuickAdd = true }) {
  const { wishlist, toggleWishlist, addToCart } = useStore();
  const navigate = useNavigate();
  const saved = wishlist.includes(product.handle);
  const off = product.compareAtPrice
    ? discountPercent(product.price, product.compareAtPrice)
    : Number(product.discount || 0);
  const image = product.images?.[0] || '/images/placeholder.svg';
  const second = product.images?.[1];
  const hasSizes = (product.variants?.length || 0) > 1;

  return (
    <article className="product-card">
      <Link to={`/products/${product.handle}`} aria-label={product.title}>
        <div className="pc-image-wrap">
          <img src={image} alt={product.title} loading="lazy" />
          {second && <img className="pc-hover-img" src={second} alt="" loading="lazy" />}
          {off > 0 && <span className="pc-badge">{off}% OFF</span>}
        </div>
      </Link>
      <button
        className={`pc-wish ${saved ? 'active' : ''}`}
        onClick={() => toggleWishlist(product)}
        aria-label={saved ? 'Remove from wishlist' : 'Add to wishlist'}
        title={saved ? 'Remove from wishlist' : 'Add to wishlist'}
      >
        <Heart size={16} fill={saved ? 'currentColor' : 'none'} />
      </button>
      <div className="pc-body">
        <div className="pc-brand">{product.vendor || 'preetiandyou'}</div>
        <Link to={`/products/${product.handle}`}>
          <div className="pc-title">{product.title}</div>
        </Link>
        <div className="pc-price-row">
          <span className="pc-price">₹{Math.round(product.price).toLocaleString('en-IN')}</span>
          {product.compareAtPrice && (
            <span className="price-old">₹{Math.round(product.compareAtPrice).toLocaleString('en-IN')}</span>
          )}
        </div>
        {product.isTrending || product.homepageSection?.includes('best_sellers') ? (
          <div className="pc-rating">
            <Star size={11} fill="currentColor" /> <span className="rating-pill">Bestseller</span>
          </div>
        ) : null}
      </div>
      {showQuickAdd && (
        <button
          className="btn btn-primary btn-sm btn-block pc-add"
          onClick={() =>
            hasSizes
              ? navigate(`/products/${product.handle}`)
              : addToCart(product, product.variants?.[0], 1)
          }
        >
          <ShoppingBag size={14} /> {hasSizes ? 'View options' : 'Add to bag'}
        </button>
      )}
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
