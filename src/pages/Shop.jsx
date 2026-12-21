import { useMemo, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { giftPagePath, categoryPagePath } from '../data/giftPages';
import { SlidersHorizontal, X, Search as SearchIcon } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductGrid } from '../components/ProductCard';
import { BreadcrumbAndTitle } from '../components/Common';
import { slugify } from '../lib/format';
import { Seo, itemListSchema, breadcrumbSchema } from '../lib/seo';
import { findGift, giftTitle, productsForGift } from '../data/giftFinder';

const SORTS = {
  default: 'Recommended',
  price_low: 'Price: Low to High',
  price_high: 'Price: High to Low',
  name_asc: 'Name: A to Z',
  discount: 'Biggest Discount',
  new: 'Newest First',
};

const PRICE_BANDS = [
  { label: 'Under ₹299', test: (p) => p.price <= 299 },
  { label: '₹300 – ₹599', test: (p) => p.price >= 300 && p.price <= 599 },
  { label: '₹600 – ₹999', test: (p) => p.price >= 600 && p.price <= 999 },
  { label: '₹1,000 & above', test: (p) => p.price >= 1000 },
];

function FilterGroup({ title, items, filterKey, filters, toggleFilter }) {
  if (!items.length) return null;
  return (
    <div className="filter-group">
      <h4>{title}</h4>
      {items.map((item) => (
        <label className="filter-option" key={item}>
          <input type="checkbox" checked={filters[filterKey].includes(item)} onChange={() => toggleFilter(filterKey, item)} />
          {item}
        </label>
      ))}
    </div>
  );
}

function descendantIds(categories, slug) {
  const normalized = slug.toLowerCase();
  const root = categories.find((c) => c.slug === normalized || c.name.toLowerCase() === normalized);
  if (!root) return null;
  const ids = new Set([root.id]);
  let changed = true;
  while (changed) {
    changed = false;
    categories.forEach((c) => {
      if (c.parentId && ids.has(c.parentId) && !ids.has(c.id)) {
        ids.add(c.id);
        changed = true;
      }
    });
  }
  return ids;
}

