import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle, ArrowLeft, Check, Download, Image as ImageIcon,
  Link2, Lock, LogOut, Megaphone, RotateCcw, Ruler, Trash2, Upload,
} from 'lucide-react';
import SocialStudio from '../components/admin/SocialStudio';
import { IMAGE_GROUPS, SITE_IMAGE_DEFAULTS, ALL_SLOTS } from '../lib/siteImages';
import { useSiteImages } from '../context/SiteImagesContext';
import { fileToImageDataUrl } from '../lib/imageFile';
import '../styles/admin.css';

const ACCEPTED_URL = /^(https?:\/\/|\/|data:image\/)/i;
const ADMIN_SESSION_KEY = 'preetiandyou.adminSession';
const ADMIN_TAB_KEY = 'preetiandyou.adminTab';
// SHA-256 hash of the admin credentials (email::password) — only the hash ships in the bundle.
const ADMIN_CREDENTIAL_HASH = '0e791a2b4f5fdf7feb38ea4f99b1adc69b6e7cbf0f057bf4b8d20a0c20765cfa';

async function credentialHash(email, password) {
  const data = new TextEncoder().encode(`${email.trim().toLowerCase()}::${password}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export default function Admin() {
  const { images, overrides, setImage, resetImage, resetAll, importOverrides, storageError } = useSiteImages();
  const [drafts, setDrafts] = useState({});
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState(null);
  const [authed, setAuthed] = useState(() => sessionStorage.getItem(ADMIN_SESSION_KEY) === '1');
  const [login, setLogin] = useState({ email: '', password: '' });
  const [loginError, setLoginError] = useState('');
  const [checking, setChecking] = useState(false);
  const importRef = useRef(null);
  const [tab, setTabState] = useState(() => sessionStorage.getItem(ADMIN_TAB_KEY) || 'images');
  const setTab = (next) => {
    sessionStorage.setItem(ADMIN_TAB_KEY, next);
    setTabState(next);
  };

  const customCount = Object.keys(overrides).length;

  const signIn = async (event) => {
    event.preventDefault();
    setChecking(true);
    setLoginError('');
    try {
      if (!crypto?.subtle) throw new Error('Admin sign-in needs HTTPS or localhost.');
      const hash = await credentialHash(login.email, login.password);
      if (hash !== ADMIN_CREDENTIAL_HASH) {
        setLoginError('Incorrect email or password.');
        return;
      }
      sessionStorage.setItem(ADMIN_SESSION_KEY, '1');
      setAuthed(true);
      setLogin({ email: '', password: '' });
    } catch (error) {
      setLoginError(error.message);
    } finally {
      setChecking(false);
    }
  };

  const signOut = () => {
    sessionStorage.removeItem(ADMIN_SESSION_KEY);
    setAuthed(false);
    setNotice(null);
    setLoginError('');
  };

  const flash = (type, text) => setNotice({ type, text });

  const draftFor = (slot) => {
    if (slot.key in drafts) return drafts[slot.key];
    const current = images[slot.key] || '';
    return current.startsWith('data:') ? '' : current;
  };

  const applyUrl = (slot) => {
    const value = String(draftFor(slot)).trim();
    if (!value) return;
    if (!ACCEPTED_URL.test(value)) {
      flash('error', 'Enter a full https:// URL, a /path on this site, or a data:image value.');
      return;
    }
    setImage(slot.key, value);
    setDrafts((prev) => ({ ...prev, [slot.key]: value }));
    flash('success', `${slot.label} updated.`);
  };

  const uploadImage = async (slot, event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setBusy(slot.key);
    try {
      const dataUrl = await fileToImageDataUrl(file);
      setImage(slot.key, dataUrl);
      setDrafts((prev) => ({ ...prev, [slot.key]: '' }));
      flash('success', `${slot.label} uploaded.`);
    } catch (error) {
      flash('error', error.message);
    } finally {
      setBusy('');
    }
  };

  const resetSlot = (slot) => {
    resetImage(slot.key);
    setDrafts((prev) => ({ ...prev, [slot.key]: SITE_IMAGE_DEFAULTS[slot.key] || '' }));
    flash('success', `${slot.label} reset to the site default.`);
  };

  const downloadJson = () => {
    const blob = new Blob([JSON.stringify(images, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'site-images.json';
    anchor.click();
    URL.revokeObjectURL(url);
    flash('success', 'Downloaded site-images.json — replace src/data/site-images.json with it to publish.');
  };

  const importJson = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('That file is not a site-images.json export.');
      const count = importOverrides(data);
      setDrafts({});
      flash('success', `Imported ${count} custom image${count === 1 ? '' : 's'}.`);
    } catch (error) {
      flash('error', error.message || 'Could not read that JSON file.');
    }
  };

  const resetEverything = () => {
    if (!customCount) return;
    const ok = window.confirm('Remove every custom image and go back to the defaults?');
    if (!ok) return;
    resetAll();
    setDrafts({});
    flash('success', 'All images reset to the site defaults.');
  };

  const groupedSlots = useMemo(() => IMAGE_GROUPS, []);

  if (!authed) {
    return (
      <div className="admin-login-shell">
        <form className="admin-login-card" onSubmit={signIn}>
          <div className="admin-login-brand"><Lock size={16} /> Preetiandyou</div>
          <h1>Admin sign in</h1>
          <p>Sign in to manage storefront images and make Instagram marketing posts, stories and reels.</p>
          <label className="admin-field">
            <span>Email</span>
            <input
              className="input"
              type="email"
              autoComplete="username"
              value={login.email}
              onChange={(event) => setLogin((prev) => ({ ...prev, email: event.target.value }))}
              required
            />
          </label>
          <label className="admin-field">
            <span>Password</span>
            <input
              className="input"
              type="password"
              autoComplete="current-password"
              value={login.password}
              onChange={(event) => setLogin((prev) => ({ ...prev, password: event.target.value }))}
              required
            />
          </label>
          {loginError && <div className="admin-login-error">{loginError}</div>}
          <button className="btn btn-primary btn-block" type="submit" disabled={checking}>
            {checking ? 'Checking…' : 'Sign in'}
          </button>
          <Link to="/" className="admin-login-back"><ArrowLeft size={14} /> Back to store</Link>
        </form>
      </div>
    );
  }

  return (
    <div className="admin-shell">
      <header className="admin-topbar">
        <div className="admin-topbar-inner">
          <div className="admin-title">
            <Link to="/" className="admin-back" aria-label="Back to store"><ArrowLeft size={16} /></Link>
            <div>
              <b>{tab === 'social' ? 'Marketing & Social Media' : 'Site image studio'}</b>
              <span>
                {tab === 'social'
                  ? 'Instagram posts, stories & reels'
                  : customCount ? `${customCount} custom image${customCount === 1 ? '' : 's'}` : 'Using site defaults'}
              </span>
            </div>
          </div>
          <div className="admin-toolbar">
            {tab === 'images' && (
              <>
                <button className="btn btn-outline btn-sm" onClick={() => importRef.current?.click()}><Upload size={14} /> Import JSON</button>
                <input ref={importRef} type="file" accept="application/json,.json" hidden onChange={importJson} />
                <button className="btn btn-outline btn-sm" onClick={downloadJson}><Download size={14} /> Export JSON</button>
                <button className="btn btn-outline btn-sm" onClick={resetEverything} disabled={!customCount}><Trash2 size={14} /> Reset all</button>
              </>
            )}
            <button className="btn btn-outline btn-sm" onClick={signOut}><LogOut size={14} /> Sign out</button>
            <Link to="/" className="btn btn-primary btn-sm">View store</Link>
          </div>
        </div>
        <nav className="admin-tabs" aria-label="Admin sections">
          <button type="button" className={tab === 'images' ? 'on' : ''} aria-current={tab === 'images' ? 'page' : undefined} onClick={() => setTab('images')}>
            <ImageIcon size={15} /> Site images
          </button>
          <button type="button" className={tab === 'social' ? 'on' : ''} aria-current={tab === 'social' ? 'page' : undefined} onClick={() => setTab('social')}>
            <Megaphone size={15} /> Marketing &amp; Social Media
          </button>
        </nav>
      </header>

      {tab === 'social' ? (
        <main className="admin-main admin-main-wide">
          <SocialStudio />
        </main>
      ) : (
      <main className="admin-main">
        <section className="admin-intro">
          <h1>Change images &amp; banners</h1>
          <p>
            Replace the logo, homepage hero, page banners and fallback images. Changes apply instantly in this browser
            and are saved automatically. Each card shows the exact size to use — enter it in Canva, Photoshop or any
            graphics editor before uploading.
          </p>
          <div className="admin-scope">
            <Check size={15} />
            <span>
              Products, inventory, orders, payments and shipping stay in <b>Shopify</b>. This dashboard only changes
              storefront visuals.
            </span>
          </div>
          <div className="admin-note">
            <AlertTriangle size={16} />
            <span>
              This dashboard is local to this browser. To publish your changes for every visitor, download
              <b> site-images.json</b> and replace <code>src/data/site-images.json</code>, then rebuild / redeploy the site.
            </span>
          </div>
          {(notice || storageError) && (
            <div className={`admin-notice ${storageError || notice?.type === 'error' ? 'error' : 'success'}`}>
              {storageError || notice?.text}
              <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss message">×</button>
            </div>
          )}
        </section>

        {groupedSlots.map((group) => (
          <section className="admin-group" key={group.id}>
            <div className="admin-group-head">
              <h2>{group.title}</h2>
              <p>{group.description}</p>
            </div>
            <div className="admin-grid">
              {group.slots.map((slot) => {
                const value = images[slot.key] || '';
                const custom = Boolean(overrides[slot.key]);
                return (
                  <article className="admin-card" key={slot.key}>
                    <div
                      className={`admin-preview ${slot.fit === 'contain' ? 'contain' : ''}`}
                      style={{ aspectRatio: slot.aspect, maxHeight: 240 }}
                    >
                      {value ? (
                        <img src={value} alt={`${slot.label} preview`} />
                      ) : (
                        <span className="admin-preview-empty"><ImageIcon size={22} /> {slot.emptyLabel || 'No image'}</span>
                      )}
                      {custom && <span className="admin-pill">Custom</span>}
                    </div>
                    <div className="admin-card-body">
                      <div className="admin-card-head">
                        <h3>{slot.label}</h3>
                        <span className={`admin-state ${custom ? 'custom' : ''}`}>{custom ? 'Custom' : 'Default'}</span>
                      </div>
                      {slot.recommended && (
                        <p className="admin-size"><Ruler size={13} /> Recommended size <b>{slot.recommended}</b></p>
                      )}
                      <p className="admin-hint">{slot.hint}</p>

                      <div className="admin-actions">
                        <label className={`btn btn-outline btn-sm admin-upload ${busy === slot.key ? 'busy' : ''}`}>
                          <Upload size={14} /> {busy === slot.key ? 'Processing…' : 'Upload'}
                          <input type="file" accept="image/*" hidden onChange={(event) => uploadImage(slot, event)} />
                        </label>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => resetSlot(slot)}
                          disabled={!custom}
                        >
                          <RotateCcw size={14} /> Reset
                        </button>
                      </div>

                      <div className="admin-url-row">
                        <Link2 size={15} className="admin-url-icon" />
                        <input
                          className="input"
                          placeholder={images[slot.key]?.startsWith('data:') && !(slot.key in drafts) ? 'Uploaded image is embedded — paste a URL to replace' : 'https://… or /images/…'}
                          value={draftFor(slot)}
                          onChange={(event) => setDrafts((prev) => ({ ...prev, [slot.key]: event.target.value }))}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') {
                              event.preventDefault();
                              applyUrl(slot);
                            }
                          }}
                        />
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => applyUrl(slot)}
                          disabled={!draftFor(slot).trim() || draftFor(slot) === value}
                        >
                          Use URL
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ))}

        <footer className="admin-footer">
          <Check size={14} /> {ALL_SLOTS.length} image slots available ·{' '}
          {customCount ? `${customCount} customised` : 'everything is using the defaults'}
        </footer>
      </main>
      )}
    </div>
  );
}
