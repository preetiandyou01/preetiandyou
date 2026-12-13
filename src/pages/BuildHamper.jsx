import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Gift, Minus, Plus, ShoppingBag, Sparkles } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Breadcrumbs } from '../components/Common';
import { Seo, breadcrumbSchema } from '../lib/seo';

// The empty occasion box. Its variants are the occasions (Birthday, Love…).
export const GLOW_BOX_HANDLE = 'build-your-glow-box';
const MAX_ITEMS = 12;

const GROUPS = [
  { slug: 'all', label: 'All' },
  { slug: 'jewellery', label: 'Jewellery' },
  { slug: 'earrings', label: 'Earrings & Jhumka' },
  { slug: 'hair', label: 'Hair' },
  { slug: 'beauty', label: 'Beauty & Cute Stuff' },
  { slug: 'for-him', label: 'For Him' },
  { slug: 'chocolates', label: 'Chocolates' },
  { slug: 'snacks', label: 'Snacks & Treats' },
  { slug: 'home', label: 'Candles & Home' },
  { slug: 'cards', label: 'Cards & Notes' },
];

const inGroup = (product, slug) => slug === 'all' || (product.tags || []).includes(`item-${slug}`);
const money = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const optionLabel = (variant) => Object.values(variant.options || {}).join(' / ');
const isPhone = () => typeof window !== 'undefined' && window.matchMedia?.('(max-width: 900px)').matches;

// On phones the occasion boxes sit in one sideways row. Until the shopper
// touches it, the row glides to the next box every few seconds, so they see
// there is more than one box to choose from.
function useAutoGlide(ref, active) {
  useEffect(() => {
    const row = ref.current;
    if (!row || !active || !isPhone()) return undefined;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    let stopped = false;
    const stop = () => { stopped = true; };
    row.addEventListener('pointerdown', stop, { passive: true });
    row.addEventListener('touchstart', stop, { passive: true });
    row.addEventListener('wheel', stop, { passive: true });
    const timer = setInterval(() => {
      if (stopped || !row.firstElementChild) return;
      const step = row.firstElementChild.getBoundingClientRect().width + 12;
      const atEnd = row.scrollLeft + row.clientWidth >= row.scrollWidth - 4;
      row.scrollTo({ left: atEnd ? 0 : row.scrollLeft + step, behavior: 'smooth' });
    }, 2600);
    return () => {
      clearInterval(timer);
      row.removeEventListener('pointerdown', stop);
      row.removeEventListener('touchstart', stop);
      row.removeEventListener('wheel', stop);
    };
  }, [ref, active]);
}

const hamperCode = () => Math.random().toString(36).slice(2, 6).toUpperCase();

