// Collage frame builder on a product page (see src/lib/collage.js):
// 1 frame colour → 2 size → 3 collage design → 4 photos and text → 5 preview, then the page's
// Add to Bag / Buy it now call prepare(), which uploads the cropped photos and the print-ready
// artwork and returns the cart line notes.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Crop, Eye, ImagePlus, Loader2, RefreshCw, RotateCw, Trash2, X } from 'lucide-react';
import { momentApi } from '../lib/momentApi';
import { clampCrop, customAttributes, customiserFor, drawCrop, MAX_ZOOM, NO_CROP, TEXT_MAX } from '../lib/customiser';
import { drawFramed, drawPrint, FRAMES, PATTERNS, PATTERN_BY_ID, sizeHint, sizeRatio, slotsFor } from '../lib/collage';
import '../styles/customiser.css';

const LOAD_MAX = 2400; // long side kept in memory while editing
const PHOTO_LONG = 1800; // long side of each uploaded photo
const PRINT_WIDTH = 1800; // width of the uploaded print artwork

let nextId = 1;

async function loadPhoto(file) {
  if (!file?.type?.startsWith('image/') || file.type === 'image/svg+xml') throw new Error('Please pick photos (JPG, PNG or WebP).');
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not open one of the photos. Please try another.'));
      el.src = url;
    });
    const scale = Math.min(1, LOAD_MAX / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * scale));
    c.height = Math.max(1, Math.round(img.naturalHeight * scale));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function croppedCanvas(img, aspect, crop, width) {
  const c = document.createElement('canvas');
  c.width = Math.round(width);
  c.height = Math.round(width / aspect);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  drawCrop(ctx, img, aspect, crop, c.width);
  return c;
}

async function upload(canvas, quality = 0.9) {
  const { url } = await momentApi('customPhoto', { dataUrl: canvas.toDataURL('image/jpeg', quality) });
  return url;
}

const fontsReady = async () => {
  try {
    await Promise.all([document.fonts?.load('700 40px Caveat'), document.fonts?.load('500 20px Outfit')]);
  } catch { /* drawing still works with fallback fonts */ }
};

/** Which product option is the size, and which (if any) the frame colour. */
function optionNames(product) {
  const names = Object.keys(product.options || {});
  const size = names.find((n) => /size/i.test(n)) || names.find((n) => (product.options[n] || []).some((v) => /\d\s*[x×]\s*\d/i.test(v))) || null;
  const frame = names.find((n) => /frame|colou?r/i.test(n) && n !== size) || null;
  return { size, frame };
}

/* ------------------------------------------------------------------ crop editor */

