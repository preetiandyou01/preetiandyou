import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductGrid } from '../components/ProductCard';
import { Breadcrumbs, EmptyState } from '../components/Common';
import { Seo } from '../lib/seo';

export default function Wishlist() {
  const { wishlist, getProduct } = useStore();
  const products = wishlist.map(getProduct).filter(Boolean);

  return (
    <div className="container">
      <Seo title="Wishlist" noindex />
      <Breadcrumbs items={[{ label: 'Wishlist' }]} />
      <div className="page-head">
        <h1>My Wishlist</h1>
        <p>{products.length} saved item{products.length === 1 ? '' : 's'}</p>
      </div>

      {products.length === 0 ? (
        <EmptyState icon={<Heart />} title="Nothing saved yet" description="Tap the heart on any product to save it here for later." />
      ) : (
        <>
          <ProductGrid products={products} />
          <div className="text-center" style={{ marginTop: 26 }}>
            <Link className="btn btn-outline" to="/shop">Continue Shopping</Link>
          </div>
        </>
      )}
    </div>
  );
}
