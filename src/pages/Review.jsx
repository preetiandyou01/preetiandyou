import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { ReviewForm } from '../components/Reviews';
import { Seo } from '../lib/seo';
import '../styles/reviews.css';

/**
 * /review — the link we send customers on WhatsApp after delivery.
 * /review?product=<handle> opens the form for that gift.
 */
export default function ReviewPage() {
  const [params] = useSearchParams();
  const { products, getProduct } = useStore();
  const handle = params.get('product') || '';
  const product = handle ? getProduct(handle) : null;
  const choices = useMemo(
    () => products.filter((p) => p.handle && !/add-on|gift wrapping/i.test(p.title || '')).map((p) => ({ handle: p.handle, title: p.title })),
    [products]
  );

  return (
    <div className="rv-page">
      <Seo title="Review your gift" description="Tell us how your Preeti & You gift was." path="/review" noindex />
      <h1>How was your gift? 💝</h1>
      <p>Your review helps other customers choose, and it means the world to our small team. It takes one minute.</p>
      <ReviewForm
        key={product?.handle || 'any'}
        product={product ? { handle: product.handle, title: product.title } : null}
        products={choices}
      />
    </div>
  );
}