export default function Shop() {
  const { products, categories, loading, searchProducts } = useStore();
  const [params, setParams] = useSearchParams();
  const [filters, setFilters] = useState({ size: [], color: [], type: [], price: [], discount: 0 });
  const [filterOpen, setFilterOpen] = useState(false);
  const [visible, setVisible] = useState(24);

  const category = params.get('category') || '';
  const search = params.get('search') || '';
  const sort = params.get('sort') || 'default';
  const section = params.get('section') || '';
  const giftSlug = params.get('gift') || '';
  const gift = findGift(giftSlug);

  const categoryName = categories.find((c) => c.slug === category)?.name || (gift ? giftTitle(gift) : undefined);
  const title = search ? `Results for “${search}”` : categoryName || section.replace(/-/g, ' ') || 'All Gifts';

  const base = useMemo(() => {
    const giftEntry = findGift(params.get('gift') || '');
    let list = giftEntry ? productsForGift(products, giftEntry) : products;
    if (category) {
      const catSlug = category.toLowerCase();
      const ids = descendantIds(categories, catSlug);
      const slugs = new Set([catSlug]);
      if (ids) {
        categories.forEach((c) => {
          if (ids.has(c.id)) slugs.add(c.slug.toLowerCase());
        });
      }
      list = list.filter((p) => {
        if (slugs.has('under-299-gifts') && p.price > 0 && p.price <= 299) return true;
        if (ids && (ids.has(p.categoryId) || p.categoryIds?.some((id) => ids.has(id)))) return true;
        const productTags = (p.tags || []).map((tag) => String(tag).trim().toLowerCase());
        const typeSlug = slugify(p.productType || '');
        if (typeSlug && slugs.has(typeSlug)) return true;
        return [...slugs].some((s) => productTags.includes(s) || productTags.includes(`cat-${s}`));
      });
    }
    if (section) {
      const sec = section.toLowerCase();
      const secUnderscore = sec.replace(/-/g, '_');
      list = list.filter((p) =>
        `${p.homepageSection || ''} ${(p.tags || []).join(' ')}`.toLowerCase().includes(secUnderscore) ||
        `${p.homepageSection || ''} ${(p.tags || []).join(' ')}`.toLowerCase().includes(sec)
      );
    }
    if (search) {
      const found = new Set(searchProducts(search).map((p) => p.id));
      const q = search.toLowerCase();
      list = list.filter((p) =>
        found.has(p.id) ||
        [p.title, p.description, p.productType, p.vendor, ...(p.tags || [])].join(' ').toLowerCase().includes(q)
      );
    }
    if (params.get('discount')) {
      const min = Number(params.get('discount'));
      list = list.filter((p) => (p.compareAtPrice ? Math.round((1 - p.price / p.compareAtPrice) * 100) : Number(p.discount || 0)) >= min);
    }
    return list;
  }, [products, categories, category, section, search, params, searchProducts]);

  const options = useMemo(() => {
    const uniq = (values) => [...new Set(values.filter(Boolean))].slice(0, 30).sort();
    return {
      size: uniq(base.flatMap((p) => (p.variants || []).map((v) => v.options?.Size).filter((s) => s && s !== 'Free'))),
      color: uniq(base.map((p) => p.color).filter(Boolean)),
      type: uniq(base.map((p) => p.productType).filter(Boolean)),
    };
  }, [base]);

  const filtered = useMemo(() => {
    let list = base.filter((p) => {
      const sizes = (p.variants || []).map((v) => v.options?.Size);
      if (filters.size.length && !filters.size.some((s) => sizes.includes(s))) return false;
      if (filters.color.length && !filters.color.includes(p.color)) return false;
      if (filters.type.length && !filters.type.includes(p.productType)) return false;
      if (filters.price.length && !filters.price.some((band) => PRICE_BANDS.find((b) => b.label === band)?.test(p))) return false;
      if (filters.discount) {
        const off = p.compareAtPrice ? Math.round((1 - p.price / p.compareAtPrice) * 100) : Number(p.discount || 0);
        if (off < filters.discount) return false;
      }
      return true;
    });

    const off = (p) => (p.compareAtPrice ? Math.round((1 - p.price / p.compareAtPrice) * 100) : Number(p.discount || 0));
    if (sort === 'price_low') list = [...list].sort((a, b) => a.price - b.price);
    if (sort === 'price_high') list = [...list].sort((a, b) => b.price - a.price);
    if (sort === 'name_asc') list = [...list].sort((a, b) => a.title.localeCompare(b.title));
    if (sort === 'discount') list = [...list].sort((a, b) => off(b) - off(a));
    if (sort === 'new') list = [...list].reverse();
    return list;
  }, [base, filters, sort]);

  const toggleFilter = (key, value) => {
    setFilters((prev) => ({
      ...prev,
      [key]: prev[key].includes(value) ? prev[key].filter((v) => v !== value) : [...prev[key], value],
    }));
  };

  const activeChips = [
    ...Object.entries(filters).flatMap(([key, values]) =>
      Array.isArray(values) ? values.map((value) => ({ key, value })) : values ? [{ key, value: `${values}% off` }] : []
    ),
  ];

  const clearAll = () => setFilters({ size: [], color: [], type: [], price: [], discount: 0 });
  const clearParam = (key) => {
    const next = new URLSearchParams(params);
    next.delete(key);
    setParams(next);
  };

  // A plain gift or category link that now has its own landing page moves there.
  const onlyParam = [...params.keys()].length === 1;
  const landing = onlyParam && (gift ? giftPagePath(gift.slug) : category ? categoryPagePath(category) : null);
  if (landing) return <Navigate to={landing} replace />;

  const seoName = categoryName || 'All Gifts';
  const seoPath = category ? `/shop?category=${encodeURIComponent(category)}` : gift ? `/shop?gift=${gift.slug}` : '/shop';

  return (
    <div className="container">
      <Seo
        title={search ? `Search: ${search}` : `Buy ${seoName} Online – Free Delivery ₹500+`}
        description={`Shop ${seoName.toLowerCase()} online at Preeti & You. ${filtered.length ? `${filtered.length} gifts ` : 'Gifts '}including photo frames, polaroids, hampers and jewellery, with free delivery across India on orders of ₹500+.`}
        path={seoPath}
        noindex={Boolean(search || section)}
        schema={[
          filtered.length ? itemListSchema(filtered, seoName) : null,
          breadcrumbSchema([{ name: 'Home', path: '/' }, { name: 'Shop', path: '/shop' }, ...(categoryName ? [{ name: categoryName, path: seoPath }] : [])]),
        ]}
      />
      <BreadcrumbAndTitle
        items={categoryName ? [{ label: categoryName }] : search ? [{ label: 'Search' }] : []}
        title={title}
        subtitle={`${filtered.length} gift${filtered.length === 1 ? '' : 's'} found`}
      />

      <div className="shop-toolbar">
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <button className="btn btn-outline btn-sm filter-mobile-toggle" onClick={() => setFilterOpen((v) => !v)}>
            <SlidersHorizontal size={14} /> Filters
          </button>
          <span className="results">{filtered.length} results</span>
        </div>
        <select className="select" value={sort} onChange={(e) => {
          const next = new URLSearchParams(params);
          if (e.target.value === 'default') next.delete('sort');
          else next.set('sort', e.target.value);
          setParams(next);
        }}>
          {Object.entries(SORTS).map(([key, label]) => <option value={key} key={key}>Sort: {label}</option>)}
        </select>
      </div>

      {(activeChips.length > 0 || category || gift || search || section) && (
        <div className="active-chips">
          {category && <button className="chip" onClick={() => clearParam('category')}>{categoryName || category} <X size={12} /></button>}
          {gift && <button className="chip" onClick={() => clearParam('gift')}>{gift.name} <X size={12} /></button>}
          {gift?.kind === 'recipient' && <Link className="chip chip-link" to={`/build-your-hamper?for=${gift.slug}`}>Build a hamper for {gift.name} →</Link>}
          {search && <button className="chip" onClick={() => clearParam('search')}>“{search}” <X size={12} /></button>}
          {section && <button className="chip" onClick={() => clearParam('section')}>{section} <X size={12} /></button>}
          {activeChips.map(({ key, value }) => (
            <button className="chip" key={`${key}-${value}`} onClick={() => toggleFilter(key, key === 'discount' ? 0 : value)}>{value} <X size={12} /></button>
          ))}
          <button className="btn btn-ghost btn-sm" onClick={() => { clearAll(); setParams(new URLSearchParams()); }}>Clear All</button>
        </div>
      )}

      <div className="shop-layout">
        <aside className={`filter-panel ${filterOpen ? 'open' : ''}`}>
          <div className="filter-head"><h3>Filters</h3><button className="link small" onClick={clearAll}>Clear All</button></div>
          <FilterGroup title="Gift Type" items={options.type} filterKey="type" filters={filters} toggleFilter={toggleFilter} />
          <FilterGroup title="Option / Size" items={options.size} filterKey="size" filters={filters} toggleFilter={toggleFilter} />
          <FilterGroup title="Colour" items={options.color} filterKey="color" filters={filters} toggleFilter={toggleFilter} />
          <div className="filter-group">
            <h4>Budget</h4>
            {PRICE_BANDS.map((band) => (
              <label className="filter-option" key={band.label}>
                <input type="checkbox" checked={filters.price.includes(band.label)} onChange={() => toggleFilter('price', band.label)} />
                {band.label}
              </label>
            ))}
          </div>
          <div className="filter-group">
            <h4>Discount</h4>
            {[10, 20, 30].map((value) => (
              <label className="filter-option" key={value}>
                <input type="radio" name="discount" checked={filters.discount === value} onChange={() => setFilters((prev) => ({ ...prev, discount: value }))} />
                {value}% and above
              </label>
            ))}
            {filters.discount > 0 && <button className="link small" onClick={() => setFilters((prev) => ({ ...prev, discount: 0 }))}>Clear discount</button>}
          </div>
        </aside>

        <div>
          {loading && <div className="spinner" />}
          {!loading && !filtered.length ? (
            <div className="empty-state">
              <SearchIcon size={40} style={{ color: 'var(--amber)' }} />
              <h3 style={{ marginTop: 12 }}>No gifts found here yet</h3>
              <p>Try clearing your filters, or DM ‘GIFT’ on WhatsApp to customize something special.</p>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
                <button className="btn btn-primary" onClick={() => { clearAll(); setParams(new URLSearchParams()); }}>View All Gifts</button>
                <a className="btn btn-outline" href="https://wa.me/917303757736?text=GIFT" target="_blank" rel="noreferrer">Customize on WhatsApp</a>
              </div>
            </div>
          ) : (
            <>
              <ProductGrid products={filtered.slice(0, visible)} />
              {visible < filtered.length && (
                <div className="text-center" style={{ marginTop: 28 }}>
                  <button className="btn btn-outline" onClick={() => setVisible((v) => v + 24)}>Load More</button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
