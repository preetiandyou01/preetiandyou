import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Building2, Gift, MessageCircle, Send } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Breadcrumbs } from '../components/Common';
import { ProductGrid } from '../components/ProductCard';
import { Seo, SITE, breadcrumbSchema, faqSchema } from '../lib/seo';
import { corporateServiceSchema } from '../lib/structuredData';
import { PAGE_BY_PATH, productsForLanding } from '../data/landingPages';
import { KITS_PAGE, KIT_TYPE_OPTIONS, BUDGET_OPTIONS } from '../data/corporate';
import { Faqs } from './GiftLanding';
import KitDashboard from '../components/KitDashboard';
import { ACCOUNT_PATH } from '../lib/companyApi';

const WA_NUMBER = '917303757736';
const today = () => new Date().toISOString().slice(0, 10);
const SAVED_KEY = 'pay_kit_enquiry';
const EMPTY = { company: '', name: '', email: '', phone: '', city: '', kitType: 'new-joinee', quantity: '', budget: '', neededBy: '', branding: true, message: '', website: '', makeLogin: true, password: '' };

function whatsappText(f) {
  const kit = KIT_TYPE_OPTIONS.find(([k]) => k === f.kitType)?.[1] || 'gift kits';
  const budget = BUDGET_OPTIONS.find(([k]) => k === f.budget)?.[1];
  return [
    `Hi Preeti & You, I'd like a quote for ${kit.toLowerCase()}.`,
    f.company && `Company: ${f.company}`,
    f.quantity && `Quantity: ${f.quantity}`,
    budget && `Budget: ${budget}`,
    f.neededBy && `Needed by: ${f.neededBy}`,
    f.city && `City: ${f.city}`,
    `Logo: ${f.branding ? 'yes' : 'no'}`,
    f.message,
  ].filter(Boolean).join('\n');
}

// The dashboard survives a page refresh in this tab (no personal data kept beyond the tab).
const loadSent = () => {
  try {
    const saved = JSON.parse(sessionStorage.getItem(SAVED_KEY) || 'null');
    return saved?.form?.company ? saved : null;
  } catch {
    return null;
  }
};

