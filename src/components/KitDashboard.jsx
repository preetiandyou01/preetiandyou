import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, CheckCircle2, Heart, MessageCircle, ShoppingBag } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatPrice } from '../lib/format';
import { JOINEE_KITS } from '../data/joineeKits';
import { ACCOUNT_PATH } from '../lib/companyApi';

const WA_NUMBER = '917303757736';
const MAX_ONLINE = 500; // bigger orders go through a quote

const initials = (name) => String(name || '').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || 'PY';

/** Gift box mock-up with the company and joinee names, shown over the photo if there is one. */
function KitPreview({ kit, product, company, joinee }) {
  const image = product?.images?.[0];
  return (
    <div className={`kit-preview${image ? ' has-photo' : ''}`} style={{ '--kit': kit.accent }}>
      {image ? <img src={image} alt={kit.title} loading="lazy" /> : (
        <div className="kit-box" aria-hidden="true">
          <span className="kit-logo">{initials(company)}</span>
          <span className="kit-ribbon" />
        </div>
      )}
      <div className="kit-tag">
        <b>{company || 'Your company'}</b>
        <span>Welcome aboard, {joinee || 'Joinee name'}</span>
      </div>
    </div>
  );
}

/**
 * Shown on /corporate/new-joinee-kits after a company sends the quote form:
 * the same 5 welcome kits for every company, previewed with its own name.
 */
