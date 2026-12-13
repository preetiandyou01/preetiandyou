import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail, User, ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Seo } from '../lib/seo';

function AuthShell({ title, subtitle, children }) {
  return (
    <div className="auth-wrap">
      <div className="two-col-auth">
        <div className="auth-illustration">
          <h2>Preeti &amp; You</h2>
          <p>Where Every Gift Tells a Story. Personalized photo frames, curated gift hampers &amp; keepsakes made for your people.</p>
          <div style={{ display: 'flex', gap: 18, marginTop: 22, fontSize: 11, color: '#ddd' }}>
            <span>✦ 2 design options</span><span>✦ Free delivery on all orders</span><span>✦ Under ₹299 picks</span>
          </div>
        </div>
        <div className="auth-card">
          <Seo title={title} noindex />
          <h1>{title}</h1>
          <p>{subtitle}</p>
          {children}
        </div>
      </div>
    </div>
  );
}

export function Login() {
  const { login, isShopifyAuth } = useStore();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(email, password);
      const rawRedirect = params.get('redirect') || '/account';
      const target = rawRedirect.startsWith('/') && !rawRedirect.startsWith('//') ? rawRedirect : '/account';
      navigate(target);
    } catch (err) {
      setError(err.message || 'Unable to sign in');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to continue to your Preeti & You account.">
      <form onSubmit={submit}>
        <div className="field">
          <label>Email Address</label>
          <div style={{ position: 'relative' }}>
            <Mail size={15} style={{ position: 'absolute', left: 13, top: 14, color: '#999' }} />
            <input className="input" style={{ paddingLeft: 38 }} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
          </div>
        </div>
        <div className="field">
          <label>Password</label>
          <div style={{ position: 'relative' }}>
            <Lock size={15} style={{ position: 'absolute', left: 13, top: 14, color: '#999' }} />
            <input className="input" style={{ paddingLeft: 38, paddingRight: 42 }} type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter your password" required />
            <button type="button" className="icon-btn" style={{ position: 'absolute', right: 3, top: 3 }} onClick={() => setShow((v) => !v)} aria-label="Toggle password">
              {show ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '4px 0 20px' }}>
          <label className="checkbox-row"><input type="checkbox" defaultChecked /> Remember me</label>
          <Link className="link small" to="/forgot-password">Forgot password?</Link>
        </div>
        {error && <div className="form-error">{error}</div>}
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Signing in…' : <>Sign In <ArrowRight size={15} /></>}</button>
      </form>
      {isShopifyAuth ? (
        <p className="small text-muted text-center" style={{ marginTop: 14 }}>🔒 Your account is secured by Shopify.</p>
      ) : (
        <p className="small text-muted text-center" style={{ marginTop: 14 }}>Demo mode: any email and password will sign you in.</p>
      )}
      <p className="auth-alt">New to Preeti &amp; You? <Link className="link" to="/register">Create an account</Link></p>
    </AuthShell>
  );
}

export function Register() {
  const { register, isShopifyAuth } = useStore();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', mobile: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (form.password !== form.confirm) return setError('Passwords do not match');
    if (form.password.length < 8) return setError('Password must be at least 8 characters');
    setError('');
    setBusy(true);
    try {
      await register(form);
      const rawRedirect = params.get('redirect') || '/account';
      navigate(rawRedirect.startsWith('/') && !rawRedirect.startsWith('//') ? rawRedirect : '/account');
    } catch (err) {
      setError(err.message || 'Unable to create account');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Create your account" subtitle="Join Preeti & You for a personalized gifting experience.">
      <form onSubmit={submit}>
        <div className="form-grid">
          <div className="field"><label>First Name</label><input className="input" value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} required /></div>
          <div className="field"><label>Last Name</label><input className="input" value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} /></div>
        </div>
        <div className="field"><label>Email Address</label><input className="input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@example.com" required /></div>
        <div className="field"><label>Mobile Number</label><input className="input" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} placeholder="10-digit mobile number" /></div>
        <div className="field"><label>Password</label><input className="input" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="At least 8 characters" required /></div>
        <div className="field"><label>Confirm Password</label><input className="input" type="password" value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} required /></div>
        <label className="checkbox-row" style={{ margin: '4px 0 18px' }}><input type="checkbox" required /> I agree to the <Link className="link" to="/terms">Terms</Link> and <Link className="link" to="/privacy">Privacy Policy</Link></label>
        {error && <div className="form-error">{error}</div>}
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Creating account…' : 'Create Account'}</button>
      </form>
      {isShopifyAuth ? (
        <p className="small text-muted text-center" style={{ marginTop: 14 }}>🔒 Your account will be created securely in Shopify.</p>
      ) : (
        <p className="small text-muted text-center" style={{ marginTop: 14 }}>Demo mode: your account is saved in this browser only.</p>
      )}
      <p className="auth-alt">Already have an account? <Link className="link" to="/login">Sign in</Link></p>
    </AuthShell>
  );
}

export function ForgotPassword() {
  const { forgotPassword, isShopifyAuth } = useStore();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    try {
      await forgotPassword(email);
      setSent(true);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <AuthShell title="Reset your password" subtitle="Enter your email and we'll send you a reset link.">
      {sent ? (
        <div className="form-success">If an account exists for {email}, a reset link has been sent. Please check your inbox.</div>
      ) : (
        <form onSubmit={submit}>
          <div className="field"><label>Email Address</label><input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
          {error && <div className="form-error">{error}</div>}
          <button className="btn btn-primary btn-block">Send Reset Link</button>
          {isShopifyAuth ? (
            <p className="small text-muted text-center" style={{ marginTop: 14 }}>🔒 Shopify will email you a secure reset link.</p>
          ) : (
            <p className="small text-muted text-center" style={{ marginTop: 14 }}>Demo mode: connect Shopify to send real reset emails.</p>
          )}
        </form>
      )}
      <p className="auth-alt"><Link className="link" to="/login"><User size={12} /> Back to Sign In</Link></p>
    </AuthShell>
  );
}

export function ResetPassword() {
  const { resetPassword } = useStore();
  const { id, token } = useParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (password.length < 5) return setError('Password must be at least 5 characters.');
    if (password !== confirm) return setError('Both passwords must match.');
    setBusy(true);
    try {
      await resetPassword(id, token, password);
      navigate('/account', { replace: true });
    } catch (err) {
      setError(/unidentified|expired|invalid|not found/i.test(err.message) ? 'This reset link has expired or was already used. Please request a new one.' : err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Set a new password" subtitle="Choose a new password for your Preeti & You account.">
      <form onSubmit={submit}>
        <div className="field">
          <label>New Password</label>
          <div style={{ position: 'relative' }}>
            <input className="input" type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="new-password" />
            <button type="button" className="icon-btn" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'} style={{ position: 'absolute', right: 4, top: '50%', transform: 'translateY(-50%)' }}>
              {show ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>
        <div className="field"><label>Confirm Password</label><input className="input" type={show ? 'text' : 'password'} value={confirm} onChange={(e) => setConfirm(e.target.value)} required autoComplete="new-password" /></div>
        {error && <div className="form-error">{error}</div>}
        <button className="btn btn-primary btn-block" disabled={busy}><Lock size={14} /> {busy ? 'Saving…' : 'Save Password & Login'}</button>
      </form>
      <p className="auth-alt"><Link className="link" to="/forgot-password">Link expired? Send a new one</Link></p>
    </AuthShell>
  );
}