function EnquiryForm() {
  const [sent] = useState(loadSent);
  const [form, setForm] = useState(sent?.form || EMPTY);
  const [state, setState] = useState(sent ? { status: 'sent', error: '', reference: sent.reference, token: sent.token, account: sent.account } : { status: 'idle', error: '', reference: '' });
  const started = useRef(0);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const wa = `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(whatsappText(form))}`;

  const submit = async (event) => {
    event.preventDefault();
    setState({ status: 'sending', error: '', reference: '' });
    try {
      const res = await fetch('/api/enquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ ...form, password: form.makeLogin ? form.password : '', page: KITS_PAGE.path, elapsedMs: started.current ? Date.now() - started.current : 0 }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not send right now. Please message us on WhatsApp.');
      const next = { status: 'sent', error: '', reference: data.reference || '', token: data.token || '', account: data.account || null, loginError: data.loginError || '' };
      // Never keep the password in the browser.
      try { sessionStorage.setItem(SAVED_KEY, JSON.stringify({ form: { ...form, website: '', password: '' }, reference: next.reference, token: next.token, account: next.account })); } catch { /* private mode */ }
      setState(next);
    } catch (error) {
      setState({ status: 'error', error: error.message, reference: '' });
    }
  };

  if (state.status === 'sent') {
    const reset = () => {
      try { sessionStorage.removeItem(SAVED_KEY); } catch { /* ignore */ }
      started.current = 0;
      setForm(EMPTY);
      setState({ status: 'idle', error: '', reference: '' });
    };
    return <KitDashboard enquiry={form} reference={state.reference} token={state.token} account={state.account} loginError={state.loginError} onReset={reset} />;
  }

  return (
    <form className="corp-form" onSubmit={submit} onFocus={() => { if (!started.current) started.current = Date.now(); }}>
      <div className="corp-grid">
        <label><span>Company name *</span><input className="input" required maxLength={120} value={form.company} onChange={(e) => set({ company: e.target.value })} autoComplete="organization" /></label>
        <label><span>Your name *</span><input className="input" required maxLength={80} value={form.name} onChange={(e) => set({ name: e.target.value })} autoComplete="name" /></label>
        <label><span>Work email *</span><input className="input" type="email" required maxLength={120} value={form.email} onChange={(e) => set({ email: e.target.value })} autoComplete="email" /></label>
        <label><span>Phone / WhatsApp *</span><input className="input" type="tel" required inputMode="tel" pattern="[0-9+\s\-\(\)]{10,18}" maxLength={18} value={form.phone} onChange={(e) => set({ phone: e.target.value })} autoComplete="tel" placeholder="98765 43210" /></label>
        <label><span>What do you need?</span>
          <select className="input" value={form.kitType} onChange={(e) => set({ kitType: e.target.value })}>
            {KIT_TYPE_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label><span>Number of kits *</span><input className="input" type="number" required min="1" max="100000" value={form.quantity} onChange={(e) => set({ quantity: e.target.value })} placeholder="e.g. 25" /></label>
        <label><span>Budget per kit</span>
          <select className="input" value={form.budget} onChange={(e) => set({ budget: e.target.value })}>
            <option value="">Choose a range</option>
            {BUDGET_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label><span>Needed by</span><input className="input" type="date" min={today()} value={form.neededBy} onChange={(e) => set({ neededBy: e.target.value })} /></label>
        <label><span>City for delivery</span><input className="input" maxLength={60} value={form.city} onChange={(e) => set({ city: e.target.value })} placeholder="Gurugram, Noida, Delhi…" autoComplete="address-level2" /></label>
        <label className="corp-check"><input type="checkbox" checked={form.branding} onChange={(e) => set({ branding: e.target.checked })} /> <span>Add our company logo</span></label>
        <div className="corp-wide corp-login">
          <label className="corp-check"><input type="checkbox" checked={form.makeLogin} onChange={(e) => set({ makeLogin: e.target.checked })} /> <span>Create my company login to track enquiries, invoices and payments</span></label>
          {form.makeLogin && (
            <label><span>Choose a password * <small>(at least 8 characters)</small></span><input className="input" type="password" required minLength={8} maxLength={200} autoComplete="new-password" value={form.password} onChange={(e) => set({ password: e.target.value })} /></label>
          )}
          <p className="corp-login-note">Already have a login? <Link className="link" to={ACCOUNT_PATH}>Log in to your company account</Link></p>
        </div>
        <label className="corp-wide"><span>Anything else? (items you want, colours, joining dates)</span><textarea className="input" rows={3} maxLength={1500} value={form.message} onChange={(e) => set({ message: e.target.value })} /></label>
        {/* Hidden from people; bots fill it in. */}
        <label className="corp-hp" aria-hidden="true">Website<input tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => set({ website: e.target.value })} /></label>
      </div>
      {state.status === 'error' && (
        <p className="corp-error" role="alert">{state.error} <a className="link" href={wa} target="_blank" rel="noreferrer">Send on WhatsApp</a></p>
      )}
      <div className="corp-submit">
        <button type="submit" className="btn btn-primary btn-lg" disabled={state.status === 'sending'}>
          <Send size={16} /> {state.status === 'sending' ? 'Sending…' : 'Get a quote'}
        </button>
        <a className="btn btn-outline btn-lg" href={wa} target="_blank" rel="noreferrer"><MessageCircle size={16} /> Or WhatsApp us</a>
      </div>
      <p className="corp-privacy">We use these details only to reply to your enquiry. <Link className="link" to="/privacy">Privacy policy</Link></p>
    </form>
  );
}

/** /corporate/new-joinee-kits: companies ask for onboarding kits and bulk hampers. */
export default function CorporateKits() {
  const page = KITS_PAGE;
  const { products } = useStore();
  const hampers = PAGE_BY_PATH['/collections/gift-hampers'];
  const picks = useMemo(() => (hampers ? productsForLanding(products, hampers).filter((p) => p.available !== false).slice(0, 4) : []), [products, hampers]);

  return (
    <div className="container lp-page corp-page">
      <Seo
        title={page.title}
        description={page.description}
        path={page.path}
        schema={[
          corporateServiceSchema(page),
          breadcrumbSchema([{ name: 'Home', path: '/' }, { name: 'Corporate gifting', path: '/dropshipping' }, { name: 'New joinee kits', path: page.path }]),
          faqSchema(page.faqs),
        ]}
      />
      <Breadcrumbs items={[{ label: 'Corporate gifting', to: '/dropshipping' }, { label: 'New joinee kits' }]} />

      <header className="corp-hero">
        <div>
          <span className="corp-eyebrow"><Building2 size={15} aria-hidden="true" /> For HR, people and admin teams</span>
          <h1>{page.h1}</h1>
          <p className="lp-answer quick-answer">{page.answer}</p>
          <div className="corp-hero-cta">
            <a className="btn btn-primary btn-lg" href="#quote">Get a quote <ArrowRight size={16} /></a>
            <a className="btn btn-outline btn-lg" href={`https://wa.me/${WA_NUMBER}?text=${encodeURIComponent("Hi Preeti & You, I'd like a quote for new joinee kits.")}`} target="_blank" rel="noreferrer"><MessageCircle size={16} /> WhatsApp</a>
          </div>
        </div>
        <ul className="corp-hero-box" aria-label="What a kit can include">
          {page.items.slice(0, 6).map(([name]) => <li key={name}><Gift size={15} aria-hidden="true" /> {name}</li>)}
        </ul>
      </header>

      <section className="lp-section">
        <h2>Why companies choose Preeti &amp; You</h2>
        <div className="corp-cards">
          {page.reasons.map(([title, text]) => (
            <div key={title} className="corp-card"><b>{title}</b><p>{text}</p></div>
          ))}
        </div>
      </section>

      <section className="lp-section">
        <h2>What can go in a new joinee kit</h2>
        <p className="lp-answer">Pick what fits your budget. We suggest a balanced mix of useful, branded and personal items.</p>
        <dl className="corp-items">
          {page.items.map(([name, text]) => <div key={name}><dt>{name}</dt><dd>{text}</dd></div>)}
        </dl>
      </section>

      <section className="lp-section">
        <h2>How it works</h2>
        <ol className="corp-steps">
          {page.steps.map(([title, text]) => <li key={title}><b>{title}</b><span>{text}</span></li>)}
        </ol>
      </section>

      <section className="lp-section corp-quote" id="quote" aria-labelledby="quote-h">
        <h2 id="quote-h">Get a quote for your kits</h2>
        <p className="lp-answer">Share a few details and we will reply with kit options, 2 design ideas and a price per kit.</p>
        <EnquiryForm />
      </section>

      {picks.length > 0 && (
        <section className="lp-section">
          <h2>Hampers teams love</h2>
          <ProductGrid products={picks} />
          <p style={{ marginTop: 16 }}><Link className="btn btn-outline" to="/collections/gift-hampers">See all gift hampers <ArrowRight size={15} /></Link></p>
        </section>
      )}

      <section className="lp-section">
        <h2>We also make</h2>
        <ul className="corp-also">{page.alsoFor.map((t) => <li key={t}>{t}</li>)}</ul>
        <p>See all <Link className="link" to="/dropshipping">corporate &amp; bulk gifting</Link> or email <a className="link" href={`mailto:${SITE.email}?subject=${encodeURIComponent('New joinee kits enquiry')}`}>{SITE.email}</a>.</p>
      </section>

      <Faqs faqs={page.faqs} />
    </div>
  );
}
