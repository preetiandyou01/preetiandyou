import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle, Check, Download, Globe, Image as ImageIcon, Link2, RotateCcw, Ruler, Trash2, Upload,
} from 'lucide-react';
import { IMAGE_GROUPS, SITE_IMAGE_DEFAULTS, ALL_SLOTS } from '../../lib/siteImages';
import { useSiteImages } from '../../context/SiteImagesContext';
import { fileToImageDataUrl } from '../../lib/imageFile';
import { adminApi } from '../../lib/adminApi';
import { clearContentCache } from '../../lib/contentApi';

const ACCEPTED_URL = /^(https?:\/\/|\/|data:image\/)/i;

/**
 * Change logo, banners and fallback images. Edits show in this browser first;
 * with Shopify connected (live), "Publish" uploads them to Shopify Files and
 * saves them in Site content so every visitor sees them.
 */
export default function SiteImagesPanel({ live = false }) {
  const { images, overrides, published = {}, setPublishedContent, setImage, resetImage, resetAll, importOverrides, storageError } = useSiteImages();
  const [publishing, setPublishing] = useState(false);
  const [drafts, setDrafts] = useState({});
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState(null);
  const importRef = useRef(null);
  const customCount = Object.keys(overrides).length;
  const publishedCount = Object.keys(published).length;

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

  const savePublished = async (nextImages) => {
    const { content } = await adminApi('content.siteSave', { content: { images: nextImages } });
    clearContentCache();
    setPublishedContent?.((prev) => ({ ...prev, images: content.images }));
    return content.images;
  };

  /** Upload any embedded images, then save every custom image for all visitors. */
  const publish = async () => {
    if (!customCount) return;
    setPublishing(true);
    try {
      const next = { ...published };
      for (const [key, value] of Object.entries(overrides)) {
        if (value.startsWith('data:')) {
          const { url } = await adminApi('content.upload', { dataUrl: value, filename: key });
          next[key] = url;
        } else if (/^(https:\/\/|\/(?!\/))/.test(value)) {
          next[key] = value;
        }
      }
      for (const key of Object.keys(next)) if (next[key] === SITE_IMAGE_DEFAULTS[key]) delete next[key];
      await savePublished(next);
      resetAll();
      setDrafts({});
      flash('success', 'Published. Every visitor now sees these images (it can take about a minute).');
    } catch (error) {
      flash('error', error.message);
    } finally {
      setPublishing(false);
    }
  };

  const resetSlot = async (slot) => {
    if (!overrides[slot.key] && live && published[slot.key]) {
      if (!window.confirm(`Put the default ${slot.label} back for every visitor?`)) return;
      try {
        const next = { ...published };
        delete next[slot.key];
        await savePublished(next);
        setDrafts((prev) => ({ ...prev, [slot.key]: SITE_IMAGE_DEFAULTS[slot.key] || '' }));
        flash('success', `${slot.label} is back to the default for everyone.`);
      } catch (error) {
        flash('error', error.message);
      }
      return;
    }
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

  return (
    <>
      <div className="admin-panel-actions">
        <button className="btn btn-outline btn-sm" onClick={() => importRef.current?.click()}><Upload size={14} /> Import JSON</button>
        <input ref={importRef} type="file" accept="application/json,.json" hidden onChange={importJson} />
        <button className="btn btn-outline btn-sm" onClick={downloadJson}><Download size={14} /> Export JSON</button>
        <button className="btn btn-outline btn-sm" onClick={resetEverything} disabled={!customCount}><Trash2 size={14} /> {live ? 'Discard unpublished' : 'Reset all'}</button>
        {live && (
          <button className="btn btn-primary btn-sm" onClick={publish} disabled={!customCount || publishing}>
            <Globe size={14} /> {publishing ? 'Publishing…' : `Publish for all visitors${customCount ? ` (${customCount})` : ''}`}
          </button>
        )}
      </div>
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
        {live ? (
          <div className="admin-note">
            <Globe size={16} />
            <span>
              New images show only in this browser until you press <b>Publish for all visitors</b>. Publishing uploads them
              to Shopify, so every customer sees them on every device.
              {publishedCount ? ` ${publishedCount} image${publishedCount === 1 ? ' is' : 's are'} published right now.` : ''}
            </span>
          </div>
        ) : (
          <div className="admin-note">
            <AlertTriangle size={16} />
            <span>
              Shopify is not connected, so changes stay in this browser only. Connect Shopify (Setup tab) to publish
              them for every visitor, or download <b>site-images.json</b> and replace <code>src/data/site-images.json</code>.
            </span>
          </div>
        )}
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
              const custom = Boolean(overrides[slot.key]) || Boolean(published[slot.key]);
              const unpublished = Boolean(overrides[slot.key]);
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
                    {custom && <span className="admin-pill">{live && unpublished ? 'Not published' : 'Custom'}</span>}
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
        {customCount ? `${customCount} changed in this browser` : publishedCount ? `${publishedCount} published` : 'everything is using the defaults'}
      </footer>
    </>
  );
}