function CropEditor({ photo, slot, onCancel, onSave, onReplace, onRemove }) {
  const aspect = slot.aspect;
  const [crop, setCrop] = useState(() => clampCrop(photo.img, aspect, photo.crop));
  const canvasRef = useRef(null);
  const drag = useRef(null);
  const width = Math.min(300, (typeof window !== 'undefined' ? window.innerWidth : 360) - 64);
  const height = width / aspect;
  const shown = Math.min(1, 340 / height); // very tall slots shrink to fit
  const w = width * shown;
  const h = height * shown;

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#222';
    ctx.fillRect(0, 0, c.width, c.height);
    drawCrop(ctx, photo.img, aspect, crop, c.width);
  }, [crop, photo.img, aspect, w, h]);

  const update = (patch) => setCrop((c) => clampCrop(photo.img, aspect, { ...c, ...patch }));
  const onDown = (e) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, start: crop };
  };
  const onMove = (e) => {
    if (!drag.current) return;
    const { x, y, start } = drag.current;
    update({ x: start.x + (e.clientX - x) / w, y: start.y + (e.clientY - y) / h });
  };
  const onUp = () => { drag.current = null; };

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onCancel(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  return (
    <div className="pc-modal" role="dialog" aria-modal="true" aria-label="Adjust your photo">
      <div className="pc-sheet">
        <div className="pc-sheet-head">
          <b>Adjust your photo</b>
          <button type="button" className="pc-x" onClick={onCancel} aria-label="Close"><X size={18} /></button>
        </div>
        <p className="pc-hint">Drag to move it, use the slider to zoom. What is inside the shape gets printed.</p>
        <div
          className={`pc-crop shape-${slot.shape}`}
          style={{ width: w, height: h }}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onWheel={(e) => update({ zoom: crop.zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08) })}
        >
          <canvas ref={canvasRef} style={{ width: w, height: h }} />
          <span className="pc-mask" aria-hidden="true" />
          {slot.shape === 'hex' && (
            <svg className="pc-mask-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <path fillRule="evenodd" d="M0 0H100V100H0Z M50 0L100 25L100 75L50 100L0 75L0 25Z" fill="#000" fillOpacity="0.5" />
              <path d="M50 0L100 25L100 75L50 100L0 75L0 25Z" fill="none" stroke="#fff" strokeWidth="1" vectorEffect="non-scaling-stroke" />
            </svg>
          )}
          <span className="pc-grid" aria-hidden="true" />
        </div>
        <div className="pc-tools">
          <button type="button" className="pc-tool" onClick={() => update({ rotate: crop.rotate + 90 })} aria-label="Rotate"><RotateCw size={18} /></button>
          <input type="range" min="1" max={MAX_ZOOM} step="0.01" value={crop.zoom} onChange={(e) => update({ zoom: Number(e.target.value) })} aria-label="Zoom" />
          <button type="button" className="pc-tool pc-reset" onClick={() => setCrop(clampCrop(photo.img, aspect, NO_CROP))}>Reset</button>
        </div>
        <div className="pc-sheet-more">
          <button type="button" className="link" onClick={onReplace}><RefreshCw size={14} /> Change photo</button>
          <button type="button" className="link danger" onClick={onRemove}><Trash2 size={14} /> Remove</button>
        </div>
        <div className="pc-sheet-actions">
          <button type="button" className="btn btn-outline" onClick={onCancel}>Cancel</button>
          <button type="button" className="btn btn-primary" onClick={() => onSave(crop)}><Crop size={16} /> Crop &amp; save</button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ small canvases */

/** Draws with `draw(canvas)` whenever deps change; shows it as an <img>. */
function Drawn({ draw, alt, className }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let live = true;
    const id = requestAnimationFrame(() => {
      if (!live) return;
      const c = draw(document.createElement('canvas'));
      setSrc(c.toDataURL('image/jpeg', 0.86));
    });
    return () => { live = false; cancelAnimationFrame(id); };
  }, [draw]);
  return src ? <img className={className} src={src} alt={alt} /> : <span className={`${className} pc-drawing`} />;
}

function Step({ n, title, done, children }) {
  return (
    <div className="cb-step">
      <div className="cb-step-head"><span className={`cb-n ${done ? 'done' : ''}`}>{done ? <Check size={13} /> : n}</span><b>{title}</b></div>
      {children}
    </div>
  );
}

/* ---------------------------------------------------------------------- builder */

