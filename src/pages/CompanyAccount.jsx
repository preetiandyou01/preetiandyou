import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Building2, FileText, KeyRound, LogOut, MessageCircle, Package } from 'lucide-react';
import { Breadcrumbs } from '../components/Common';
import KitDashboard from '../components/KitDashboard';
import { Seo } from '../lib/seo';
import { companyApi } from '../lib/companyApi';
import { KITS_PATH, KIT_TYPE_OPTIONS } from '../data/corporate';

const WA = 'https://wa.me/917303757736';
const STATUS = { new: 'Received', contacted: 'We contacted you', quoted: 'Quote sent', won: 'Confirmed', lost: 'Closed' };
const kitLabel = (k) => KIT_TYPE_OPTIONS.find(([v]) => v === k)?.[1] || 'Gift kits';
const day = (iso) => (iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

function LoginForm({ onDone }) {
  const [form, setForm] = useState({ email: '', password: '' });
  const [state, setState] = useState({ busy: false, error: '' });
  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, error: '' });
    try {
      await companyApi('login', form);
      onDone();
    } catch (error) {
      setState({ busy: false, error: error.message });
    }
  };
  return (
    <form className="co-card co-login" onSubmit={submit}>
      <h2>Log in to your company account</h2>
      <label><span>Work email</span><input className="input" type="email" required autoComplete="username" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
      <label><span>Password</span><input className="input" type="password" required autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>
      {state.error && <p className="corp-error" role="alert">{state.error}</p>}
      <button type="submit" className="btn btn-primary btn-lg" disabled={state.busy}>{state.busy ? 'Logging in…' : 'Log in'}</button>
      <p className="co-muted">Forgot your password? <a className="link" href={`${WA}?text=${encodeURIComponent('Hi Preeti & You, please send me a link to reset my company login password.')}`} target="_blank" rel="noreferrer">Message us on WhatsApp</a> and we will send a reset link.</p>
      <p className="co-muted">New here? <Link className="link" to={`${KITS_PATH}#quote`}>Send an enquiry</Link> and set your password with it.</p>
    </form>
  );
}

function ResetForm({ token, onDone }) {
  const [password, setPassword] = useState('');
  const [state, setState] = useState({ busy: false, error: '' });
  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, error: '' });
    try {
      await companyApi('reset', { token, password });
      onDone();
    } catch (error) {
      setState({ busy: false, error: error.message });
    }
  };
  return (
    <form className="co-card co-login" onSubmit={submit}>
      <h2>Set a new password</h2>
      <label><span>New password <small>(at least 8 characters)</small></span><input className="input" type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
      {state.error && <p className="corp-error" role="alert">{state.error}</p>}
      <button type="submit" className="btn btn-primary btn-lg" disabled={state.busy}>{state.busy ? 'Saving…' : 'Save and log in'}</button>
    </form>
  );
}

function PasswordForm() {
  const [form, setForm] = useState({ current: '', next: '' });
  const [state, setState] = useState({ busy: false, error: '', ok: '' });
  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, error: '', ok: '' });
    try {
      await companyApi('password', form);
      setForm({ current: '', next: '' });
      setState({ busy: false, error: '', ok: 'Password changed. Other devices are logged out.' });
    } catch (error) {
      setState({ busy: false, error: error.message, ok: '' });
    }
  };
  return (
    <form className="co-card co-password" onSubmit={submit}>
      <h2><KeyRound size={18} aria-hidden="true" /> Change password</h2>
      <label><span>Current password</span><input className="input" type="password" required autoComplete="current-password" value={form.current} onChange={(e) => setForm({ ...form, current: e.target.value })} /></label>
      <label><span>New password <small>(at least 8 characters)</small></span><input className="input" type="password" required minLength={8} autoComplete="new-password" value={form.next} onChange={(e) => setForm({ ...form, next: e.target.value })} /></label>
      {state.error && <p className="corp-error" role="alert">{state.error}</p>}
      {state.ok && <p className="kit-saved" role="status">{state.ok}</p>}
      <button type="submit" className="btn btn-outline" disabled={state.busy}>{state.busy ? 'Saving…' : 'Change password'}</button>
    </form>
  );
}

