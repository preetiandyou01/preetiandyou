import { useMemo, useState } from 'react';
import { Camera, ExternalLink, Package, RefreshCw, Save, Search } from 'lucide-react';
import useAdminQuery from './useAdminQuery';
import { Empty, LoadError, Loading, Notice, PanelHead } from './BizCommon';
import { adminApi, inr } from '../../lib/adminApi';
import { customiserFor } from '../../lib/customiser';

const SHOPIFY_ADMIN = 'https://admin.shopify.com/store/y3pxqz-xs';
const FILTERS = [
  ['all', 'All'],
  ['low', 'Low stock'],
  ['out', 'Out of stock'],
  ['draft', 'Hidden (draft)'],
];

function numericId(gid) {
  return String(gid || '').split('/').pop();
}

// Collage builder switch (the "collage-builder" product tag, see src/lib/customiser.js).
function CollageSwitch({ product, onTags, onError }) {
  const on = Boolean(customiserFor(product));
  const [saving, setSaving] = useState(false);
  const toggle = async () => {
    if (!on && !window.confirm(`Turn on the collage builder for “${product.title}”? Buyers will choose frame colour, size and a collage design, then upload photos. Its sizes should be variants like 8x10, 10x14, 12x18.`)) return;
    setSaving(true);
    try {
      const out = await adminApi('products.save', { productId: product.id, customise: { on: !on, tags: product.tags } });
      onTags(product, out.tags || product.tags, !on);
    } catch (err) {
      onError(err);
    } finally {
      setSaving(false);
    }
  };
  return (
    <button type="button" className={`btn btn-sm ${on ? 'btn-primary' : 'btn-ghost'} biz-photo-toggle`} onClick={toggle} disabled={saving} aria-pressed={on}>
      <Camera size={14} /> {saving ? 'Saving…' : on ? 'Collage builder: on' : 'Collage builder: off'}
    </button>
  );
}

