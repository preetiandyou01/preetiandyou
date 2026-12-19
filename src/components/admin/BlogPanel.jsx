import { useMemo, useState } from 'react';
import {
  ArrowLeft, ExternalLink, Eye, FileText, Image as ImageIcon, Plus, RefreshCw, Save, Search, Trash2, Upload, X,
} from 'lucide-react';
import useAdminQuery from './useAdminQuery';
import RichTextEditor from './RichTextEditor';
import { Empty, LoadError, Loading, Notice, PanelHead } from './BizCommon';
import { adminApi } from '../../lib/adminApi';
import { fileToImageDataUrl } from '../../lib/imageFile';
import { clearContentCache } from '../../lib/contentApi';

const slugify = (v) => String(v || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
const textOf = (html) => String(html || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const dateLabel = (iso) => (iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
const toLocalInput = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const EMPTY = {
  id: null, title: '', handle: '', body: '', summary: '', tags: [], author: '', image: null,
  published: false, publishDate: '', seoTitle: '', seoDescription: '',
};

const inFuture = (value) => Boolean(value) && new Date(value) > new Date();

function statusOf(post) {
  if (!post.published) return { key: 'draft', label: 'Draft' };
  if (inFuture(post.publishedAt)) return { key: 'scheduled', label: `Scheduled · ${dateLabel(post.publishedAt)}` };
  return { key: 'live', label: 'Live' };
}

/** Admin > Blog: write, publish and manage blog posts (saved as Shopify blog articles). */
export default function BlogPanel() {
  const { data, error, loading, reload, setData } = useAdminQuery('content.posts');
  const [editing, setEditing] = useState(null);
  const [notice, setNotice] = useState(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');

  const posts = useMemo(() => data?.posts || [], [data]);
  const counts = useMemo(() => ({
    all: posts.length,
    live: posts.filter((p) => statusOf(p).key === 'live').length,
    draft: posts.filter((p) => statusOf(p).key === 'draft').length,
    scheduled: posts.filter((p) => statusOf(p).key === 'scheduled').length,
  }), [posts]);
  const shown = posts.filter((p) => (filter === 'all' || statusOf(p).key === filter)
    && (!query || `${p.title} ${p.tags.join(' ')}`.toLowerCase().includes(query.toLowerCase())));

  const onSaved = (post, rebuilding) => {
    setData((d) => {
      const list = d?.posts || [];
      const exists = list.some((p) => p.id === post.id);
      return { ...d, posts: exists ? list.map((p) => (p.id === post.id ? post : p)) : [post, ...list] };
    });
    clearContentCache();
    const live = statusOf(post).key === 'live';
    setNotice({
      type: 'success',
      text: live
        ? `"${post.title}" is live at /blog/${post.handle}.${rebuilding ? ' Google-ready page is being rebuilt (2–3 minutes).' : ''}`
        : `"${post.title}" saved as ${statusOf(post).label.toLowerCase()}.`,
    });
  };

  const remove = async (post) => {
    if (!window.confirm(`Delete "${post.title}" for good? This cannot be undone.`)) return;
    try {
      await adminApi('content.postDelete', { id: post.id });
      setData((d) => ({ ...d, posts: d.posts.filter((p) => p.id !== post.id) }));
      clearContentCache();
      setEditing(null);
      setNotice({ type: 'success', text: `"${post.title}" deleted.` });
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  if (editing) {
    return (
      <PostEditor
        key={editing.id || 'new'}
        initial={editing}
        onBack={() => setEditing(null)}
        onSaved={(post, rebuilding) => { onSaved(post, rebuilding); setEditing(post); }}
        onDelete={remove}
      />
    );
  }

  return (
    <div className="biz-panel">
      <PanelHead title="Blog" hint="Write gift guides, tips and stories. Posts appear on /blog and help customers find you on Google and AI search.">
        <button type="button" className="btn btn-outline" onClick={reload} disabled={loading}><RefreshCw size={15} /> Refresh</button>
        <button type="button" className="btn btn-primary" onClick={() => setEditing({ ...EMPTY })}><Plus size={15} /> New post</button>
      </PanelHead>
      <Notice notice={notice} onClose={() => setNotice(null)} />
      <LoadError error={error} onRetry={reload} />
      {data && !data.rebuildConfigured && counts.live > 0 && (
        <div className="admin-note">
          <FileText size={16} />
          <span>
            Posts show on the site straight away. To also give Google a ready-made page and sitemap entry right after publishing,
            add a Vercel <b>Deploy Hook</b> URL as <code>VERCEL_DEPLOY_HOOK_URL</code> in Vercel settings (steps in docs/ADMIN-SETUP.md). Otherwise that happens on the next deploy.
          </span>
        </div>
      )}

      <section className="biz-card">
        <div className="biz-card-head blog-toolbar">
          <div className="biz-chips">
            {[['all', 'All'], ['live', 'Live'], ['draft', 'Drafts'], ['scheduled', 'Scheduled']].map(([k, label]) => (
              <button key={k} type="button" className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{label} ({counts[k]})</button>
            ))}
          </div>
          <label className="blog-search">
            <Search size={15} />
            <input className="input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search posts" aria-label="Search posts" />
          </label>
        </div>
        {loading && !data && <Loading />}
        {data && !posts.length && (
          <Empty icon={<FileText size={22} />} title="No blog posts yet">
            Start with a gift guide your customers ask about, like “Best anniversary gifts under ₹999”.
          </Empty>
        )}
        {data && posts.length > 0 && !shown.length && <Empty icon={<Search size={22} />} title="No posts match" />}
        {shown.length > 0 && (
          <ul className="blog-list">
            {shown.map((p) => {
              const st = statusOf(p);
              return (
                <li key={p.id}>
                  <button type="button" className="blog-row" onClick={() => setEditing(p)}>
                    <span className="blog-thumb">{p.image ? <img src={p.image.url} alt="" loading="lazy" /> : <ImageIcon size={18} />}</span>
                    <span className="blog-row-main">
                      <b>{p.title}</b>
                      <small>/blog/{p.handle} · {p.readingMinutes} min read{p.tags.length ? ` · ${p.tags.join(', ')}` : ''}</small>
                    </span>
                    <span className={`blog-status s-${st.key}`}>{st.label}</span>
                    <small className="blog-date">{dateLabel(p.publishedAt || p.updatedAt)}</small>
                  </button>
                  {st.key === 'live' && (
                    <a className="biz-icon-btn" href={`/blog/${p.handle}`} target="_blank" rel="noreferrer" aria-label={`View ${p.title}`}><ExternalLink size={15} /></a>
                  )}
                  <button type="button" className="biz-icon-btn" onClick={() => remove(p)} aria-label={`Delete ${p.title}`}><Trash2 size={15} /></button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function PostEditor({ initial, onBack, onSaved, onDelete }) {
  const [post, setPost] = useState(() => ({
    ...EMPTY,
    ...initial,
    publishDate: toLocalInput(initial.publishedAt),
    tags: initial.tags || [],
  }));
  const [slugTouched, setSlugTouched] = useState(Boolean(initial.id));
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState(null);
  const [tagDraft, setTagDraft] = useState('');
  const [preview, setPreview] = useState(false);

  const set = (patch) => setPost((p) => ({ ...p, ...patch }));
  const words = textOf(post.body).split(' ').filter(Boolean).length;
  const seoTitle = post.seoTitle || post.title;
  const seoDesc = post.seoDescription || post.summary || textOf(post.body).slice(0, 160);

  const setTitle = (title) => set(slugTouched ? { title } : { title, handle: slugify(title) });

  const addTag = () => {
    const t = tagDraft.trim();
    if (t && !post.tags.includes(t)) set({ tags: [...post.tags, t].slice(0, 15) });
    setTagDraft('');
  };

  const uploadCover = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const dataUrl = await fileToImageDataUrl(file);
      const { url } = await adminApi('content.upload', { dataUrl, filename: post.handle || file.name });
      set({ image: { url, alt: post.image?.alt || post.title } });
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setUploading(false);
    }
  };

  const save = async (published) => {
    setSaving(true);
    setNotice(null);
    try {
      const body = {
        ...post,
        published,
        publishDate: published && post.publishDate ? new Date(post.publishDate).toISOString() : null,
      };
      const { post: saved, rebuilding } = await adminApi('content.postSave', body);
      onSaved(saved, rebuilding);
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const isScheduled = inFuture(post.publishDate);

  return (
    <div className="biz-panel blog-editor">
      <div className="biz-head">
        <div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onBack}><ArrowLeft size={15} /> All posts</button>
          <h1>{initial.id ? 'Edit post' : 'New post'}</h1>
        </div>
        <div className="biz-head-actions">
          <button type="button" className="btn btn-outline" onClick={() => setPreview((v) => !v)}><Eye size={15} /> {preview ? 'Edit' : 'Preview'}</button>
          <button type="button" className="btn btn-outline" onClick={() => save(false)} disabled={saving}><Save size={15} /> {post.published ? 'Unpublish' : 'Save draft'}</button>
          <button type="button" className="btn btn-primary" onClick={() => save(true)} disabled={saving || !post.title.trim()}>
            {saving ? 'Saving…' : isScheduled ? 'Schedule' : post.published ? 'Update' : 'Publish'}
          </button>
        </div>
      </div>
      <Notice notice={notice} onClose={() => setNotice(null)} />

      <div className="blog-editor-grid">
        <div className="biz-card blog-main">
          {preview ? (
            <article className="blog-preview">
              {post.image && <img src={post.image.url} alt={post.image.alt} />}
              <h1>{post.title || 'Untitled'}</h1>
              {post.summary && <p className="blog-lede">{post.summary}</p>}
              {/* Preview only: the server cleans this HTML with an allow-list before it is saved. */}
              <div className="blog-prose" dangerouslySetInnerHTML={{ __html: post.body }} />
            </article>
          ) : (
            <>
              <label className="admin-field">
                <span>Title</span>
                <input className="input blog-title-input" value={post.title} onChange={(e) => setTitle(e.target.value)} placeholder="Best anniversary gifts under ₹999" maxLength={200} />
              </label>
              <label className="admin-field">
                <span>Short summary (shown on the blog list and Google)</span>
                <textarea className="input" rows={2} value={post.summary} onChange={(e) => set({ summary: e.target.value })} maxLength={400} placeholder="One or two sentences about what the reader will get." />
              </label>
              <div className="admin-field">
                <span>Content · {words} words · {Math.max(1, Math.round(words / 200))} min read</span>
                <RichTextEditor value={post.body} onChange={(body) => set({ body })} docKey={initial.id || 'new'} onError={(text) => setNotice({ type: 'error', text })} />
              </div>
            </>
          )}
        </div>

        <aside className="blog-side">
          <section className="biz-card">
            <h2>Cover photo</h2>
            {post.image ? (
              <div className="blog-cover">
                <img src={post.image.url} alt={post.image.alt} />
                <button type="button" className="biz-icon-btn" onClick={() => set({ image: null })} aria-label="Remove cover photo"><X size={15} /></button>
              </div>
            ) : (
              <p className="admin-hint">1200 × 630 px looks best on Google, WhatsApp and Facebook.</p>
            )}
            <label className={`btn btn-outline btn-sm admin-upload ${uploading ? 'busy' : ''}`}>
              <Upload size={14} /> {uploading ? 'Uploading…' : post.image ? 'Change photo' : 'Upload photo'}
              <input type="file" accept="image/*" hidden onChange={uploadCover} disabled={uploading} />
            </label>
            {post.image && (
              <label className="admin-field">
                <span>Photo description (alt text)</span>
                <input className="input" value={post.image.alt} onChange={(e) => set({ image: { ...post.image, alt: e.target.value } })} />
              </label>
            )}
          </section>

          <section className="biz-card">
            <h2>Publishing</h2>
            <label className="admin-field">
              <span>URL</span>
              <div className="blog-slug"><small>/blog/</small>
                <input className="input" value={post.handle} onChange={(e) => { setSlugTouched(true); set({ handle: slugify(e.target.value) }); }} placeholder="best-anniversary-gifts" />
              </div>
            </label>
            <label className="admin-field">
              <span>Publish date (leave empty for now; a future date schedules it)</span>
              <input className="input" type="datetime-local" value={post.publishDate} onChange={(e) => set({ publishDate: e.target.value })} />
            </label>
            <label className="admin-field">
              <span>Author</span>
              <input className="input" value={post.author} onChange={(e) => set({ author: e.target.value })} placeholder="Team Preeti & You" maxLength={80} />
            </label>
            <div className="admin-field">
              <span>Tags</span>
              <div className="blog-tags">
                {post.tags.map((t) => (
                  <button key={t} type="button" onClick={() => set({ tags: post.tags.filter((x) => x !== t) })} aria-label={`Remove tag ${t}`}>{t} <X size={12} /></button>
                ))}
                <input className="input" value={tagDraft} onChange={(e) => setTagDraft(e.target.value)} placeholder="Add tag + Enter"
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTag(); } }} onBlur={addTag} />
              </div>
            </div>
          </section>

          <section className="biz-card">
            <h2>Google preview</h2>
            <div className="blog-serp">
              <small>www.preetiandyou.com › blog › {post.handle || '…'}</small>
              <b>{(seoTitle || 'Post title').slice(0, 60)}{seoTitle.length > 60 ? '…' : ''}</b>
              <p>{seoDesc.slice(0, 160) || 'The summary appears here.'}{seoDesc.length > 160 ? '…' : ''}</p>
            </div>
            <label className="admin-field">
              <span>SEO title ({(post.seoTitle || '').length}/70, optional)</span>
              <input className="input" value={post.seoTitle} onChange={(e) => set({ seoTitle: e.target.value })} maxLength={70} placeholder={post.title} />
            </label>
            <label className="admin-field">
              <span>SEO description ({(post.seoDescription || '').length}/160, optional)</span>
              <textarea className="input" rows={3} value={post.seoDescription} onChange={(e) => set({ seoDescription: e.target.value })} maxLength={170} placeholder={post.summary} />
            </label>
          </section>

          {initial.id && (
            <section className="biz-card blog-danger">
              {statusOf(initial).key === 'live' && (
                <a className="btn btn-ghost btn-sm" href={`/blog/${initial.handle}`} target="_blank" rel="noreferrer"><ExternalLink size={14} /> View on site</a>
              )}
              <button type="button" className="btn btn-ghost btn-sm danger" onClick={() => onDelete(initial)}><Trash2 size={14} /> Delete post</button>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