export default function CollageBuilder({ product, selected, onSelect, apiRef }) {
  const names = useMemo(() => optionNames(product), [product]);
  const sizes = names.size ? product.options[names.size] || [] : [];
  const sizeValue = names.size ? selected[names.size] || sizes[0] : '';
  const ratio = sizeRatio(sizeValue);
  const frameValues = names.frame ? product.options[names.frame] || [] : [];
  const [frameNote, setFrameNote] = useState('black');
  const frame = names.frame
    ? (/white/i.test(selected[names.frame] || frameValues[0] || '') ? 'white' : 'black')
    : frameNote;
  // A product made for one design opens with it chosen and shows no gallery.
  const fixed = useMemo(() => {
    const id = customiserFor(product)?.design;
    return id && PATTERN_BY_ID[id] ? id : '';
  }, [product]);
  const [patternId, setPatternId] = useState(fixed);
  const pattern = PATTERN_BY_ID[patternId] || null;
  const [photos, setPhotos] = useState([]); // by slot index; kept when the design changes
  const [texts, setTexts] = useState({});
  const [editing, setEditing] = useState(null);
  const [big, setBig] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [fontsLoaded, setFontsLoaded] = useState(false);
  const fileRef = useRef(null);
  const pickTo = useRef(null);
  const stepRefs = { design: useRef(null), photos: useRef(null) };

  useEffect(() => { fontsReady().then(() => setFontsLoaded(true)); }, []);

  const slots = useMemo(() => (pattern ? slotsFor(pattern, ratio) : []), [pattern, ratio]);
  const count = slots.length;
  const used = photos.slice(0, count);
  const added = used.filter(Boolean).length;

  // Each photo's crop is kept valid for its slot (slots change shape with the design and size).
  const fitted = useMemo(() => used.map((p, i) => (p ? { ...p, crop: clampCrop(p.img, slots[i].aspect, p.crop) } : null)), [used, slots]);

  const pricesBySize = useMemo(() => {
    const out = {};
    for (const v of product.variants || []) {
      const s = v.options?.[names.size];
      if (s && (out[s] == null || v.price < out[s])) out[s] = v.price;
    }
    return out;
  }, [product.variants, names.size]);

  const choosePattern = (id) => {
    setPatternId(id);
    setError('');
    setTimeout(() => stepRefs.photos.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  };

  /* photos */
  const addFiles = async (files) => {
    setError('');
    const list = [...(files || [])];
    if (!list.length || !pattern) return;
    const target = pickTo.current;
    const free = target != null ? [target] : Array.from({ length: count }, (_, i) => i).filter((i) => !photos[i]);
    if (!free.length) { setError(`All ${count} photos are added. Tap a photo to change it.`); return; }
    if (list.length > free.length) setError(`This design has room for ${free.length} more, so we took the first ${free.length}.`);
    setBusy('Opening your photos…');
    try {
      for (let i = 0; i < Math.min(list.length, free.length); i += 1) {
        try {
          const img = await loadPhoto(list[i]);
          const slot = slots[free[i]];
          const photo = { id: nextId++, img, crop: clampCrop(img, slot.aspect, NO_CROP) };
          setPhotos((all) => { const next = [...all]; next[free[i]] = photo; return next; });
        } catch (err) {
          setError(err.message);
        }
      }
    } finally {
      setBusy('');
    }
  };

  const openPicker = (index = null) => {
    pickTo.current = index;
    const input = fileRef.current;
    if (!input) return;
    input.multiple = index == null;
    input.value = '';
    input.click();
  };

  const setPhoto = (index, photo) => setPhotos((all) => { const next = [...all]; next[index] = photo; return next; });

  /* drawing */
  const drawThumb = useCallback((p) => (canvas) => drawFramed(canvas, {
    pattern: p, ratio, frame, width: 260, photos: fitted, useExamples: true,
  }), [ratio, frame, fitted]);
  const thumbDrawers = useMemo(() => (fixed ? {} : Object.fromEntries(PATTERNS.map((p) => [p.id, drawThumb(p)]))), [fixed, drawThumb, fontsLoaded]); // eslint-disable-line react-hooks/exhaustive-deps

  const drawPreview = useCallback((canvas, width = 640) => drawFramed(canvas, {
    pattern, ratio, frame, width, photos: fitted, texts, wall: true,
  }), [pattern, ratio, frame, fitted, texts, fontsLoaded]); // eslint-disable-line react-hooks/exhaustive-deps

  const slotThumb = useCallback((i) => {
    const p = fitted[i];
    if (!p) return '';
    return croppedCanvas(p.img, slots[i].aspect, p.crop, 160).toDataURL('image/jpeg', 0.8);
  }, [fitted, slots]);

  /* buying */
  const prepare = useCallback(async () => {
    if (!pattern) {
      stepRefs.design.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      const msg = 'Please pick a collage design first.';
      setError(msg);
      throw new Error(msg);
    }
    const missing = fitted.filter((p) => !p).length + Math.max(0, count - fitted.length);
    if (missing) {
      const msg = `Please add ${missing} more ${missing === 1 ? 'photo' : 'photos'} (${count - missing}/${count} added).`;
      setError(msg);
      throw new Error(msg);
    }
    setError('');
    try {
      await fontsReady();
      const urls = [];
      for (let i = 0; i < count; i += 1) {
        setBusy(`Uploading your photos… ${i + 1}/${count}`);
        const p = fitted[i];
        const a = slots[i].aspect;
        urls.push(await upload(croppedCanvas(p.img, a, p.crop, a >= 1 ? PHOTO_LONG : PHOTO_LONG * a)));
      }
      setBusy('Saving your design…');
      let print = '';
      try {
        print = await upload(drawPrint(document.createElement('canvas'), { pattern, ratio, width: PRINT_WIDTH, photos: fitted, texts }), 0.88);
      } catch { /* every photo is saved; the designer can rebuild it */ }
      const details = [
        { key: 'Frame', value: FRAMES[frame].label },
        { key: 'Design', value: pattern.name },
        ...pattern.texts.map((t) => ({ key: t.label, value: texts[t.key] || '' })),
      ];
      // A size and frame chosen as variants already show on the line.
      return customAttributes({ photos: urls, details: names.frame ? details.slice(1) : details, preview: print });
    } catch (err) {
      const msg = err.message || 'Could not upload your photos. Please try again.';
      setError(msg);
      throw new Error(msg);
    } finally {
      setBusy('');
    }
  }, [pattern, fitted, count, slots, ratio, texts, frame, names.frame]); // eslint-disable-line react-hooks/exhaustive-deps

  const reset = useCallback(() => {
    setPhotos([]);
    setTexts({});
    setPatternId(fixed);
    setError('');
  }, [fixed]);

  useEffect(() => {
    if (apiRef) apiRef.current = { prepare, reset };
  }, [apiRef, prepare, reset]);

  return (
    <section className="cb" id="customise" aria-label="Make your collage frame">
      <Step n={1} title="Choose your frame" done>
        <div className="cb-frames">
          {(names.frame ? frameValues : ['Black', 'White']).map((label) => {
            const key = /white/i.test(label) ? 'white' : 'black';
            const on = frame === key;
            return (
              <button
                type="button"
                key={label}
                className={`cb-frame ${on ? 'on' : ''}`}
                aria-pressed={on}
                onClick={() => (names.frame ? onSelect(names.frame, label) : setFrameNote(key))}
              >
                <span className={`cb-swatch ${key}`} />
                {label} frame
              </button>
            );
          })}
        </div>
      </Step>

      <Step n={2} title="Choose the size" done={Boolean(sizeValue)}>
        {sizes.length ? (
          <div className="cb-sizes">
            {sizes.map((s) => (
              <button type="button" key={s} className={`cb-size ${s === sizeValue ? 'on' : ''}`} aria-pressed={s === sizeValue} onClick={() => onSelect(names.size, s)}>
                <span className="cb-size-box" style={{ aspectRatio: String(sizeRatio(s)) }} />
                <b>{s}</b>
                {sizeHint(s) && <em>{sizeHint(s)}</em>}
                {pricesBySize[s] != null && <small>₹{Math.round(pricesBySize[s]).toLocaleString('en-IN')}</small>}
              </button>
            ))}
          </div>
        ) : <p className="pc-hint left">One size.</p>}
      </Step>

      {!fixed && (
      <div ref={stepRefs.design}>
        <Step n={3} title="Pick a collage design" done={Boolean(pattern)}>
          <div className="cb-patterns">
            {PATTERNS.map((p) => (
              <button type="button" key={p.id} className={`cb-pattern ${p.id === patternId ? 'on' : ''}`} aria-pressed={p.id === patternId} onClick={() => choosePattern(p.id)}>
                <Drawn draw={thumbDrawers[p.id]} alt="" className="cb-thumb" />
                <b>{p.name}</b>
                <small>{slotsFor(p, ratio).length} {slotsFor(p, ratio).length === 1 ? 'photo' : 'photos'}</small>
              </button>
            ))}
          </div>
        </Step>
      </div>
      )}

      <div ref={stepRefs.photos}>
        {pattern && (
          <Step n={fixed ? 3 : 4} title={`Add ${count} ${count === 1 ? 'photo' : 'photos'}`} done={added === count}>
            <div className="pc-head">
              <button type="button" className="pc-all" onClick={() => openPicker(null)} disabled={added === count}>
                <ImagePlus size={16} /> {count === 1 ? 'Choose your photo' : added ? 'Add the rest' : 'Select all photos at once'}
              </button>
              <span className={`pc-count ${added === count ? 'full' : ''}`}>{added}/{count}</span>
            </div>
            <p className="pc-hint left">Each photo is cut to its shape in the design. Tap one to move, zoom or change it.</p>
            <div className="pc-slots">
              {slots.map((s, i) => (
                <div className="pc-slot" key={i}>
                  {fitted[i] ? (
                    <button type="button" className={`pc-photo shape-${s.shape}`} onClick={() => setEditing(i)} aria-label={`Adjust photo ${i + 1}`}>
                      <img src={slotThumb(i)} alt="" style={{ aspectRatio: String(s.aspect) }} />
                      <span className="pc-edit"><Crop size={12} /> {i + 1}</span>
                    </button>
                  ) : (
                    <button type="button" className={`pc-empty shape-${s.shape}`} style={{ aspectRatio: String(s.aspect) }} onClick={() => openPicker(i)} aria-label={`Add photo ${i + 1}`}>
                      <ImagePlus size={16} />
                      <small>{i === 0 && slots.length > 1 && s.w * s.h > slots[1].w * slots[1].h * 2 ? 'Main photo' : `Photo ${i + 1}`}</small>
                    </button>
                  )}
                </div>
              ))}
            </div>
            <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => addFiles(e.target.files)} />

            <div className="pc-text">
              {pattern.texts.map((t) => (
                <label key={t.key}>
                  <span>{t.label} <small>optional</small></span>
                  <input className="input" value={texts[t.key] || ''} maxLength={TEXT_MAX} placeholder={`e.g. ${t.example}`} onChange={(e) => setTexts((x) => ({ ...x, [t.key]: e.target.value }))} />
                </label>
              ))}
            </div>
          </Step>
        )}
      </div>

      {pattern && (
        <Step n={fixed ? 4 : 5} title="Preview" done={added === count}>
          <button type="button" className="cb-preview" onClick={() => setBig(drawPreview(document.createElement('canvas'), 1100).toDataURL('image/jpeg', 0.9))} aria-label="Open the preview bigger">
            <Drawn draw={drawPreview} alt={`Preview: ${pattern.name} in a ${FRAMES[frame].label.toLowerCase()} frame`} className="cb-preview-img" />
            <span className="cb-zoom"><Eye size={14} /> Tap to see it bigger</span>
          </button>
          <p className="pc-hint">{FRAMES[frame].label} frame · {sizeValue || 'standard size'} · {pattern.name}. We print exactly this design.</p>
        </Step>
      )}

      {busy && <p className="pc-busy" aria-live="polite"><Loader2 size={14} className="pc-spin" /> {busy}</p>}
      {error && <p className="form-error" role="alert">{error}</p>}

      {editing != null && fitted[editing] && (
        <CropEditor
          photo={fitted[editing]}
          slot={slots[editing]}
          onCancel={() => setEditing(null)}
          onSave={(crop) => { setPhoto(editing, { ...fitted[editing], crop }); setEditing(null); }}
          onReplace={() => { const i = editing; setEditing(null); openPicker(i); }}
          onRemove={() => { setPhoto(editing, null); setEditing(null); }}
        />
      )}
      {big && (
        <div className="pc-modal" role="dialog" aria-modal="true" aria-label="Your design preview" onClick={() => setBig('')}>
          <div className="pc-sheet pc-preview" onClick={(e) => e.stopPropagation()}>
            <div className="pc-sheet-head">
              <b>Your frame</b>
              <button type="button" className="pc-x" onClick={() => setBig('')} aria-label="Close"><X size={18} /></button>
            </div>
            <img src={big} alt="Your collage frame" />
          </div>
        </div>
      )}
    </section>
  );
}
