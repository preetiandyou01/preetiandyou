import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Briefcase, Candy, Check, Cookie, Crown, Flame, Flower2, Gem, Gift, Heart, Mail, MessageCircle, Minus, Palette,
  PawPrint, Plus, Search, ShoppingBag, Sparkles, SprayCan, Truck, Watch, X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Breadcrumbs } from '../components/Common';
import { Seo, breadcrumbSchema } from '../lib/seo';
import { RECIPIENTS, hamperItemsFor } from '../data/giftFinder';
import { GLOW_BOX_HANDLE, isBox } from '../data/hamperBoxes';
import WishHamper from '../components/WishHamper';
import RecentWork from '../components/RecentWork';

export { GLOW_BOX_HANDLE };

const BOX_RANGES = [
  { slug: 'all', label: 'All boxes', test: () => true },
  { slug: 'u400', label: 'Under ₹400', test: (p) => p < 400 },
  { slug: '400-500', label: '₹400–499', test: (p) => p >= 400 && p < 500 },
  { slug: 'o500', label: '₹500 & above', test: (p) => p >= 500 },
];
const MAX_ITEMS = 12;
const PAGE = 24;

// Each group matches the Shopify tag item-<slug>. Groups with no items are hidden.
const GROUPS = [
  { slug: 'all', label: 'All gifts', icon: Sparkles },
  { slug: 'chocolates', label: 'Chocolates', icon: Candy },
  { slug: 'fragrance', label: 'Perfumes', icon: SprayCan },
  { slug: 'beauty', label: 'Beauty & Care', icon: Palette },
  { slug: 'flowers', label: 'Flowers', icon: Flower2 },
  { slug: 'soft-toys', label: 'Soft Toys', icon: PawPrint },
  { slug: 'jewellery', label: 'Jewellery', icon: Gem },
  { slug: 'earrings', label: 'Earrings & Jhumka', icon: Gem },
  { slug: 'hair', label: 'Hair', icon: Crown },
  { slug: 'bags', label: 'Bags', icon: Briefcase },
  { slug: 'for-him', label: 'For Him', icon: Watch },
  { slug: 'snacks', label: 'Snacks & Treats', icon: Cookie },
  { slug: 'home', label: 'Lamps, Candles & Home', icon: Flame },
  { slug: 'cards', label: 'Cards & Notes', icon: Mail },
];

const PRICES = [
  { slug: 'any', label: 'Any price', test: () => true },
  { slug: 'u300', label: 'Under ₹300', test: (p) => p < 300 },
  { slug: '300-700', label: '₹300–700', test: (p) => p >= 300 && p <= 700 },
  { slug: 'o700', label: 'Above ₹700', test: (p) => p > 700 },
];

