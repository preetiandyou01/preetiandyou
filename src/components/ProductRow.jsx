import { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import ProductCard from './ProductCard';

export default function ProductRow({ products = [] }) {
  const ref = useRef(null);
  if (!products.length) return null;

  const scroll = (direction) => {
    const node = ref.current;
    if (node) node.scrollBy({ left: direction * (node.clientWidth * 0.8), behavior: 'smooth' });
  };

  return (
    <div style={{ position: 'relative' }}>
      <button className="hero-arrow prev" style={{ left: -14 }} onClick={() => scroll(-1)} aria-label="Previous products">
        <ChevronLeft size={20} />
      </button>
      <button className="hero-arrow next" style={{ right: -14 }} onClick={() => scroll(1)} aria-label="Next products">
        <ChevronRight size={20} />
      </button>
      <div className="product-row" ref={ref}>
        {products.map((product) => <ProductCard key={product.id} product={product} />)}
      </div>
    </div>
  );
}
