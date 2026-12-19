import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, ImagePlus, Package, Palette, Pencil, Plus, Sparkles, UserPlus, Wallet, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Seo } from '../lib/seo';
import { artistApi, connectArtist } from '../lib/artistApi';
import { inr, shortDate } from '../lib/adminApi';
import { fileToImageDataUrl } from '../lib/imageFile';
import { Empty, Loading, Notice } from '../components/admin/BizCommon';
import { Breadcrumbs } from '../components/Common';
import { ArtistCrafts, ArtistCta, ArtistFaq, ArtistPerks, ArtistSteps } from '../components/ArtistBlocks';
import '../styles/admin.css';
import '../styles/market.css';
import '../styles/artists.css';
import { ARTIST_PHOTOS } from '../data/artistPhotos';

const REVIEW = {
  pending: ['Approval pending', 'mk-pending'],
  'edit-pending': ['Live · edit pending', 'mk-edit-pending'],
  approved: ['Live', 'mk-approved'],
  rejected: ['Rejected', 'mk-rejected'],
};
const STATUS_LABELS = { new: 'New', packed: 'Packed', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled' };
const EMPTY_PRODUCT = { title: '', description: '', category: '', price: '', compareAtPrice: '', stock: '1', images: [] };

const NEED = ['Your name and a store or brand name', 'Mobile number and city', 'Instagram or portfolio link (if you have one)', 'A UPI ID for payouts'];

function Join({ user, notice, setNotice, onApplied }) {
  return (
    <div className="ar-page">
      <Seo title="Become a Vendor · Sell with Preeti & You" description="Artists and vendors: sell your handmade art, gifts, hampers and products on Preeti & You. Free to join, payouts on UPI." path="/artist" />
      <div className="container"><Breadcrumbs items={[{ label: 'Our Artists', to: '/artists' }, { label: 'Become a Vendor' }]} /></div>

      <header className="container ar-hero">
        <div className="ar-hero-copy">
          <span className="ar-kicker"><Palette size={14} /> Become a Vendor</span>
          <h1>Sell your <em>art or products</em> with us</h1>
          <p>
            Join as an <b>artist</b> if you make sketches, crochet, jewellery, paintings or personalised gifts by hand, or as a{' '}
            <b>vendor</b> if you sell gift items, hampers or products. Send a short form, and once our team approves you,
            upload your products and start selling across India.
          </p>
          <div className="ar-actions">
            {user ? (
              <a className="btn btn-primary btn-lg" href="#mk-apply">Apply now <ArrowRight size={16} /></a>
            ) : (
              <>
                <Link className="btn btn-primary btn-lg" to="/register?redirect=%2Fartist">Create account &amp; apply <ArrowRight size={16} /></Link>
                <Link className="btn ar-btn-ghost btn-lg" to="/login?redirect=%2Fartist">I have an account</Link>
              </>
            )}
          </div>
          <ul className="ar-ticks">
            <li><CheckCircle2 size={15} /> Free to join</li>
            <li><CheckCircle2 size={15} /> Your name on your products</li>
            <li><CheckCircle2 size={15} /> Payouts on UPI</li>
          </ul>
        </div>
        <div className="ar-hero-art" aria-hidden="true">
          <img className="ar-hero-main" src={ARTIST_PHOTOS.studio} alt="" width="560" height="640" />
          <img className="ar-hero-side ar-hero-side-1" src={ARTIST_PHOTOS.sketch} alt="" loading="lazy" />
          <img className="ar-hero-side ar-hero-side-2" src={ARTIST_PHOTOS.jewel} alt="" loading="lazy" />
          <span className="ar-hero-badge"><Sparkles size={16} /> Approval in 2–3 days</span>
        </div>
      </header>

      <ArtistCrafts />
      <ArtistPerks />
      <ArtistSteps />

      <section id="mk-apply" className="container ar-section" aria-labelledby="mk-apply-title">
        <div className="ar-head">
          <span className="ar-eyebrow">Takes 2 minutes</span>
          <h2 id="mk-apply-title">Apply to sell</h2>
        </div>
        <div className="ar-apply">
          <aside className="ar-apply-side">
            <h3>What you need</h3>
            <ul>{NEED.map((n) => <li key={n}><CheckCircle2 size={16} /> {n}</li>)}</ul>
            <p>Questions? <a href="https://wa.me/917303757736?text=Hi%2C%20I%20want%20to%20sell%20my%20art%20on%20Preeti%20%26%20You" target="_blank" rel="noreferrer">Chat with us on WhatsApp</a></p>
            <Link className="mk-more" to="/artists">Meet our artists <ArrowRight size={14} /></Link>
          </aside>
          <div className="ar-apply-main">
            {user ? (
              <>
                <Notice notice={notice} onClose={() => setNotice(null)} />
                <ApplyForm artist={null} onDone={onApplied} setNotice={setNotice} />
              </>
            ) : (
              <div className="biz-card ar-apply-login">
                <span className="ar-apply-icon"><UserPlus size={24} /></span>
                <h3>Log in to apply</h3>
                <p>The vendor form uses your Preeti &amp; You account, so you can track your approval, products and earnings in one place.</p>
                <div className="ar-actions ar-actions-center">
                  <Link className="btn btn-primary" to="/register?redirect=%2Fartist">Create account</Link>
                  <Link className="btn ar-btn-ghost" to="/login?redirect=%2Fartist">Log in</Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      <ArtistFaq />
      <ArtistCta to={user ? '#mk-apply' : '/register?redirect=%2Fartist'} label={user ? 'Apply now' : 'Create account & apply'} />
    </div>
  );
}

function ApplyForm({ artist, onDone, setNotice }) {
  const [form, setForm] = useState({
    name: artist?.name || '', storeName: artist?.storeName || '', phone: artist?.phone || '', city: artist?.city || '',
    instagram: artist?.instagram || '', bio: artist?.bio || '', upiId: artist?.upiId || '', sellerType: artist?.sellerType || 'artist',
  });
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await artistApi('apply', form);
      setNotice({ type: 'success', text: 'Form mil gaya! Approval ke baad aap products add kar paoge.' });
      onDone();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };
  return (
    <form className="biz-card biz-form" onSubmit={submit}>
      <h2>{artist ? 'Form dobara bhejo' : 'Vendor banne ka form'}</h2>
      <p className="biz-muted">2 minute ka form. Approval ke baad aap apne products khud upload kar paoge.</p>
      <fieldset className="mk-seller-type">
        <legend>Aap kaun ho? *</legend>
        {[
          ['artist', 'Artist', 'Haath se banata/banati hoon: sketch, crochet, jewellery, painting, personalised gifts'],
          ['vendor', 'Vendor', 'Products bechta/bechti hoon: gift items, hampers, decor, accessories'],
        ].map(([value, label, hint]) => (
          <label key={value} className={`mk-seller-opt${form.sellerType === value ? ' is-on' : ''}`}>
            <input type="radio" name="sellerType" value={value} checked={form.sellerType === value} onChange={set('sellerType')} />
            <span><b>{label}</b><small>{hint}</small></span>
          </label>
        ))}
      </fieldset>
      <div className="biz-fields">
        <label className="admin-field"><span>Aapka naam *</span><input className="input" required value={form.name} onChange={set('name')} /></label>
        <label className="admin-field"><span>Store / brand naam * (product par dikhega)</span><input className="input" required maxLength={60} value={form.storeName} onChange={set('storeName')} /></label>
        <label className="admin-field"><span>Mobile *</span><input className="input" type="tel" required value={form.phone} onChange={set('phone')} /></label>
        <label className="admin-field"><span>City</span><input className="input" value={form.city} onChange={set('city')} /></label>
        <label className="admin-field biz-wide"><span>Instagram / portfolio link</span><input className="input" value={form.instagram} onChange={set('instagram')} placeholder="@yourpage" /></label>
        <label className="admin-field biz-wide"><span>Apne kaam ke baare mein</span><textarea className="input" rows={3} value={form.bio} onChange={set('bio')} /></label>
        <label className="admin-field biz-wide"><span>UPI ID (payout ke liye)</span><input className="input" value={form.upiId} onChange={set('upiId')} placeholder="name@upi" /></label>
      </div>
      <div className="biz-form-foot"><button className="btn btn-primary" type="submit" disabled={saving}>{saving ? 'Bhej rahe hain…' : 'Submit'}</button></div>
    </form>
  );
}

function ProductForm({ initial, categories, maxImages, onCancel, onSaved }) {
  const [form, setForm] = useState(initial || EMPTY_PRODUCT);
  const [uploading, setUploading] = useState(0);
  const [previews, setPreviews] = useState({}); // uploaded url -> local preview
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const live = initial?.review === 'approved' || initial?.review === 'edit-pending';
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const addPhotos = async (event) => {
    const files = [...event.target.files].slice(0, maxImages - form.images.length);
    event.target.value = '';
    setError('');
    for (const file of files) {
      setUploading((n) => n + 1);
      try {
        if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('Sirf JPG, PNG ya WebP photo chalegi.');
        const dataUrl = await fileToImageDataUrl(file, { maxSize: 1600, quality: 0.85 });
        const { url } = await artistApi('upload', { dataUrl, filename: file.name });
        setPreviews((p) => ({ ...p, [url]: dataUrl }));
        setForm((f) => ({ ...f, images: [...f.images, url].slice(0, maxImages) }));
      } catch (err) {
        setError(err.message);
      } finally {
        setUploading((n) => n - 1);
      }
    }
  };

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const result = await artistApi('products.save', { ...form, id: initial?.id });
      onSaved(result.review);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="biz-card biz-form" onSubmit={save}>
      <div className="biz-card-head">
        <h2>{initial?.id ? 'Product edit karo' : 'Naya product'}</h2>
        <button type="button" className="biz-icon-btn" onClick={onCancel} aria-label="Close"><X size={16} /></button>
      </div>
      {live && (
        <p className="mk-hint">Price aur stock turant update honge. Naam, description, category ya photo badlo to woh approval ke baad live hoga. Tab tak purana version website par rahega.</p>
      )}
      {initial?.review === 'rejected' && initial.note && <p className="mk-hint bad">Reject ki wajah: {initial.note}</p>}
      <div className="biz-fields">
        <label className="admin-field biz-wide"><span>Product naam *</span><input className="input" required maxLength={120} value={form.title} onChange={set('title')} /></label>
        <div className="admin-field biz-wide">
          <span>Category *</span>
          <div className="biz-chips">
            {categories.map((c) => (
              <button key={c.slug} type="button" className={form.category === c.slug ? 'on' : ''} onClick={() => setForm({ ...form, category: c.slug })}>{c.name}</button>
            ))}
          </div>
        </div>
        <label className="admin-field biz-wide"><span>Description * (size, material, personalisation, delivery time)</span><textarea className="input" rows={5} required value={form.description} onChange={set('description')} /></label>
        <label className="admin-field"><span>Selling price ₹ *</span><input className="input" type="number" min="1" step="1" required value={form.price} onChange={set('price')} /></label>
        <label className="admin-field"><span>MRP ₹ (optional, price se zyada)</span><input className="input" type="number" min="1" step="1" value={form.compareAtPrice ?? ''} onChange={set('compareAtPrice')} /></label>
        <label className="admin-field"><span>Stock *</span><input className="input" type="number" min="0" step="1" required value={form.stock} onChange={set('stock')} /></label>
        <div className="admin-field biz-wide">
          <span>Photos * (max {maxImages})</span>
          <div className="mk-photos">
            {form.images.map((src) => (
              <div key={src} className="mk-thumb">
                <img src={previews[src] || src} alt="" />
                <button type="button" aria-label="Remove photo" onClick={() => setForm({ ...form, images: form.images.filter((x) => x !== src) })}><X size={12} /></button>
              </div>
            ))}
            {form.images.length + uploading < maxImages && (
              <label className="mk-add-photo">
                <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={addPhotos} />
                <span><ImagePlus size={18} /><br />{uploading ? 'Uploading…' : 'Photo add'}</span>
              </label>
            )}
          </div>
        </div>
      </div>
      {error && <div className="biz-form-error">{error}</div>}
      <div className="biz-form-foot">
        <button className="btn btn-primary" type="submit" disabled={saving || uploading > 0 || !form.category}>
          {saving ? 'Saving…' : initial?.id ? 'Save' : 'Approval ke liye bhejo'}
        </button>
        <button className="btn btn-ghost" type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

function Products({ categories, maxImages, setNotice }) {
  const [products, setProducts] = useState(null);
  const [filter, setFilter] = useState('all');
  const [editing, setEditing] = useState(null); // null | 'new' | product
  const load = useCallback(async () => {
    try {
      setProducts((await artistApi('products.list')).products);
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
      setProducts([]);
    }
  }, [setNotice]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loading data from the server on mount
    load();
  }, [load]);

  if (editing) {
    const initial = editing === 'new' ? null : {
      ...editing,
      ...(editing.pendingEdit || {}),
      price: String(editing.price),
      compareAtPrice: editing.compareAtPrice != null ? String(editing.compareAtPrice) : '',
      stock: String(editing.stock),
    };
    return (
      <ProductForm
        initial={initial}
        categories={categories}
        maxImages={maxImages}
        onCancel={() => setEditing(null)}
        onSaved={(review) => {
          setEditing(null);
          setNotice({ type: 'success', text: review === 'approved' ? 'Save ho gaya.' : 'Save ho gaya. Approval ke baad live hoga.' });
          load();
        }}
      />
    );
  }

  if (!products) return <Loading />;
  const count = (k) => products.filter((p) => k === 'all' || p.review === k || (k === 'approved' && p.review === 'edit-pending')).length;
  const shown = products.filter((p) => filter === 'all' || p.review === filter || (filter === 'approved' && p.review === 'edit-pending'));
  return (
    <>
      <div className="biz-toolbar">
        <div className="biz-chips">
          {[['all', 'All'], ['pending', 'Pending'], ['approved', 'Live'], ['rejected', 'Rejected']].map(([k, label]) => (
            <button key={k} type="button" className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{label} <span>{count(k)}</span></button>
          ))}
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setEditing('new')}><Plus size={14} /> Product add karo</button>
      </div>
      {shown.length ? (
        <div className="mk-products">
          {shown.map((p) => {
            const [label, cls] = REVIEW[p.review] || REVIEW.pending;
            return (
              <div key={p.id} className="mk-product">
                <div className="mk-product-img">{p.images[0] ? <img src={p.images[0]} alt="" loading="lazy" /> : <Package size={28} />}</div>
                <div className="mk-product-body">
                  <span className={`biz-badge ${cls}`}>{label}</span>
                  <h3>{p.title}</h3>
                  <span className="biz-muted">{inr(p.price)} · Stock {p.stock}</span>
                  {p.review === 'rejected' && p.note && <p className="mk-hint bad">{p.note}</p>}
                  {p.review === 'approved' && p.note && <p className="mk-hint bad">{p.note}</p>}
                  {p.review === 'approved' && p.status === 'ACTIVE' && <Link to={`/products/${p.handle}`} className="biz-muted">Website par dekho →</Link>}
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditing(p)}><Pencil size={13} /> Edit</button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <Empty icon={<Package size={28} />} title="Abhi koi product nahi">“Product add karo” dabao aur pehla product bhejo.</Empty>
      )}
    </>
  );
}

function Earnings({ setNotice }) {
  const [data, setData] = useState(null);
  useEffect(() => {
    artistApi('orders').then(setData).catch((err) => {
      setNotice({ type: 'error', text: err.message });
      setData({ summary: {}, lines: [], payouts: [] });
    });
  }, [setNotice]);
  if (!data) return <Loading />;
  const s = data.summary;
  return (
    <>
      <div className="mk-stats">
        <div className="mk-stat"><span>Total sales</span><b>{inr(s.sales)}</b></div>
        <div className="mk-stat"><span>Commission</span><b>{inr(s.commission)}</b></div>
        <div className="mk-stat"><span>Pending (delivery baaki)</span><b>{inr(s.pending)}</b></div>
        <div className="mk-stat"><span>Payable</span><b>{inr(s.payable)}</b></div>
        <div className="mk-stat"><span>Mil chuka</span><b>{inr(s.paidOut)}</b></div>
        <div className="mk-stat"><span>Balance</span><b>{inr(s.balance)}</b></div>
      </div>
      <div className="biz-card">
        <h2>Orders</h2>
        {data.lines.length ? (
          <div className="biz-table-wrap">
            <table className="biz-table">
              <thead><tr><th>Order</th><th>Date</th><th>Product</th><th>Qty</th><th>Sale</th><th>Commission</th><th>Aapki kamai</th><th>Status</th></tr></thead>
              <tbody>
                {data.lines.map((l, i) => (
                  <tr key={`${l.orderName}-${i}`}>
                    <td>{l.orderName}</td>
                    <td>{shortDate(l.createdAt)}</td>
                    <td>{l.title}{l.variantTitle && ` (${l.variantTitle})`}</td>
                    <td>{l.quantity}</td>
                    <td>{inr(l.sale)}</td>
                    <td>{inr(l.commission)} ({l.rate}%)</td>
                    <td><b>{inr(l.earning)}</b></td>
                    <td>{STATUS_LABELS[l.status] || l.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="biz-muted">Abhi koi paid order nahi hai.</p>}
      </div>
      <div className="biz-card">
        <h2>Payouts</h2>
        {data.payouts.length ? (
          <ul className="biz-list">
            {data.payouts.map((p) => <li key={p.id}>{shortDate(p.date)} · <b>{inr(p.amount)}</b>{p.reference && ` · Ref ${p.reference}`}</li>)}
          </ul>
        ) : <p className="biz-muted">Abhi koi payout nahi hua.</p>}
      </div>
    </>
  );
}

function Profile({ artist, onSaved, setNotice }) {
  const [form, setForm] = useState({ phone: artist.phone, city: artist.city, instagram: artist.instagram, bio: artist.bio, upiId: artist.upiId });
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await artistApi('profile.save', form);
      setNotice({ type: 'success', text: 'Profile save ho gaya.' });
      onSaved();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };
  return (
    <form className="biz-card biz-form" onSubmit={save}>
      <h2>{artist.storeName}</h2>
      <p className="biz-muted">Store naam badalna ho to Preeti &amp; You team ko WhatsApp karo.</p>
      <div className="biz-fields">
        <label className="admin-field"><span>Mobile</span><input className="input" required value={form.phone} onChange={set('phone')} /></label>
        <label className="admin-field"><span>City</span><input className="input" value={form.city} onChange={set('city')} /></label>
        <label className="admin-field biz-wide"><span>Instagram / portfolio</span><input className="input" value={form.instagram} onChange={set('instagram')} /></label>
        <label className="admin-field biz-wide"><span>About</span><textarea className="input" rows={3} value={form.bio} onChange={set('bio')} /></label>
        <label className="admin-field biz-wide"><span>UPI ID (payout)</span><input className="input" value={form.upiId} onChange={set('upiId')} /></label>
      </div>
      <div className="biz-form-foot"><button className="btn btn-primary" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button></div>
    </form>
  );
}

export default function Artist() {
  const { user, loading: storeLoading } = useStore();
  const [state, setState] = useState({ loading: true, me: null, error: null });
  const [tab, setTab] = useState('products');
  const [notice, setNotice] = useState(null);

  const load = useCallback(async () => {
    try {
      const me = await artistApi('me');
      setState({ loading: false, me, error: null });
    } catch (error) {
      setState({ loading: false, me: null, error });
    }
  }, []);

  useEffect(() => {
    if (storeLoading || !user) return;
    // Always (re)connect so the artist session matches the customer who is logged in now.
    connectArtist()
      .then(load)
      .catch((error) => setState({ loading: false, me: null, error }));
  }, [user, storeLoading, load]);

  if (storeLoading) return <div className="mk-page"><Loading /></div>;
  if (!user) return <Join user={null} />;
  if (state.loading) return <div className="mk-page"><Loading /></div>;
  if (state.error) {
    return (
      <div className="mk-page">
        <div className="biz-card">
          <h2>Artist section abhi khul nahi raha</h2>
          <p className="biz-muted">{state.error.message}</p>
          {state.error.code === 'signed_out' && <Link className="btn btn-primary" to="/login?redirect=%2Fartist">Dobara login karo</Link>}
        </div>
      </div>
    );
  }

  const { artist, categories, maxImages } = state.me;
  if (!artist) return <Join user={user} notice={notice} setNotice={setNotice} onApplied={load} />;
  return (
    <div className="mk-page">
      <Seo title="Artist dashboard" noindex />
      <Notice notice={notice} onClose={() => setNotice(null)} />
      {artist?.status === 'pending' && (
        <div className="mk-hero mk-hero-luxe">
          <span className="ar-kicker"><Palette size={14} /> Approval pending</span>
          <h1>Shukriya, <em>{artist.name.split(' ')[0]}</em>!</h1>
          <p>“{artist.storeName}” ka form mil gaya hai. Team 2–3 din mein check karegi, phir aap yahin se products add kar paoge.</p>
          <Link className="mk-more" to="/artists">Tab tak hamare artists dekho <ArrowRight size={14} /></Link>
        </div>
      )}
      {artist?.status === 'rejected' && (
        <>
          <p className="mk-hint bad">Aapka artist form approve nahi hua.{artist.remark && ` Wajah: ${artist.remark}`}</p>
          <ApplyForm artist={artist} onDone={load} setNotice={setNotice} />
        </>
      )}
      {artist?.status === 'suspended' && (
        <p className="mk-hint bad">Aapka artist account abhi band hai aur products website se hata diye gaye hain. Preeti &amp; You team se WhatsApp par baat karo.</p>
      )}
      {artist?.status === 'approved' && (
        <>
          <div className="mk-hero mk-hero-luxe">
            <span className="ar-kicker"><Palette size={14} /> Artist dashboard</span>
            <h1>{artist.storeName}</h1>
            <p>Products add karo, unka status dekho aur apni kamai ka hisaab rakho.</p>
          </div>
          <div className="biz-chips">
            <button type="button" className={tab === 'products' ? 'on' : ''} onClick={() => setTab('products')}><Package size={13} /> My products</button>
            <button type="button" className={tab === 'earnings' ? 'on' : ''} onClick={() => setTab('earnings')}><Wallet size={13} /> Orders &amp; kamai</button>
            <button type="button" className={tab === 'profile' ? 'on' : ''} onClick={() => setTab('profile')}><Palette size={13} /> Profile</button>
          </div>
          {tab === 'products' && <Products categories={categories} maxImages={maxImages} setNotice={setNotice} />}
          {tab === 'earnings' && <Earnings setNotice={setNotice} />}
          {tab === 'profile' && <Profile artist={artist} onSaved={load} setNotice={setNotice} />}
        </>
      )}
    </div>
  );
}