/** /corporate/account: company login and portal (enquiries, kits, invoices later). */
export default function CompanyAccount() {
  const [params, setParams] = useSearchParams();
  const reset = params.get('reset') || '';
  const [data, setData] = useState({ status: 'loading', account: null, enquiries: [] });
  const [open, setOpen] = useState('');

  const load = useCallback(async () => {
    try {
      const me = await companyApi('me');
      setData({ status: 'in', account: me.account, enquiries: me.enquiries || [] });
      setOpen((cur) => cur || me.enquiries?.[0]?.reference || '');
    } catch (error) {
      setData({ status: error.status === 401 ? 'out' : 'error', account: null, enquiries: [], error: error.message });
    }
  }, []);

  useEffect(() => {
    // Load the session once on mount; setState happens after the request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!reset) load();
  }, [load, reset]);

  const logout = async () => {
    await companyApi('logout').catch(() => {});
    setData({ status: 'out', account: null, enquiries: [] });
  };
  const afterReset = () => { setParams({}, { replace: true }); load(); };
  const current = data.enquiries.find((e) => e.reference === open);

  return (
    <div className="container lp-page co-page">
      <Seo title="Company account" description="Log in to see your corporate gift kit enquiries, invoices and payments." path="/corporate/account" noindex />
      <Breadcrumbs items={[{ label: 'Corporate gifting', to: KITS_PATH }, { label: 'Company account' }]} />

      {reset && <ResetForm token={reset} onDone={afterReset} />}
      {!reset && data.status === 'loading' && <p className="co-muted">Loading…</p>}
      {!reset && data.status === 'error' && <p className="corp-error">{data.error} <button type="button" className="link" onClick={load}>Try again</button></p>}
      {!reset && data.status === 'out' && <LoginForm onDone={load} />}

      {data.status === 'in' && (
        <>
          <header className="co-head">
            <div>
              <span className="corp-eyebrow"><Building2 size={15} aria-hidden="true" /> Company account</span>
              <h1>{data.account.company}</h1>
              <p className="co-muted">{data.account.name} · {data.account.email}</p>
            </div>
            <div className="co-head-btns">
              <Link className="btn btn-outline btn-sm" to={`${KITS_PATH}#quote`}>New enquiry</Link>
              <button type="button" className="btn btn-ghost btn-sm" onClick={logout}><LogOut size={14} /> Log out</button>
            </div>
          </header>

          <section className="co-section" aria-labelledby="co-enq">
            <h2 id="co-enq"><Package size={18} aria-hidden="true" /> Your enquiries</h2>
            {data.enquiries.length === 0 ? (
              <p className="co-muted">No enquiries yet. <Link className="link" to={`${KITS_PATH}#quote`}>Send one</Link>.</p>
            ) : (
              <ul className="co-enquiries">
                {data.enquiries.map((e) => (
                  <li key={e.reference}>
                    <button type="button" className={`co-enquiry${e.reference === open ? ' is-open' : ''}`} onClick={() => setOpen(e.reference)} aria-pressed={e.reference === open}>
                      <b>#{e.reference}</b>
                      <span>{kitLabel(e.kitType)} · {e.quantity} kits</span>
                      <span className="co-muted">{day(e.createdAt)}</span>
                      <span className={`co-status co-status-${e.status}`}>{STATUS[e.status] || e.status}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {current && (
            <section className="co-section">
              <KitDashboard key={current.reference} inPortal enquiry={current} reference={current.reference} initialKits={current.kits || []} />
            </section>
          )}

          <section className="co-section" aria-labelledby="co-inv">
            <h2 id="co-inv"><FileText size={18} aria-hidden="true" /> Invoices and payments</h2>
            <div className="co-card co-soon">
              <p><b>Coming soon.</b> Your invoices, amounts paid and pending amount will show here.</p>
              <p className="co-muted">Need an invoice now? <a className="link" href={`${WA}?text=${encodeURIComponent(`Hi Preeti & You, this is ${data.account.company}. Please share our invoice.`)}`} target="_blank" rel="noreferrer"><MessageCircle size={13} /> Ask on WhatsApp</a></p>
            </div>
          </section>

          <section className="co-section"><PasswordForm /></section>
        </>
      )}
    </div>
  );
}