function ItemCard({ product, picked, onAdd, onChange }) {
  const [variantId, setVariantId] = useState(product.variants[0]?.id);
  const variant = product.variants.find((v) => v.id === variantId) || product.variants[0];
  const qty = picked[variant?.id]?.quantity || 0;
  const hasChoice = product.variants.length > 1;
  const optionName = Object.keys(product.options || {})[0];

  return (
    <article className={`bh-item${qty ? ' is-picked' : ''}`}>
      <Link to={`/products/${product.handle}`} className="bh-item-img" target="_blank" rel="noreferrer">
        <img src={variant?.image || product.images[0]} alt={product.title} loading="lazy" />
        {qty > 0 && <span className="bh-item-badge"><Check size={13} /> {qty}</span>}
      </Link>
      <div className="bh-item-body">
        <h3>{product.title}</h3>
        {hasChoice && (
          <select className="input bh-item-select" value={variant.id} onChange={(e) => setVariantId(e.target.value)} aria-label={`${optionName} for ${product.title}`}>
            {product.variants.map((v) => <option key={v.id} value={v.id}>{optionLabel(v)}</option>)}
          </select>
        )}
        <div className="bh-item-foot">
          <b>{money(variant?.price || product.price)}</b>
          {qty ? (
            <div className="qty-control bh-qty">
              <button onClick={() => onChange(variant, qty - 1)} aria-label={`Remove one ${product.title}`}><Minus size={13} /></button>
              <span>{qty}</span>
              <button onClick={() => onChange(variant, qty + 1)} aria-label={`Add one more ${product.title}`}><Plus size={13} /></button>
            </div>
          ) : (
            <button className="btn btn-outline btn-sm" disabled={!variant?.available} onClick={() => onAdd(product, variant)}>
              <Plus size={14} /> Add
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export default function BuildHamper() {
  const { getProduct, hamperItems, loading, addHamperToCart, toast } = useStore();
  const navigate = useNavigate();
  const box = getProduct(GLOW_BOX_HANDLE);
  const occasions = box?.variants || [];

  const [occasionId, setOccasionId] = useState(null);
  const [group, setGroup] = useState('all');
  const [picked, setPicked] = useState({});
  const [adding, setAdding] = useState(false);
  const occasionRow = useRef(null);
  useAutoGlide(occasionRow, occasions.length > 1 && !occasionId);

  const occasion = occasions.find((v) => v.id === occasionId);
  const items = useMemo(
    () => hamperItems.filter((p) => inGroup(p, group)).sort((a, b) => a.price - b.price),
    [hamperItems, group]
  );
  const pickedList = Object.values(picked);
  const count = pickedList.reduce((n, e) => n + e.quantity, 0);
  const itemsTotal = pickedList.reduce((n, e) => n + e.variant.price * e.quantity, 0);
  const total = itemsTotal + (occasion?.price || 0);

  const setQty = (product, variant, quantity) => {
    setPicked((prev) => {
      const next = { ...prev };
      if (quantity <= 0) delete next[variant.id];
      else next[variant.id] = { product, variant, quantity };
      return next;
    });
  };
  const add = (product, variant) => {
    if (count >= MAX_ITEMS) {
      toast(`One box fits up to ${MAX_ITEMS} gifts`, 'error');
      return;
    }
    setQty(product, variant, 1);
  };
  const change = (product) => (variant, quantity) => {
    if (quantity > (picked[variant.id]?.quantity || 0) && count >= MAX_ITEMS) {
      toast(`One box fits up to ${MAX_ITEMS} gifts`, 'error');
      return;
    }
    setQty(product, variant, quantity);
  };

  const addToBag = async () => {
    if (!occasion || !count) return;
    setAdding(true);
    const label = `Hamper ${hamperCode()} · ${optionLabel(occasion)} box`;
    const ok = await addHamperToCart(
      [{ product: box, variant: occasion, quantity: 1 }, ...pickedList],
      label
    );
    setAdding(false);
    if (ok) navigate('/cart');
  };

  return (
    <div className="container bh-page">
      <Seo
        title="Build Your Own Gift Hamper"
        description="Make your own gift hamper: pick a Birthday, Love, Sorry or Christmas box with fairy lights, then fill it with jewellery, jhumkas, hair accessories, beauty, chocolates and cards. Free delivery across India."
        path="/build-your-hamper"
        schema={breadcrumbSchema([{ name: 'Home', path: '/' }, { name: 'Build Your Hamper', path: '/build-your-hamper' }])}
      />
      <Breadcrumbs items={[{ label: 'Build Your Hamper' }]} />

      <header className="bh-hero">
        <span className="bh-kicker"><Sparkles size={14} /> Make it yourself</span>
        <h1>Build Your Own Hamper</h1>
        <p>Choose a box for the occasion, fill it with the gifts you like, and we pack everything together with lights, a ribbon and your message.</p>
        <ol className="bh-steps" aria-label="Steps">
          <li className={occasion ? 'done' : 'active'}><span>1</span> Choose the box</li>
          <li className={count ? 'done' : occasion ? 'active' : ''}><span>2</span> Add gifts</li>
          <li className={occasion && count ? 'active' : ''}><span>3</span> Add to bag</li>
        </ol>
      </header>

      <section className="bh-section" aria-labelledby="bh-step1">
        <h2 id="bh-step1"><span className="bh-num">1</span> Choose your occasion box</h2>
        <p className="text-muted small">Every box comes with warm fairy lights, a theme sticker, a satin ribbon, crinkle filler and a message card.</p>
        {loading && !box ? (
          <p className="text-muted">Loading boxes…</p>
        ) : !occasions.length ? (
          <p className="text-muted">Boxes are not available right now. Please message us on WhatsApp.</p>
        ) : (
          <>
          <p className="bh-swipe-hint">Swipe to see all {occasions.length} boxes →</p>
          <div className="bh-occasions" ref={occasionRow}>
            {occasions.map((v) => (
              <button
                key={v.id}
                type="button"
                className={`bh-occasion${v.id === occasionId ? ' is-active' : ''}`}
                onClick={() => {
                  const first = !occasionId;
                  setOccasionId(v.id);
                  if (first) requestAnimationFrame(() => document.getElementById('bh-step2')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
                }}
                aria-pressed={v.id === occasionId}
                disabled={!v.available}
              >
                <img src={v.image || box.images[0]} alt={`${optionLabel(v)} box`} loading="lazy" />
                <span className="bh-occasion-name">{optionLabel(v)}</span>
                <span className="bh-occasion-price">{money(v.price)}</span>
                {v.id === occasionId && <span className="bh-occasion-tick"><Check size={16} /></span>}
              </button>
            ))}
          </div>
          </>
        )}
      </section>

      <div className="bh-layout">
        <section className={`bh-section${occasion ? '' : ' is-locked'}`} aria-labelledby="bh-step2">
          <h2 id="bh-step2"><span className="bh-num">2</span> Add gifts to your box</h2>
          {!occasion && <p className="bh-locked-note">Choose a box above first.</p>}
          <div className="bh-tabs" role="tablist">
            {GROUPS.map((g) => (
              <button key={g.slug} role="tab" aria-selected={group === g.slug} className={`bh-tab${group === g.slug ? ' is-active' : ''}`} onClick={() => setGroup(g.slug)}>
                {g.label}
              </button>
            ))}
          </div>
          {loading && !hamperItems.length ? (
            <p className="text-muted">Loading gifts…</p>
          ) : (
            <div className="bh-grid">
              {items.map((p) => (
                <ItemCard key={p.id} product={p} picked={picked} onAdd={add} onChange={change(p)} />
              ))}
            </div>
          )}
        </section>

        <aside className="card bh-summary" aria-label="Your hamper">
          <h3><Gift size={17} /> Your hamper</h3>
          <div className="summary-row">
            <span>{occasion ? `${optionLabel(occasion)} box` : 'No box chosen yet'}</span>
            <b>{occasion ? money(occasion.price) : '—'}</b>
          </div>
          {pickedList.length > 0 ? (
            <ul className="bh-summary-list">
              {pickedList.map((e) => (
                <li key={e.variant.id}>
                  <span>
                    {e.product.title}
                    {e.product.variants.length > 1 && <small> ({optionLabel(e.variant)})</small>}
                    {e.quantity > 1 && <small> × {e.quantity}</small>}
                  </span>
                  <b>{money(e.variant.price * e.quantity)}</b>
                </li>
              ))}
            </ul>
          ) : (
            <p className="small text-muted">No gifts added yet.</p>
          )}
          <div className="small text-muted">{count} of {MAX_ITEMS} gifts</div>
          <div className="summary-row total"><span>Total</span><span key={count} className={count ? 'bh-pop' : undefined}>{money(total)}</span></div>
          <button className="btn btn-primary btn-block" disabled={!occasion || !count || adding} onClick={addToBag}>
            <ShoppingBag size={15} /> {adding ? 'Adding…' : 'Add hamper to bag'}
          </button>
          {(!occasion || !count) && (
            <p className="small text-muted" style={{ marginTop: 8 }}>
              {!occasion ? 'Step 1: choose a box.' : 'Step 2: add at least one gift.'}
            </p>
          )}
          <p className="small text-muted" style={{ marginTop: 8 }}>Free delivery. Share your message for the card on WhatsApp after ordering.</p>
        </aside>
      </div>
    </div>
  );
}
