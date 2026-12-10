import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check, Clapperboard, Copy, Download, Film, Image as ImageIcon, Mic, Pause, Play,
  Search, Smartphone, Square, Trash2, Upload, X,
} from 'lucide-react';
import { fetchAllProducts, isShopifyConfigured } from '../../lib/shopify';
import {
  SIZES, THEMES, audioDuration, buildCaption, buildHashtags, canvasToBlob, downloadBlob, drawCreative,
  drawReelFrame, formatPrice, loadImage, pickVideoType, playReel, sizedImageUrl, slugify, splitScript, timeScenes,
} from '../../lib/socialStudio';

const MAX_PRODUCTS = 10;

function firstLine(text) {
  return String(text || '').split(/\n+/).map((l) => l.trim()).find(Boolean) || '';
}

/** One post/story preview. Draws itself whenever its inputs change. */
function CreativeCanvas({ format, item, design, registry }) {
  const ref = useRef(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    const canvas = ref.current;
    const { w, h } = SIZES[format];
    canvas.width = w;
    canvas.height = h;
    (async () => {
      try {
        await document.fonts?.ready;
        const image = await loadImage(item.image);
        if (cancelled) return;
        drawCreative(canvas.getContext('2d'), {
          format,
          theme: design.theme,
          image,
          tagline: design.tagline,
          headline: design.headline,
          productTitle: item.title,
          price: design.showPrice ? formatPrice(item.price) : '',
          cta: design.cta,
        });
        setError('');
        registry?.set(`${format}:${item.key}`, canvas);
      } catch (err) {
        if (!cancelled) setError(err.message);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [format, item, design, registry]);

  return (
    <div className={`social-canvas-wrap ${format}`}>
      <canvas ref={ref} className="social-canvas" />
      {error && <div className="social-canvas-error">{error}</div>}
    </div>
  );
}

export default function SocialStudio() {
  const [products, setProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(isShopifyConfigured);
  const [productError, setProductError] = useState(
    isShopifyConfigured ? '' : 'Shopify is not connected, so products cannot be loaded. You can still upload your own photos.'
  );
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState([]); // array of product ids (or upload keys)
  const [uploads, setUploads] = useState([]); // own photos: { key, title, image, price }

  const [script, setScript] = useState('');
  const [headlineOverride, setHeadlineOverride] = useState('');
  const [tagline, setTagline] = useState('Wedding Special Gifts');
  const [cta, setCta] = useState('DM us to order • preetiandyou.com');
  const [theme, setTheme] = useState('wedding');
  const [showPrice, setShowPrice] = useState(true);

  const [voice, setVoice] = useState(null); // { url, name, duration }
  const [output, setOutput] = useState('post');
  const [captionDraft, setCaptionDraft] = useState(null); // null = use the automatic caption
  const [notice, setNotice] = useState(null);

  const [reelState, setReelState] = useState('idle'); // idle | preview | recording
  const [reelProgress, setReelProgress] = useState(0);
  const [reelFile, setReelFile] = useState(null); // { url, name, type, size }
  const reelCanvasRef = useRef(null);
  const abortRef = useRef(null);
  const [canvases] = useState(() => new Map());

  useEffect(() => {
    if (!isShopifyConfigured) return undefined;
    let alive = true;
    fetchAllProducts()
      .then((all) => {
        if (!alive) return;
        setProducts(all.filter((p) => !p.tags.includes('hamper-item') && p.images.length));
      })
      .catch((err) => alive && setProductError(err.message || 'Could not load products.'))
      .finally(() => alive && setLoadingProducts(false));
    return () => {
      alive = false;
    };
  }, []);

  // Clean up object URLs
  useEffect(() => () => voice?.url && URL.revokeObjectURL(voice.url), [voice]);
  useEffect(() => () => reelFile?.url && URL.revokeObjectURL(reelFile.url), [reelFile]);
  useEffect(() => () => abortRef.current?.abort(), []);

  const items = useMemo(() => {
    const byId = new Map(products.map((p) => [p.id, p]));
    const own = new Map(uploads.map((u) => [u.key, u]));
    return selected
      .map((id) => {
        const p = byId.get(id);
        if (p) {
          return { key: p.id, title: p.title, price: p.price, image: sizedImageUrl(p.images[0], 1080), product: p };
        }
        return own.get(id) || null;
      })
      .filter(Boolean);
  }, [selected, products, uploads]);

  const headline = headlineOverride || firstLine(script).replace(/\s*[–-]\s*.*$/, '') || 'Preeti & You';
  const design = useMemo(
    () => ({ theme, tagline, headline, cta, showPrice }),
    [theme, tagline, headline, cta, showPrice]
  );

  const autoCaption = useMemo(() => {
    const picked = items.map((it) => it.product || { title: it.title, price: it.price, tags: [], productType: '' });
    return buildCaption({ script, products: picked, hashtags: buildHashtags(script, picked) });
  }, [script, items]);
  const caption = captionDraft ?? autoCaption;

  const scenes = useMemo(() => splitScript(script), [script]);
  const plan = useMemo(() => {
    const timed = timeScenes(scenes.length ? scenes : [headline], voice?.duration);
    return { scenes: timed, total: timed.length ? timed[timed.length - 1].end : 6, theme, headline: tagline, cta, images: [] };
  }, [scenes, voice, theme, tagline, cta, headline]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? products.filter((p) => `${p.title} ${p.productType} ${p.tags.join(' ')}`.toLowerCase().includes(q))
      : products;
    return list.slice(0, 120);
  }, [products, search]);

  const flash = (type, text) => setNotice({ type, text });

  const toggle = (id) => {
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= MAX_PRODUCTS) {
        flash('error', `Pick up to ${MAX_PRODUCTS} products at a time.`);
        return prev;
      }
      return [...prev, id];
    });
  };

  const addOwnPhoto = (event) => {
    const files = [...(event.target.files || [])];
    event.target.value = '';
    const added = files.slice(0, MAX_PRODUCTS).map((file) => ({
      key: `upload-${Date.now()}-${file.name}`,
      title: file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '),
      price: 0,
      image: URL.createObjectURL(file),
    }));
    setUploads((prev) => [...prev, ...added]);
    setSelected((prev) => [...prev, ...added.map((a) => a.key)].slice(0, MAX_PRODUCTS));
  };

  const setVoiceFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const url = URL.createObjectURL(file);
    try {
      const duration = await audioDuration(url);
      if (!Number.isFinite(duration) || duration <= 0) throw new Error('That voice file has no length.');
      if (voice?.url) URL.revokeObjectURL(voice.url);
      setVoice({ url, name: file.name, duration });
      flash('success', `Voice added (${duration.toFixed(1)} seconds). The reel will be exactly this long.`);
    } catch (err) {
      URL.revokeObjectURL(url);
      flash('error', err.message);
    }
  };

  const downloadOne = async (format, item) => {
    const canvas = canvases.get(`${format}:${item.key}`);
    if (!canvas) return;
    try {
      const blob = await canvasToBlob(canvas);
      downloadBlob(blob, `preetiandyou-${format}-${slugify(item.title)}.png`);
    } catch (err) {
      flash('error', err.message);
    }
  };

  const downloadAll = async (format) => {
    for (const item of items) {
      await downloadOne(format, item);
      await new Promise((r) => setTimeout(r, 350));
    }
  };

  const copyCaption = async () => {
    try {
      await navigator.clipboard.writeText(caption);
      flash('success', 'Caption copied. Paste it in Instagram.');
    } catch {
      flash('error', 'Could not copy. Select the caption text and copy it yourself.');
    }
  };

  // Load the product photos for the reel and draw the first frame
  const reelPlan = async () => {
    const images = (await Promise.all(items.map((it) => loadImage(it.image).catch(() => null)))).filter(Boolean);
    await document.fonts?.ready;
    return { ...plan, images };
  };

  useEffect(() => {
    if (output !== 'reel' || reelState !== 'idle') return;
    let cancelled = false;
    const canvas = reelCanvasRef.current;
    if (!canvas) return;
    canvas.width = SIZES.reel.w;
    canvas.height = SIZES.reel.h;
    (async () => {
      const images = (await Promise.all(items.map((it) => loadImage(it.image).catch(() => null)))).filter(Boolean);
      await document.fonts?.ready;
      if (!cancelled) drawReelFrame(canvas.getContext('2d'), Math.min(1.2, plan.total), { ...plan, images });
    })();
    return () => {
      cancelled = true;
    };
  }, [output, plan, items, reelState]);

  const runReel = async (record) => {
    if (!script.trim()) {
      flash('error', 'Paste your script text first.');
      return;
    }
    if (!items.length) {
      flash('error', 'Pick at least one product photo for the reel.');
      return;
    }
    const controller = new AbortController();
    abortRef.current = controller;
    setReelState(record ? 'recording' : 'preview');
    setReelProgress(0);
    try {
      const full = await reelPlan();
      const result = await playReel(reelCanvasRef.current, full, {
        audioUrl: voice?.url,
        record,
        signal: controller.signal,
        onProgress: setReelProgress,
      });
      if (record && result) {
        const ext = result.type.includes('mp4') ? 'mp4' : 'webm';
        if (reelFile?.url) URL.revokeObjectURL(reelFile.url);
        const name = `preetiandyou-reel-${slugify(headline)}.${ext}`;
        setReelFile({ url: URL.createObjectURL(result.blob), name, type: result.type, size: result.blob.size });
        downloadBlob(result.blob, name);
        flash(
          ext === 'mp4' ? 'success' : 'error',
          ext === 'mp4'
            ? 'Reel ready and downloaded as MP4.'
            : 'This browser could only make a WEBM video. Update Chrome or Edge to get an MP4 for Instagram.'
        );
      }
    } catch (err) {
      if (err.name !== 'AbortError') flash('error', err.message);
    } finally {
      setReelState('idle');
      abortRef.current = null;
    }
  };

  const stopReel = () => abortRef.current?.abort();
  const videoType = useMemo(() => pickVideoType(), []);

  return (
    <div className="social-studio">
      <section className="admin-intro">
        <h1>Marketing &amp; Social Media</h1>
        <p>
          Paste your text, add your voice, pick products from the store, and get ready-to-upload Instagram
          <b> posts</b>, <b>stories</b> and <b>reels</b> with a caption and hashtags. Everything is made right here in your
          browser — nothing is posted automatically. Download the files and upload them in the Instagram app.
        </p>
        {notice && (
          <div className={`admin-notice ${notice.type === 'error' ? 'error' : 'success'}`}>
            {notice.text}
            <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss message">×</button>
          </div>
        )}
      </section>

      <div className="social-layout">
        <div className="social-inputs">
          <section className="social-panel">
            <h2><span className="social-step">1</span> Your text</h2>
            <label className="admin-field">
              <span>Script / message (each line becomes one reel scene)</span>
              <textarea
                className="input social-textarea"
                rows={9}
                placeholder={'Preeti and You – Wedding Special Gifts 💍❤️\n\nAre you planning a wedding?\n…'}
                value={script}
                onChange={(e) => setScript(e.target.value)}
              />
            </label>
            <div className="social-row">
              <label className="admin-field">
                <span>Headline on post/story</span>
                <input className="input" value={headlineOverride} placeholder={headline} onChange={(e) => setHeadlineOverride(e.target.value)} />
              </label>
              <label className="admin-field">
                <span>Small line on top</span>
                <input className="input" value={tagline} onChange={(e) => setTagline(e.target.value)} />
              </label>
            </div>
            <div className="social-row">
              <label className="admin-field">
                <span>Call to action</span>
                <input className="input" value={cta} onChange={(e) => setCta(e.target.value)} />
              </label>
              <label className="admin-field">
                <span>Colour theme</span>
                <select className="input" value={theme} onChange={(e) => setTheme(e.target.value)}>
                  {Object.entries(THEMES).map(([key, t]) => <option key={key} value={key}>{t.name}</option>)}
                </select>
              </label>
            </div>
            <label className="social-check">
              <input type="checkbox" checked={showPrice} onChange={(e) => setShowPrice(e.target.checked)} /> Show price on post/story
            </label>
          </section>

          <section className="social-panel">
            <h2><span className="social-step">2</span> Your voice <small>(for the reel)</small></h2>
            <div className="social-voice">
              <label className="btn btn-outline btn-sm">
                <Mic size={14} /> {voice ? 'Change voice file' : 'Upload voice (MP3 / M4A / WAV)'}
                <input type="file" accept="audio/*,.mp3,.m4a,.wav,.mpeg" hidden onChange={setVoiceFile} />
              </label>
              {voice ? (
                <div className="social-voice-info">
                  <b>{voice.name}</b> · {voice.duration.toFixed(1)}s
                  <audio controls src={voice.url} />
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setVoice(null)}><Trash2 size={14} /> Remove</button>
                </div>
              ) : (
                <p className="admin-hint">No voice? The reel still works, without sound — add music later in Instagram.</p>
              )}
            </div>
          </section>

          <section className="social-panel">
            <h2><span className="social-step">3</span> Products <small>({items.length}/{MAX_PRODUCTS} picked)</small></h2>
            {items.length > 0 && (
              <div className="social-chips">
                {items.map((it) => (
                  <span className="social-chip" key={it.key}>
                    <img src={it.image} alt="" />
                    {it.title}
                    <button type="button" aria-label={`Remove ${it.title}`} onClick={() => toggle(it.key)}><X size={13} /></button>
                  </span>
                ))}
              </div>
            )}
            <div className="social-search">
              <Search size={15} />
              <input className="input" placeholder="Search products — e.g. wedding, bridesmaid, frame" value={search} onChange={(e) => setSearch(e.target.value)} />
              <label className="btn btn-outline btn-sm">
                <Upload size={14} /> Own photo
                <input type="file" accept="image/*" multiple hidden onChange={addOwnPhoto} />
              </label>
            </div>
            {productError && <p className="social-error">{productError}</p>}
            {loadingProducts ? (
              <div className="spinner" />
            ) : (
              <div className="social-products">
                {filtered.map((p) => {
                  const on = selected.includes(p.id);
                  return (
                    <button type="button" key={p.id} className={`social-product ${on ? 'on' : ''}`} onClick={() => toggle(p.id)} aria-pressed={on}>
                      <img src={sizedImageUrl(p.images[0], 240)} alt="" loading="lazy" />
                      <span className="social-product-title">{p.title}</span>
                      <span className="social-product-price">{formatPrice(p.price)}</span>
                      {on && <span className="social-product-tick"><Check size={14} /></span>}
                    </button>
                  );
                })}
                {!filtered.length && <p className="admin-hint">No products match “{search}”.</p>}
              </div>
            )}
          </section>
        </div>

        <div className="social-outputs">
          <div className="social-tabs" role="tablist">
            {[
              ['post', <><Square size={14} /> Post</>],
              ['story', <><Smartphone size={14} /> Story</>],
              ['reel', <><Film size={14} /> Reel</>],
              ['caption', <><Copy size={14} /> Caption</>],
            ].map(([key, label]) => (
              <button key={key} type="button" role="tab" aria-selected={output === key} className={output === key ? 'on' : ''} onClick={() => setOutput(key)}>
                {label}
              </button>
            ))}
          </div>

          {(output === 'post' || output === 'story') && (
            <section className="social-panel">
              <div className="social-out-head">
                <div>
                  <h2>{output === 'post' ? 'Instagram posts' : 'Instagram stories'}</h2>
                  <p className="admin-hint">{SIZES[output].label} · one per product · PNG</p>
                </div>
                {items.length > 1 && (
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => downloadAll(output)}><Download size={14} /> Download all</button>
                )}
              </div>
              {!items.length ? (
                <div className="social-empty"><ImageIcon size={22} /> Pick products in step 3 to see your {output}s here.</div>
              ) : (
                <div className={`social-creatives ${output}`}>
                  {items.map((it) => (
                    <figure key={`${output}:${it.key}`} className="social-creative">
                      <CreativeCanvas
                        format={output}
                        item={it}
                        design={design}
                        registry={canvases}
                      />
                      <figcaption>
                        <span>{it.title}</span>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => downloadOne(output, it)}><Download size={14} /> PNG</button>
                      </figcaption>
                    </figure>
                  ))}
                </div>
              )}
            </section>
          )}

          {output === 'reel' && (
            <section className="social-panel">
              <div className="social-out-head">
                <div>
                  <h2>Instagram reel</h2>
                  <p className="admin-hint">
                    {SIZES.reel.label} · {plan.scenes.length} scenes · {plan.total.toFixed(1)}s
                    {voice ? ' · synced to your voice' : ' · no voice'}
                  </p>
                </div>
              </div>
              <div className="social-reel">
                <div className="social-canvas-wrap reel">
                  <canvas ref={reelCanvasRef} className="social-canvas" />
                </div>
                <div className="social-reel-side">
                  <div className="social-reel-actions">
                    {reelState === 'idle' ? (
                      <>
                        <button type="button" className="btn btn-outline" onClick={() => runReel(false)}><Play size={15} /> Preview</button>
                        <button type="button" className="btn btn-primary" onClick={() => runReel(true)} disabled={!videoType}>
                          <Clapperboard size={15} /> Make reel &amp; download
                        </button>
                      </>
                    ) : (
                      <button type="button" className="btn btn-outline" onClick={stopReel}><Pause size={15} /> Stop</button>
                    )}
                  </div>
                  {reelState !== 'idle' && (
                    <div className="social-progress">
                      <div style={{ width: `${Math.round(reelProgress * 100)}%` }} />
                      <span>{reelState === 'recording' ? 'Recording' : 'Playing'} · {Math.round(reelProgress * 100)}%</span>
                    </div>
                  )}
                  {reelState === 'recording' && (
                    <p className="admin-hint">Recording happens in real time — keep this tab open and in front until it finishes.</p>
                  )}
                  {!videoType && <p className="social-error">This browser cannot record video. Open the admin in Chrome or Edge on a computer.</p>}
                  {videoType && !videoType.includes('mp4') && (
                    <p className="social-error">This browser records WEBM, not MP4. Instagram needs MP4 — please use the latest Chrome or Edge.</p>
                  )}
                  {reelFile && (
                    <div className="social-reel-file">
                      <video src={reelFile.url} controls playsInline />
                      <a className="btn btn-outline btn-sm" href={reelFile.url} download={reelFile.name}><Download size={14} /> Download again ({(reelFile.size / 1048576).toFixed(1)} MB)</a>
                    </div>
                  )}
                  <ol className="social-scenes">
                    {plan.scenes.map((s, i) => (
                      <li key={i}><b>{s.start.toFixed(1)}s</b> {s.text}</li>
                    ))}
                  </ol>
                </div>
              </div>
            </section>
          )}

          {output === 'caption' && (
            <section className="social-panel">
              <div className="social-out-head">
                <div>
                  <h2>Caption &amp; hashtags</h2>
                  <p className="admin-hint">Made from your text and the picked products. Edit it as you like.</p>
                </div>
                <div className="social-reel-actions">
                  {captionDraft !== null && (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCaptionDraft(null)}>Reset</button>
                  )}
                  <button type="button" className="btn btn-primary btn-sm" onClick={copyCaption}><Copy size={14} /> Copy</button>
                </div>
              </div>
              <textarea
                className="input social-textarea social-caption"
                rows={18}
                value={caption}
                onChange={(e) => setCaptionDraft(e.target.value)}
              />
              <p className="admin-hint">{caption.length}/2200 characters · {(caption.match(/#\w+/g) || []).length}/30 hashtags</p>
            </section>
          )}

          <section className="social-panel social-howto">
            <h2>How to post on Instagram</h2>
            <ol>
              <li>Download the post, story or reel above (it saves to your Downloads folder).</li>
              <li>Send it to your phone (WhatsApp to yourself, Google Drive or a USB cable), or use instagram.com on the computer.</li>
              <li>In Instagram tap <b>+</b> → Post / Story / Reel, choose the file, and paste the caption from the Caption tab.</li>
            </ol>
          </section>
        </div>
      </div>
    </div>
  );
}