function ProductRow({ product, limit, onSaved, onTags, onError }) {
  const [draft, setDraft] = useState({});
  const [saving, setSaving] = useState(false);
  const many = product.variants.length > 1;

  const value = (v, field) => (draft[v.id]?.[field] ?? (field === 'cost' ? (v.cost ?? '') : v[field]));
  const change = (v, field, val) => setDraft((d) => ({ ...d, [v.id]: { ...d[v.id], [field]: val } }));
  const dirty = Object.keys(draft).length > 0;

  const save = async () => {
    setSaving(true);
    try {
      const variants = [];
      for (const v of product.variants) {
        const d = draft[v.id];
        if (!d) continue;
        if (d.stock !== undefined && d.stock !== '' && Number(d.stock) !== v.stock) {
          await adminApi('stock.set', { inventoryItemId: v.inventoryItemId, quantity: Number(d.stock), current: v.tracked ? v.stock : null, tracked: v.tracked });
        }
        const out = { id: v.id };
        if (d.price !== undefined && Number(d.price) !== v.price) out.price = d.price;
        if (d.cost !== undefined && d.cost !== '' && Number(d.cost) !== v.cost) out.cost = d.cost;
        if (Object.keys(out).length > 1) variants.push(out);
      }
      if (variants.length) await adminApi('products.save', { productId: product.id, variants });
      setDraft({});
      onSaved(product, draft);
    } catch (err) {
      onError(err);
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async () => {
    const status = product.status === 'ACTIVE' ? 'DRAFT' : 'ACTIVE';
    if (status === 'DRAFT' && !window.confirm(`Hide “${product.title}” from the website?`)) return;
    setSaving(true);
    try {
      await adminApi('products.save', { productId: product.id, status });
      onSaved(product, null, status);
    } catch (err) {
      onError(err);
    } finally {
      setSaving(false);
    }
  };

  const stockClass = !product.tracked ? '' : product.totalStock <= 0 ? 'out' : product.totalStock <= limit ? 'low' : 'ok';

  return (
    <article className={`biz-product ${product.status === 'DRAFT' ? 'draft' : ''}`}>
      <div className="biz-product-main">
        {product.image ? <img src={product.image} alt="" loading="lazy" /> : <span className="biz-noimg big"><Package size={20} /></span>}
        <div>
          <b>{product.title}</b>
          <span className="biz-muted">
            {product.status === 'DRAFT' ? 'Hidden from website' : 'On website'}
            {product.tags.includes('hamper-item') ? ' · hamper item' : ''}
            {customiserFor(product) ? ' · 📸 collage builder' : ''}
          </span>
          <span className={`biz-stock ${stockClass}`}>
            {!product.tracked ? 'Stock not tracked' : product.totalStock <= 0 ? 'Out of stock' : `${product.totalStock} in stock`}
          </span>
        </div>
      </div>
      <div className="biz-variants">
        {product.variants.map((v) => (
          <div key={v.id} className="biz-variant">
            {many && <span className="biz-variant-name">{v.title}</span>}
            <label><span>Price ₹</span><input className="input biz-num" type="number" min="0" value={value(v, 'price')} onChange={(e) => change(v, 'price', e.target.value)} /></label>
            <label><span>Stock</span><input className="input biz-num" type="number" min="0" placeholder={v.tracked ? '' : 'Not tracked'} value={draft[v.id]?.stock ?? (v.tracked ? v.stock : '')} onChange={(e) => change(v, 'stock', e.target.value)} /></label>
            <label><span>Cost ₹ <small>(for profit)</small></span><input className="input biz-num" type="number" min="0" placeholder="—" value={value(v, 'cost')} onChange={(e) => change(v, 'cost', e.target.value)} /></label>
          </div>
        ))}
      </div>
      <div className="biz-product-actions">
        <button type="button" className="btn btn-primary btn-sm" onClick={save} disabled={!dirty || saving}><Save size={14} /> {saving ? 'Saving…' : 'Save'}</button>
        <button type="button" className="btn btn-outline btn-sm" onClick={toggleStatus} disabled={saving}>{product.status === 'ACTIVE' ? 'Hide' : 'Show on site'}</button>
        <CollageSwitch product={product} onTags={onTags} onError={onError} />
        <a className="btn btn-ghost btn-sm" href={`${SHOPIFY_ADMIN}/products/${numericId(product.id)}`} target="_blank" rel="noreferrer" title="Edit photos and description in Shopify"><ExternalLink size={14} /> Shopify</a>
      </div>
    </article>
  );
}

export default function ProductsPanel({ intent }) {
  const { data, error, loading, reload, setData } = useAdminQuery('products.list');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState(intent?.filter || 'all');
  const [showHamperItems, setShowHamperItems] = useState(false);
  const [notice, setNotice] = useState(null);
  const limit = data?.lowStockLimit ?? 3;

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.products || []).filter((p) => {
      if (!showHamperItems && p.tags.includes('hamper-item')) return false;
      if (q && !p.title.toLowerCase().includes(q)) return false;
      if (filter === 'low') return p.tracked && p.totalStock <= limit && p.status === 'ACTIVE';
      if (filter === 'out') return p.tracked && p.totalStock <= 0;
      if (filter === 'draft') return p.status === 'DRAFT';
      return true;
    });
  }, [data, search, filter, showHamperItems, limit]);

  const onTags = (product, tags, photos) => {
    setData((d) => ({ ...d, products: d.products.map((p) => (p.id === product.id ? { ...p, tags } : p)) }));
    setNotice({ type: 'success', text: photos ? `Collage builder is on for “${product.title}”. The website updates in a minute.` : `Collage builder turned off for “${product.title}”.` });
  };

  const onSaved = (product, draft, status) => {
    setData((d) => ({
      ...d,
      products: d.products.map((p) => {
        if (p.id !== product.id) return p;
        if (status) return { ...p, status };
        const variants = p.variants.map((v) => {
          const c = draft?.[v.id];
          if (!c) return v;
          const stockSet = c.stock !== undefined && c.stock !== '';
          return {
            ...v,
            price: c.price !== undefined ? Number(c.price) : v.price,
            cost: c.cost !== undefined && c.cost !== '' ? Number(c.cost) : v.cost,
            stock: stockSet ? Number(c.stock) : v.stock,
            tracked: stockSet ? true : v.tracked,
          };
        });
        return { ...p, variants, tracked: variants.some((v) => v.tracked), totalStock: variants.reduce((a, v) => a + (v.tracked ? v.stock : 0), 0) };
      }),
    }));
    setNotice({ type: 'success', text: status ? `“${product.title}” is now ${status === 'ACTIVE' ? 'on the website' : 'hidden'}.` : `Saved “${product.title}”. The website updates in a minute.` });
  };

  return (
    <div className="biz-panel">
      <PanelHead title="Products & Stock" hint="Change price, stock and cost price. For new products, photos or descriptions use the Shopify button.">
        <a className="btn btn-outline" href={`${SHOPIFY_ADMIN}/products/new`} target="_blank" rel="noreferrer"><ExternalLink size={15} /> Add product in Shopify</a>
        <button type="button" className="btn btn-outline" onClick={reload} disabled={loading}><RefreshCw size={15} /> Refresh</button>
      </PanelHead>
      <Notice notice={notice} onClose={() => setNotice(null)} />

      <div className="biz-toolbar">
        <div className="biz-search">
          <Search size={15} />
          <input className="input" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search products" />
        </div>
        <div className="biz-chips">
          {FILTERS.map(([key, label]) => (
            <button key={key} type="button" className={filter === key ? 'on' : ''} onClick={() => setFilter(key)}>{label}</button>
          ))}
        </div>
        <label className="social-check"><input type="checkbox" checked={showHamperItems} onChange={(e) => setShowHamperItems(e.target.checked)} /> Show build-your-hamper items</label>
      </div>

      <LoadError error={error} onRetry={reload} />
      {loading && !data && <Loading label="Loading products from Shopify…" />}
      {data && !list.length && <Empty icon={<Package size={22} />} title="No products match">Try another filter or search.</Empty>}
      {data && list.length > 0 && <p className="biz-muted">{list.length} products · {inr(list.reduce((a, p) => a + p.variants.reduce((b, v) => b + (v.tracked && v.cost ? v.cost * Math.max(0, v.stock) : 0), 0), 0))} stock value at cost</p>}

      <div className="biz-products">
        {list.map((p) => (
          <ProductRow key={p.id} product={p} limit={limit} onSaved={onSaved} onTags={onTags} onError={(err) => setNotice({ type: 'error', text: err.message })} />
        ))}
      </div>
    </div>
  );
}