export default function KitDashboard({ enquiry, reference, token, account, loginError, onReset, initialKits = [], inPortal = false }) {
  const { getProductAsync, addToCart } = useStore();
  const [products, setProducts] = useState({});
  const [joinee, setJoinee] = useState('');
  const [qty, setQty] = useState(() => Math.min(Math.max(Number(enquiry.quantity) || 1, 1), MAX_ONLINE));
  const [picked, setPicked] = useState(initialKits);
  const [saved, setSaved] = useState({ status: 'idle', text: '' });
  const [adding, setAdding] = useState('');
  const company = enquiry.company.trim();
  const first = enquiry.name.trim().split(/\s+/)[0];

  useEffect(() => {
    let live = true;
    Promise.all(JOINEE_KITS.map((k) => getProductAsync(k.handle).then((p) => [k.handle, p]).catch(() => [k.handle, null])))
      .then((pairs) => { if (live) setProducts(Object.fromEntries(pairs)); });
    return () => { live = false; };
  }, [getProductAsync]);

  const kits = useMemo(() => JOINEE_KITS.map((k) => {
    const product = products[k.handle];
    return { ...k, product, price: Number(product?.price) || k.price, variant: product?.variants?.[0] };
  }), [products]);

  const togglePick = (handle) => {
    setSaved({ status: 'idle', text: '' });
    setPicked((list) => (list.includes(handle) ? list.filter((h) => h !== handle) : [...list, handle]));
  };

  const saveShortlist = async () => {
    setSaved({ status: 'saving', text: '' });
    try {
      const res = await fetch('/api/enquiry?action=shortlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ reference, ...(token ? { token } : {}), kits: picked }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not save. Please send it on WhatsApp.');
      setSaved({ status: 'saved', text: `Saved. We will send designs and a final price for ${picked.length === 1 ? 'this kit' : 'these kits'}.` });
    } catch (error) {
      setSaved({ status: 'error', text: error.message });
    }
  };

  const addKit = async (kit) => {
    if (!kit.product || !kit.variant) return;
    setAdding(kit.handle);
    const attributes = [
      { key: 'Company', value: company },
      reference && { key: 'Enquiry', value: `#${reference}` },
      joinee.trim() && { key: 'Joinee name (sample)', value: joinee.trim() },
    ].filter(Boolean);
    try {
      await addToCart(kit.product, kit.variant, qty, attributes);
    } finally {
      setAdding('');
    }
  };

  const pickedNames = kits.filter((k) => picked.includes(k.handle)).map((k) => k.short);
  const waText = [
    `Hi Preeti & You, this is ${enquiry.name} from ${company}${reference ? ` (enquiry #${reference})` : ''}.`,
    pickedNames.length ? `We like: ${pickedNames.join(', ')}.` : 'We would like to discuss the new joinee kits.',
    `Quantity: ${enquiry.quantity}`,
  ].join('\n');
  const wa = `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(waText)}`;

  return (
    <div className="kit-dash" role="region" aria-label={`Welcome kits for ${company}`}>
      <div className="kit-dash-head">
        <div>
          {!inPortal && <p className="kit-dash-ok"><CheckCircle2 size={18} aria-hidden="true" /> Enquiry received{reference ? ` · #${reference}` : ''}</p>}
          <h3>{first ? `${first}, here` : 'Here'} are 5 welcome kits for {company}</h3>
          <p className="kit-dash-sub">
            Each kit carries your company name or logo and the joinee&apos;s name. Try a name below to preview it.
            We will also reply on WhatsApp or email with designs and a quote.
          </p>
        </div>
        <dl className="kit-dash-facts">
          <div><dt>Kits needed</dt><dd>{enquiry.quantity}</dd></div>
          <div><dt>Logo</dt><dd>{enquiry.branding ? 'Yes' : 'No'}</dd></div>
          {enquiry.neededBy && <div><dt>Needed by</dt><dd>{new Date(`${enquiry.neededBy}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</dd></div>}
        </dl>
      </div>

      {!inPortal && account && (
        <p className="kit-login-ok">Your company login is ready ({account.email}). <Link className="link" to={ACCOUNT_PATH}>Open my company account</Link> to see enquiries, invoices and payments any time.</p>
      )}
      {!inPortal && loginError && <p className="kit-login-err">{loginError} <Link className="link" to={ACCOUNT_PATH}>Log in</Link></p>}

      <div className="kit-dash-controls">
        <label><span>Preview a joinee name</span><input className="input" maxLength={30} value={joinee} onChange={(e) => setJoinee(e.target.value)} placeholder="e.g. Aditi" /></label>
        <label><span>Kits per order</span><input className="input" type="number" min="1" max={MAX_ONLINE} value={qty} onChange={(e) => setQty(Math.min(Math.max(Number(e.target.value) || 1, 1), MAX_ONLINE))} /></label>
      </div>

      <ul className="kit-dash-grid">
        {kits.map((kit) => {
          const on = picked.includes(kit.handle);
          return (
            <li key={kit.handle} className={`kit-card${on ? ' is-picked' : ''}`}>
              <KitPreview kit={kit} product={kit.product} company={company} joinee={joinee.trim()} />
              <div className="kit-card-body">
                <span className="kit-tier" style={{ '--kit': kit.accent }}>{kit.tier}</span>
                <h4>{kit.short}</h4>
                <p className="kit-price"><b>{formatPrice(kit.price)}</b> per kit</p>
                <p className="kit-total">{qty} kits · {formatPrice(kit.price * qty)}</p>
                <ul className="kit-items">{kit.items.map((i) => <li key={i}><Check size={13} aria-hidden="true" /> {i}</li>)}</ul>
                <p className="kit-personal">{kit.personalise.join(' · ')}</p>
                <div className="kit-actions">
                  <button type="button" className={`btn btn-sm ${on ? 'btn-primary' : 'btn-outline'}`} aria-pressed={on} onClick={() => togglePick(kit.handle)}>
                    <Heart size={14} fill={on ? 'currentColor' : 'none'} /> {on ? 'Shortlisted' : 'Shortlist'}
                  </button>
                  <button type="button" className="btn btn-sm btn-outline" disabled={!kit.variant || adding === kit.handle} onClick={() => addKit(kit)}>
                    <ShoppingBag size={14} /> {adding === kit.handle ? 'Adding…' : 'Add to bag'}
                  </button>
                </div>
                {kit.product && <Link className="kit-more link" to={`/products/${kit.handle}`}>View details</Link>}
              </div>
            </li>
          );
        })}
      </ul>

      <div className="kit-dash-foot">
        <p>{picked.length ? `${picked.length} kit${picked.length > 1 ? 's' : ''} shortlisted.` : 'Shortlist the kits you like and send them to us.'}</p>
        <div className="kit-dash-btns">
          <button type="button" className="btn btn-primary" disabled={!picked.length || !(token || inPortal || account) || saved.status === 'saving'} onClick={saveShortlist}>
            {saved.status === 'saving' ? 'Sending…' : 'Send my shortlist'}
          </button>
          <a className="btn btn-outline" href={wa} target="_blank" rel="noreferrer"><MessageCircle size={15} /> Discuss on WhatsApp</a>
          {onReset && <button type="button" className="btn btn-ghost btn-sm" onClick={onReset}>Send another enquiry</button>}
        </div>
        {saved.text && <p className={saved.status === 'error' ? 'corp-error' : 'kit-saved'} role="status">{saved.text}</p>}
        <p className="kit-note">Prices are per kit. For more than {MAX_ONLINE} kits, your own items or a different budget, we send a custom quote.</p>
      </div>
    </div>
  );
}