const inGroup = (product, slug) => slug === 'all' || (product.tags || []).includes(`item-${slug}`);
const groupOf = (product) => GROUPS.find((g) => g.slug !== 'all' && inGroup(product, g.slug)) || GROUPS[0];
const sizeOf = (product) => /Size:\s*([^.<\n]+)/i.exec(product.description || '')?.[1]?.trim() || '';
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
  const image = variant?.image || product.images?.[0];
  const group = groupOf(product);
  const Icon = group.icon;
  const size = sizeOf(product);

  return (
    <article className={`bh-item${qty ? ' is-picked' : ''}`}>
      <Link to={`/products/${product.handle}`} className="bh-item-img" target="_blank" rel="noreferrer">
        {image ? (
          <img src={image} alt={product.title} loading="lazy" />
        ) : (
          <span className={`bh-ph bh-ph-${group.slug}`} aria-hidden="true">
            <Icon size={34} strokeWidth={1.4} />
            <small>Photo on WhatsApp</small>
          </span>
        )}
        {qty > 0 && <span className="bh-item-badge"><Check size={13} /> {qty}</span>}
      </Link>
      <div className="bh-item-body">
        <h3>{product.title}</h3>
        {size && <span className="bh-item-size">{size}</span>}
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
            <button className="btn btn-outline btn-sm bh-add" disabled={!variant?.available} onClick={() => onAdd(product, variant)}>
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
  const [params, setParams] = useSearchParams();
  const shopMode = params.get('mode') === 'shop';
  const setMode = (shop) => {
    const next = new URLSearchParams(params);
    if (shop) next.set('mode', 'shop'); else next.delete('mode');
    setParams(next, { replace: true });
  };
  const recipient = RECIPIENTS.find((r) => r.slug === params.get('for')) || null;
  const glow = getProduct(GLOW_BOX_HANDLE);
  // Every box: glow box occasions plus plain gifting boxes, cheapest first.
  const boxes = useMemo(() => [
    ...(glow?.variants || []).map((v) => ({
      id: v.id, product: glow, variant: v, name: `${optionLabel(v)} Glow Box`, note: 'Fairy lights, sticker, ribbon & card',
      price: v.price, image: v.image || glow.images?.[0], available: v.available,
    })),
    ...hamperItems.filter((p) => isBox(p) && p.variants?.[0]).map((p) => ({
      id: p.variants[0].id, product: p, variant: p.variants[0], name: p.title, note: sizeOf(p),
      price: p.variants[0].price ?? p.price, image: p.images?.[0], available: p.variants[0].available,
    })),
  ].sort((a, b) => a.price - b.price), [glow, hamperItems]);
  const gifts = useMemo(() => hamperItems.filter((p) => !isBox(p)), [hamperItems]);

  const [occasionId, setOccasionId] = useState(null);
  const [boxRange, setBoxRange] = useState('all');
  const [group, setGroup] = useState('all');
  const [price, setPrice] = useState('any');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('best');
  const [shown, setShown] = useState(PAGE);
  const [picked, setPicked] = useState({});
  const [adding, setAdding] = useState(false);
  const occasionRow = useRef(null);
  const ranges = BOX_RANGES.map((r) => ({ ...r, count: boxes.filter((b) => r.test(b.price)).length })).filter((r) => r.count > 0);
  const shownBoxes = boxes.filter((b) => (BOX_RANGES.find((r) => r.slug === boxRange) || BOX_RANGES[0]).test(b.price));
  useAutoGlide(occasionRow, shownBoxes.length > 1 && !occasionId);

  const occasion = boxes.find((b) => b.id === occasionId);
  // Gifts that suit the chosen person (all gifts when nobody is chosen).
  const forWho = useMemo(() => hamperItemsFor(gifts, recipient), [gifts, recipient]);
  const groups = useMemo(
    () => GROUPS.map((g) => ({ ...g, count: forWho.filter((p) => inGroup(p, g.slug)).length })).filter((g) => g.count > 0),
    [forWho]
  );
  const items = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const priceTest = PRICES.find((p) => p.slug === price)?.test || (() => true);
    const list = forWho
      .filter((p) => inGroup(p, group) && priceTest(p.price))
      .filter((p) => words.every((w) => p.title.toLowerCase().includes(w)));
    // Best match keeps the recipient's order (their favourite gift types first).
    if (sort === 'best' && recipient) return list;
    return [...list].sort((a, b) => (sort === 'high' ? b.price - a.price : a.price - b.price));
  }, [forWho, recipient, group, price, query, sort]);
  const chooseRecipient = (slug) => {
    const next = new URLSearchParams(params);
    if (!slug || slug === recipient?.slug) next.delete('for');
    else next.set('for', slug);
    setParams(next, { replace: true });
    setGroup('all');
    setShown(PAGE);
  };
  const pickedList = Object.values(picked);
  const count = pickedList.reduce((n, e) => n + e.quantity, 0);
  const itemsTotal = pickedList.reduce((n, e) => n + e.variant.price * e.quantity, 0);
  const total = itemsTotal + (occasion?.price || 0);

  // Any change to the filters starts the list again from the top.
  const filter = (set) => (value) => { set(value); setShown(PAGE); };

  const setQty = (product, variant, quantity) => {
    setPicked((prev) => {
      const next = { ...prev };
      if (quantity <= 0) delete next[variant.id];
      else next[variant.id] = { product, variant, quantity };
      return next;
    });
  };
  const add = (product, variant) => {
    if (!occasion) {
      toast('First choose a box', 'error');
      document.getElementById('bh-step1')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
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
    const label = `Hamper ${hamperCode()} · ${occasion.name}`;
    const ok = await addHamperToCart(
      [{ product: occasion.product, variant: occasion.variant, quantity: 1 }, ...pickedList],
      label
    );
    setAdding(false);
    if (ok) navigate('/cart');
  };

  const giftCount = gifts.length;

  return (
    <div className="container bh-page">
      <Seo
        title="Build Your Own Gift Hamper"
        description="Make your own gift hamper: tick the gifts you want (chocolates from ₹100 to ₹1,500, personalised mugs, crochet bouquets, sunset lamps and more), tell us your budget and we put it together. Final details on WhatsApp. Free delivery across India on orders of ₹500+."
        path="/build-your-hamper"
        schema={breadcrumbSchema([{ name: 'Home', path: '/' }, { name: 'Build Your Hamper', path: '/build-your-hamper' }])}
      />
      <Breadcrumbs items={[{ label: 'Build Your Hamper' }]} />

      <header className="bh-hero">
        <div className="bh-hero-copy">
          <span className="bh-kicker"><Sparkles size={14} /> Make it yourself</span>
          <h1>Build Your Own <em>Hamper</em></h1>
          <p>Tick the gifts you want, tell us your budget, and we put together the best hamper for it. Photos, final price and details on WhatsApp.</p>
          <ul className="bh-perks">
            <li><Gift size={15} /> 30+ gift ideas, chocolates ₹100 – ₹1,500</li>
            <li><Truck size={15} /> Free delivery on orders of ₹500+</li>
            <li><MessageCircle size={15} /> Final details on WhatsApp</li>
          </ul>
        </div>
        {shopMode ? (
          <ol className="bh-steps" aria-label="Steps">
            <li className={occasion ? 'done' : 'active'}><span>{occasion ? <Check size={13} /> : 1}</span> Choose the box</li>
            <li className={count ? 'done' : occasion ? 'active' : ''}><span>{count ? <Check size={13} /> : 2}</span> Add gifts</li>
            <li className={occasion && count ? 'active' : ''}><span>3</span> Add to bag</li>
          </ol>
        ) : (
          <ol className="bh-steps" aria-label="Steps">
            <li className="active"><span>1</span> Tick gifts</li>
            <li><span>2</span> Your budget</li>
            <li><span>3</span> WhatsApp</li>
          </ol>
        )}
      </header>

      <div className="wh-modes" role="tablist" aria-label="How do you want to make it?">
        <button type="button" role="tab" aria-selected={!shopMode} className={`wh-mode${shopMode ? '' : ' is-active'}`} onClick={() => setMode(false)}>
          <b><Sparkles size={16} aria-hidden="true" /> Easy way</b>
          <small>Tick gifts + budget, we suggest on WhatsApp</small>
        </button>
        <button type="button" role="tab" aria-selected={shopMode} className={`wh-mode${shopMode ? ' is-active' : ''}`} onClick={() => setMode(true)}>
          <b><ShoppingBag size={16} aria-hidden="true" /> Pick from our shop</b>
          <small>{giftCount > 0 ? `${giftCount}+ ready gifts, ` : ''}add to bag and pay</small>
        </button>
      </div>

      {!shopMode ? <WishHamper key={recipient?.slug || 'all'} recipient={recipient} /> : (<>

      <section className="bh-section" aria-labelledby="bh-step1">
        <h2 id="bh-step1"><span className="bh-num">1</span> Choose your box</h2>
        <p className="text-muted small">Pick a box in your colour and budget. Every box is a rigid magnetic gift box with a satin bow. Photo and name boxes are personalised for you.</p>
        {loading && !boxes.length ? (
          <p className="text-muted">Loading boxes…</p>
        ) : !boxes.length ? (
          <p className="text-muted">Boxes are not available right now. Please message us on WhatsApp.</p>
        ) : (
          <>
          <div className="bh-chips bh-box-ranges" role="group" aria-label="Box price">
            {ranges.map((r) => (
              <button key={r.slug} type="button" className={`bh-chip${boxRange === r.slug ? ' is-active' : ''}`} aria-pressed={boxRange === r.slug} onClick={() => setBoxRange(r.slug)}>
                {r.label} <small>{r.count}</small>
              </button>
            ))}
          </div>
          <div className="bh-occasions" ref={occasionRow}>
            {shownBoxes.map((v) => (
              <button
                key={v.id}
                type="button"
                className={`bh-occasion${v.id === occasionId ? ' is-active' : ''}`}
                onClick={() => {
                  const first = !occasionId;
                  setOccasionId(v.id);
                  if (first) requestAnimationFrame(() => document.getElementById('bh-for-title')?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
                }}
                aria-pressed={v.id === occasionId}
                disabled={!v.available}
              >
                {v.image ? <img src={v.image} alt={v.name} loading="lazy" /> : <span className="bh-box-ph" aria-hidden="true"><Gift size={38} strokeWidth={1.3} /><small>Photo on WhatsApp</small></span>}
                <span className="bh-occasion-name">{v.name}</span>
                {v.note && <span className="bh-occasion-note">{v.note}</span>}
                <span className="bh-occasion-price">{money(v.price)}</span>
                {v.id === occasionId && <span className="bh-occasion-tick"><Check size={16} /></span>}
              </button>
            ))}
          </div>
          </>
        )}

        <div className="bh-for" role="group" aria-labelledby="bh-for-title">
          <h3 id="bh-for-title"><Heart size={16} /> Who is it for? <small>Optional. We show the gifts that suit them.</small></h3>
          <div className="bh-for-row">
            <button type="button" className={`bh-for-chip${recipient ? '' : ' is-active'}`} aria-pressed={!recipient} onClick={() => chooseRecipient(null)}>Anyone</button>
            {RECIPIENTS.map((r) => (
              <button key={r.slug} type="button" className={`bh-for-chip${recipient?.slug === r.slug ? ' is-active' : ''}`} aria-pressed={recipient?.slug === r.slug} onClick={() => chooseRecipient(r.slug)}>{r.name}</button>
            ))}
          </div>
        </div>
      </section>

      <div className="bh-layout">
        <section className={`bh-section${occasion ? '' : ' is-waiting'}`} aria-labelledby="bh-step2">
          <h2 id="bh-step2"><span className="bh-num">2</span> Add gifts to your box</h2>
          {!occasion && <p className="bh-locked-note">Choose a box above first. You can still look around.</p>}
          {recipient && (
            <p className="bh-for-note">Showing gifts for <b>{recipient.name}</b> · <button type="button" onClick={() => chooseRecipient(null)}>Show all gifts</button></p>
          )}

          <div className="bh-tabs" role="tablist" aria-label="Gift type">
            {groups.map((g) => {
              const Icon = g.icon;
              return (
                <button key={g.slug} role="tab" aria-selected={group === g.slug} className={`bh-tab${group === g.slug ? ' is-active' : ''}`} onClick={() => filter(setGroup)(g.slug)}>
                  <Icon size={15} /> {g.label} <small>{g.count}</small>
                </button>
              );
            })}
          </div>

          <div className="bh-tools">
            <label className="bh-search">
              <Search size={16} />
              <input type="search" value={query} onChange={(e) => filter(setQuery)(e.target.value)} placeholder="Search gifts, e.g. Ferrero, rose, perfume" aria-label="Search gifts" />
              {query && <button type="button" onClick={() => filter(setQuery)('')} aria-label="Clear search"><X size={14} /></button>}
            </label>
            <div className="bh-chips" role="group" aria-label="Price">
              {PRICES.map((p) => (
                <button key={p.slug} type="button" className={`bh-chip${price === p.slug ? ' is-active' : ''}`} aria-pressed={price === p.slug} onClick={() => filter(setPrice)(p.slug)}>{p.label}</button>
              ))}
            </div>
            <select className="input bh-sort" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort gifts">
              <option value="best">{recipient ? 'Best match' : 'Recommended'}</option>
              <option value="low">Price: low to high</option>
              <option value="high">Price: high to low</option>
            </select>
          </div>

          {loading && !hamperItems.length ? (
            <p className="text-muted">Loading gifts…</p>
          ) : !items.length ? (
            <div className="bh-empty">
              <p>No gifts match this. Try another type or price.</p>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => { setGroup('all'); setPrice('any'); setQuery(''); setShown(PAGE); }}>Show all gifts</button>
            </div>
          ) : (
            <>
              <p className="bh-result small text-muted">{items.length} gifts{recipient ? ` for ${recipient.name}` : ''}</p>
              <div className="bh-grid">
                {items.slice(0, shown).map((p) => (
                  <ItemCard key={p.id} product={p} picked={picked} onAdd={add} onChange={change(p)} />
                ))}
              </div>
              {items.length > shown && (
                <div className="bh-more">
                  <button type="button" className="btn btn-outline" onClick={() => setShown((n) => n + PAGE)}>
                    Show more gifts ({items.length - shown} left)
                  </button>
                </div>
              )}
            </>
          )}
        </section>

        <aside className="card bh-summary" aria-label="Your hamper">
          <h3><Gift size={17} /> Your hamper</h3>
          <div className="summary-row bh-summary-box">
            <span>{occasion ? occasion.name : 'No box chosen yet'}</span>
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
                  <button type="button" className="bh-summary-x" onClick={() => setQty(e.product, e.variant, 0)} aria-label={`Remove ${e.product.title}`}><X size={13} /></button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="small text-muted bh-summary-empty">No gifts added yet.</p>
          )}
          <div className="bh-meter" aria-hidden="true"><span style={{ width: `${(count / MAX_ITEMS) * 100}%` }} /></div>
          <div className="small text-muted bh-meter-label">{count} of {MAX_ITEMS} gifts in the box</div>
          <div className="summary-row total"><span>Total</span><span key={count} className={count ? 'bh-pop' : undefined}>{money(total)}</span></div>
          <button className="btn btn-primary btn-block" disabled={!occasion || !count || adding} onClick={addToBag}>
            <ShoppingBag size={15} /> {adding ? 'Adding…' : 'Add hamper to bag'}
          </button>
          {(!occasion || !count) && (
            <p className="small text-muted bh-summary-hint">
              {!occasion ? 'Step 1: choose a box.' : 'Step 2: add at least one gift.'}
            </p>
          )}
          <p className="small text-muted bh-summary-note">Free delivery on orders of ₹500+. Share your message for the card on WhatsApp after ordering.</p>
        </aside>
      </div>
      </>)}

      <section className="bh-section bh-real"><RecentWork compact set="hampers" /></section>
    </div>
  );
}
