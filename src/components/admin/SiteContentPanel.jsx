import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Globe, Plus, RefreshCw, RotateCcw, Trash2 } from 'lucide-react';
import useAdminQuery from './useAdminQuery';
import { LoadError, Loading, Notice, PanelHead } from './BizCommon';
import { adminApi } from '../../lib/adminApi';
import { clearContentCache } from '../../lib/contentApi';
import { useSiteImages } from '../../context/SiteImagesContext';

const HERO_DEFAULTS = {
  eyebrow: 'Personalised gifts & hampers for every occasion',
  title: 'Little gifts, big feelings.',
  accent: 'For your special someone.',
  text: 'Photo frames, polaroids, jewellery, crochet and hampers, made with your photos and words. Starting at ₹… with free delivery across India on orders of ₹500+.',
};
const HERO_FIELDS = [
  ['eyebrow', 'Small line above the heading', 90],
  ['title', 'Heading, first line', 90],
  ['accent', 'Heading, coloured second line', 60],
  ['text', 'Text under the heading', 240],
];

/** Admin > Site content: the announcement bar and the home page hero text, saved in Shopify for every visitor. */
export default function SiteContentPanel() {
  const { data, error, loading, reload } = useAdminQuery('content.site');
  const { setPublishedContent } = useSiteImages();
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- copy the loaded content into the form once
    if (data?.content) setForm({ announcements: data.content.announcements, hero: data.content.hero });
  }, [data]);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const setLine = (i, v) => set({ announcements: form.announcements.map((a, j) => (j === i ? v : a)) });
  const move = (i, d) => {
    const list = [...form.announcements];
    [list[i], list[i + d]] = [list[i + d], list[i]];
    set({ announcements: list });
  };

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const { content } = await adminApi('content.siteSave', {
        content: { announcements: form.announcements.map((a) => a.trim()).filter(Boolean), hero: form.hero },
      });
      setForm({ announcements: content.announcements, hero: content.hero });
      clearContentCache();
      setPublishedContent?.((prev) => ({ ...prev, announcements: content.announcements, hero: content.hero }));
      setNotice({ type: 'success', text: 'Saved. Customers see the new text within about a minute.' });
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="biz-panel">
      <PanelHead title="Site content" hint="Change the scrolling announcement bar and the home page heading without touching code. Saved in Shopify, so every visitor sees it.">
        <button type="button" className="btn btn-outline" onClick={reload} disabled={loading}><RefreshCw size={15} /> Refresh</button>
      </PanelHead>
      <Notice notice={notice} onClose={() => setNotice(null)} />
      <LoadError error={error} onRetry={reload} />
      {loading && !form && <Loading />}

      {form && (
        <form onSubmit={save} className="biz-grid-2">
          <section className="biz-card biz-form">
            <div className="biz-card-head">
              <h2>Announcement bar</h2>
              <small>{form.announcements.length}/8</small>
            </div>
            <p className="admin-hint">The thin scrolling strip at the very top of every page. Emojis are fine. Leave it empty to show the built-in lines.</p>
            <ol className="site-lines">
              {form.announcements.map((line, i) => (
                // eslint-disable-next-line react/no-array-index-key -- lines are edited in place by position
                <li key={i}>
                  <input className="input" value={line} maxLength={90} onChange={(e) => setLine(i, e.target.value)} placeholder="🎄 Christmas orders close 22 Dec" aria-label={`Announcement ${i + 1}`} />
                  <button type="button" className="biz-icon-btn" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up"><ArrowUp size={14} /></button>
                  <button type="button" className="biz-icon-btn" onClick={() => move(i, 1)} disabled={i === form.announcements.length - 1} aria-label="Move down"><ArrowDown size={14} /></button>
                  <button type="button" className="biz-icon-btn" onClick={() => set({ announcements: form.announcements.filter((_, j) => j !== i) })} aria-label="Remove line"><Trash2 size={14} /></button>
                </li>
              ))}
            </ol>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => set({ announcements: [...form.announcements, ''] })} disabled={form.announcements.length >= 8}>
              <Plus size={14} /> Add line
            </button>
          </section>

          <section className="biz-card biz-form">
            <div className="biz-card-head">
              <h2>Home page heading</h2>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => set({ hero: {} })}><RotateCcw size={14} /> Use built-in text</button>
            </div>
            <p className="admin-hint">Empty boxes keep the built-in text shown in grey.</p>
            {HERO_FIELDS.map(([key, label, max]) => (
              <label className="admin-field" key={key}>
                <span>{label}</span>
                {key === 'text' ? (
                  <textarea className="input" rows={3} maxLength={max} value={form.hero[key] || ''} placeholder={HERO_DEFAULTS[key]} onChange={(e) => set({ hero: { ...form.hero, [key]: e.target.value } })} />
                ) : (
                  <input className="input" maxLength={max} value={form.hero[key] || ''} placeholder={HERO_DEFAULTS[key]} onChange={(e) => set({ hero: { ...form.hero, [key]: e.target.value } })} />
                )}
              </label>
            ))}
            <div className="site-hero-preview" aria-label="Preview">
              <small>{form.hero.eyebrow || HERO_DEFAULTS.eyebrow}</small>
              <b>{form.hero.title || HERO_DEFAULTS.title} <span>{form.hero.accent || HERO_DEFAULTS.accent}</span></b>
            </div>
          </section>

          <div className="site-save">
            <button type="submit" className="btn btn-primary" disabled={saving}><Globe size={15} /> {saving ? 'Saving…' : 'Save for all visitors'}</button>
            {data?.content?.updatedAt && <small>Last saved {new Date(data.content.updatedAt).toLocaleString('en-IN')}</small>}
          </div>
        </form>
      )}
    </div>
  );
}
