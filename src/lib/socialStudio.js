// Marketing & Social Media studio: everything runs in the browser.
// Posts and stories are drawn on a <canvas> and saved as PNG; reels are drawn
// frame by frame and recorded together with the owner's voice file.
// No outside API is called — only Shopify product photos are loaded.

export const SIZES = {
  post: { w: 1080, h: 1080, label: 'Post 1080×1080' },
  story: { w: 1080, h: 1920, label: 'Story 1080×1920' },
  reel: { w: 1080, h: 1920, label: 'Reel 1080×1920' },
};

export const THEMES = {
  wedding: {
    name: 'Wedding — maroon & gold',
    bg: ['#6a1226', '#2a0710'],
    accent: '#e8c27a',
    text: '#fff7ec',
    soft: 'rgba(255, 247, 236, 0.82)',
    card: '#ffffff',
  },
  blush: {
    name: 'Blush pink',
    bg: ['#ffe3ea', '#f5b3c4'],
    accent: '#c1194d',
    text: '#300204',
    soft: 'rgba(48, 2, 4, 0.78)',
    card: '#ffffff',
  },
  brand: {
    name: 'Preeti & You pink',
    bg: ['#ff4d86', '#52091e'],
    accent: '#ffe08a',
    text: '#ffffff',
    soft: 'rgba(255, 255, 255, 0.85)',
    card: '#ffffff',
  },
  cream: {
    name: 'Classic cream',
    bg: ['#fbf4ea', '#ecd9c2'],
    accent: '#96523e',
    text: '#300204',
    soft: 'rgba(48, 2, 4, 0.75)',
    card: '#ffffff',
  },
};

export const SANS = "'Plus Jakarta Sans', system-ui, 'Segoe UI', sans-serif";
export const SCRIPT = "'Caveat', 'Segoe Script', cursive";
export const SITE = 'preetiandyou.com';
export const WHATSAPP = '+91 73037 57736';

const imageCache = new Map();

/** Load an image that can be drawn on a canvas and exported (needs CORS). */
export function loadImage(src) {
  if (!src) return Promise.resolve(null);
  if (imageCache.has(src)) return imageCache.get(src);
  const promise = new Promise((resolve, reject) => {
    const img = new Image();
    if (!src.startsWith('data:') && !src.startsWith('blob:')) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => {
      imageCache.delete(src);
      reject(new Error('Could not load a product photo. Check your internet connection and try again.'));
    };
    img.src = src;
  });
  imageCache.set(src, promise);
  return promise;
}

/** Ask Shopify's CDN for a smaller copy of the photo (faster, still sharp at 1080px). */
export function sizedImageUrl(url, width = 1080) {
  if (!url || !/cdn\.shopify\.com/.test(url)) return url;
  const u = new URL(url);
  u.searchParams.set('width', String(width));
  return u.toString();
}

export function formatPrice(value) {
  if (!value && value !== 0) return '';
  return `₹${Number(value).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

/** Break text into lines that fit maxWidth with the current ctx.font. */
export function wrapLines(ctx, text, maxWidth) {
  const out = [];
  for (const para of String(text || '').split(/\n+/)) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    let line = '';
    for (const word of words) {
      const next = line ? `${line} ${word}` : word;
      if (ctx.measureText(next).width <= maxWidth || !line) {
        line = next;
      } else {
        out.push(line);
        line = word;
      }
    }
    if (line) out.push(line);
  }
  return out;
}

/** Pick the largest font size (within range) that fits text in maxLines. */
export function fitText(ctx, text, { maxWidth, maxLines, max, min, weight = 800, family = SANS }) {
  for (let size = max; size >= min; size -= 2) {
    ctx.font = `${weight} ${size}px ${family}`;
    const lines = wrapLines(ctx, text, maxWidth);
    if (lines.length <= maxLines) return { size, lines };
  }
  ctx.font = `${weight} ${min}px ${family}`;
  const lines = wrapLines(ctx, text, maxWidth);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = `${kept[maxLines - 1].replace(/[.,!?…]*$/, '')}…`;
    return { size: min, lines: kept };
  }
  return { size: min, lines };
}

export function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/** Draw img inside the box: 'contain' keeps the whole photo, 'cover' fills the box. */
export function drawImageFit(ctx, img, x, y, w, h, { mode = 'contain', zoom = 1, panX = 0, panY = 0 } = {}) {
  if (!img) return;
  const scale = (mode === 'cover' ? Math.max(w / img.width, h / img.height) : Math.min(w / img.width, h / img.height)) * zoom;
  const dw = img.width * scale;
  const dh = img.height * scale;
  const dx = x + (w - dw) / 2 + panX * w;
  const dy = y + (h - dh) / 2 + panY * h;
  ctx.drawImage(img, dx, dy, dw, dh);
}

export function paintBackground(ctx, w, h, theme) {
  const grad = ctx.createLinearGradient(0, 0, w * 0.4, h);
  grad.addColorStop(0, theme.bg[0]);
  grad.addColorStop(1, theme.bg[1]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  // soft glow + a few hearts/sparkles for a festive feel
  const glow = ctx.createRadialGradient(w * 0.82, h * 0.1, 10, w * 0.82, h * 0.1, w * 0.7);
  glow.addColorStop(0, 'rgba(255,255,255,0.22)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = theme.accent;
  ctx.font = `${Math.round(w * 0.05)}px ${SANS}`;
  const marks = [[0.08, 0.06, '✦'], [0.92, 0.32, '♥'], [0.06, 0.55, '♥'], [0.9, 0.78, '✦'], [0.14, 0.92, '✦']];
  for (const [mx, my, ch] of marks) ctx.fillText(ch, w * mx, h * my);
  ctx.restore();
}

function drawBrandPill(ctx, x, y, theme, scale = 1) {
  const label = 'Preeti & You';
  ctx.font = `700 ${Math.round(30 * scale)}px ${SANS}`;
  const tw = ctx.measureText(label).width;
  const ph = 56 * scale;
  const pw = tw + 56 * scale;
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, x, y, pw, ph, ph / 2);
  ctx.fill();
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = theme.text;
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 28 * scale, y + ph / 2 + 1);
  ctx.textBaseline = 'alphabetic';
  return pw;
}

function drawProductCard(ctx, img, x, y, w, h, theme) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.28)';
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 18;
  ctx.fillStyle = theme.card;
  roundRect(ctx, x, y, w, h, 36);
  ctx.fill();
  ctx.restore();
  ctx.save();
  roundRect(ctx, x + 14, y + 14, w - 28, h - 28, 26);
  ctx.clip();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x, y, w, h);
  drawImageFit(ctx, img, x + 14, y + 14, w - 28, h - 28, { mode: 'contain' });
  ctx.restore();
}

function drawPriceTag(ctx, text, cx, y, theme, size = 40) {
  if (!text) return;
  ctx.font = `800 ${size}px ${SANS}`;
  const tw = ctx.measureText(text).width;
  const ph = size * 1.7;
  const pw = tw + size * 1.4;
  ctx.fillStyle = theme.accent;
  roundRect(ctx, cx - pw / 2, y, pw, ph, ph / 2);
  ctx.fill();
  ctx.fillStyle = theme.bg[1];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, y + ph / 2 + 2);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function drawCentered(ctx, lines, cx, y, lineHeight) {
  ctx.textAlign = 'center';
  lines.forEach((line, i) => ctx.fillText(line, cx, y + i * lineHeight));
  ctx.textAlign = 'left';
}

/**
 * Draw a post (1080×1080) or a story (1080×1920) for one product.
 * opts: { format, theme, image, headline, tagline, productTitle, price, cta }
 */
export function drawCreative(ctx, opts) {
  const { format = 'post', image } = opts;
  const theme = THEMES[opts.theme] || THEMES.wedding;
  const { w, h } = SIZES[format];
  ctx.clearRect(0, 0, w, h);
  paintBackground(ctx, w, h, theme);
  const story = format === 'story';
  const pad = 70;

  // stories keep text out of Instagram's top/bottom UI zones (~250px each)
  drawBrandPill(ctx, pad, story ? 230 : 50, theme, story ? 1.1 : 0.9);

  // Tagline in handwritten script + bold headline
  let y = story ? 390 : 168;
  if (opts.tagline) {
    ctx.fillStyle = theme.accent;
    const t = fitText(ctx, opts.tagline, { maxWidth: w - pad * 2, maxLines: 1, max: story ? 66 : 52, min: 34, weight: 700, family: SCRIPT });
    drawCentered(ctx, t.lines, w / 2, y, t.size);
    y += t.size * 0.95;
  }
  ctx.fillStyle = theme.text;
  const head = fitText(ctx, opts.headline || opts.productTitle || '', {
    maxWidth: w - pad * 2,
    maxLines: story ? 3 : 2,
    max: story ? 88 : 64,
    min: 40,
  });
  drawCentered(ctx, head.lines, w / 2, y + head.size * 0.9, head.size * 1.1);
  y += head.size * 1.1 * head.lines.length + (story ? 40 : 22);

  // Product photo card
  const bottomReserve = story ? 640 : 250;
  const cardSize = Math.min(w - pad * 2 - (story ? 0 : 260), h - y - bottomReserve);
  const cardX = (w - cardSize) / 2;
  drawProductCard(ctx, image, cardX, y, cardSize, cardSize, theme);
  y += cardSize + (story ? 54 : 26);

  // Product name + price
  if (opts.productTitle) {
    ctx.fillStyle = theme.text;
    const pt = fitText(ctx, opts.productTitle, { maxWidth: w - pad * 2, maxLines: story ? 2 : 1, max: story ? 54 : 40, min: 28, weight: 700 });
    drawCentered(ctx, pt.lines, w / 2, y + pt.size * 0.85, pt.size * 1.15);
    y += pt.size * 1.15 * pt.lines.length + (story ? 26 : 12);
  }
  drawPriceTag(ctx, opts.price, w / 2, y, theme, story ? 46 : 34);

  // Bottom call to action
  const cta = opts.cta || `DM us to order • ${SITE}`;
  ctx.fillStyle = theme.soft;
  const c = fitText(ctx, cta, { maxWidth: w - pad * 2, maxLines: 2, max: story ? 44 : 32, min: 24, weight: 600 });
  const ctaY = h - (story ? 290 : 46) - (c.lines.length - 1) * c.size * 1.2;
  drawCentered(ctx, c.lines, w / 2, ctaY, c.size * 1.2);
}

export function canvasToBlob(canvas, type = 'image/png', quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not export the image.'))), type, quality);
  });
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function slugify(text) {
  return String(text || 'post').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'post';
}

// ---------------------------------------------------------------- reel script

const EMOJI_RE = /\p{Extended_Pictographic}/u;

/** Split the owner's script into short scenes (one line or sentence each, ≤ 16 words). */
export function splitScript(text) {
  const chunks = [];
  for (const line of String(text || '').replace(/\r/g, '').split(/\n+/)) {
    for (const piece of line.match(/[^.!?…]+[.!?…]*\s*/g) || []) {
      const s = piece.trim();
      if (!s) continue;
      const hasWords = /[\p{L}\p{N}]/u.test(s);
      // emoji-only bits (e.g. "❤️" after the last "!") stay with the sentence before them
      if (!hasWords && chunks.length) chunks[chunks.length - 1] += ` ${s}`;
      else if (hasWords) chunks.push(s);
    }
  }

  const scenes = [];
  for (const chunk of chunks) {
    const words = chunk.split(/\s+/);
    if (words.length <= 16) {
      scenes.push(chunk);
      continue;
    }
    // long sentence: split at commas / "and" near the middle
    let rest = words;
    while (rest.length > 16) {
      let cut = 10;
      for (let i = 8; i < Math.min(rest.length - 3, 15); i += 1) {
        if (/[,;–-]$/.test(rest[i - 1]) || /^(and|aur|or|to)$/i.test(rest[i])) cut = i;
      }
      scenes.push(rest.slice(0, cut).join(' '));
      rest = rest.slice(cut);
    }
    if (rest.length) scenes.push(rest.join(' '));
  }
  // join very short fragments onto the previous scene
  const merged = [];
  for (const s of scenes) {
    const count = s.split(/\s+/).filter((wd) => !EMOJI_RE.test(wd)).length;
    if (merged.length && count <= 2) merged[merged.length - 1] += ` ${s}`;
    else merged.push(s);
  }
  return merged;
}

/** Give each scene a start/end time. Longer lines get more time; total = audio length. */
export function timeScenes(lines, totalSeconds) {
  const weights = lines.map((l) => l.split(/\s+/).length + 1.5);
  const sum = weights.reduce((a, b) => a + b, 0) || 1;
  const total = totalSeconds || Math.max(6, sum * 0.42);
  let t = 0;
  return lines.map((text, i) => {
    const dur = (weights[i] / sum) * total;
    const scene = { text, start: t, end: t + dur };
    t += dur;
    return scene;
  });
}

const ease = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

/**
 * Draw one reel frame at time t (seconds).
 * plan: { scenes, images, theme, headline, total, cta }
 */
export function drawReelFrame(ctx, t, plan) {
  const { w, h } = SIZES.reel;
  const theme = THEMES[plan.theme] || THEMES.wedding;
  const scenes = plan.scenes;
  const total = plan.total;
  const index = Math.max(0, scenes.findIndex((s) => t < s.end));
  const scene = scenes[index === -1 ? scenes.length - 1 : index] || { text: '', start: 0, end: total };
  const local = t - scene.start;
  const dur = Math.max(0.1, scene.end - scene.start);
  const p = local / dur;
  const isLast = scene === scenes[scenes.length - 1];

  paintBackground(ctx, w, h, theme);

  // Product photo: one per scene, cycling through the selected products
  const img = plan.images.length ? plan.images[(index === -1 ? scenes.length - 1 : index) % plan.images.length] : null;
  const cardIn = ease(local / 0.45);
  const cardW = 780;
  const cardX = (w - cardW) / 2;
  const cardY = 340 + (1 - cardIn) * 80;
  ctx.save();
  ctx.globalAlpha = cardIn;
  ctx.shadowColor = 'rgba(0,0,0,0.3)';
  ctx.shadowBlur = 50;
  ctx.shadowOffsetY = 20;
  ctx.fillStyle = '#fff';
  roundRect(ctx, cardX, cardY, cardW, cardW, 44);
  ctx.fill();
  ctx.restore();
  if (img) {
    ctx.save();
    ctx.globalAlpha = cardIn;
    roundRect(ctx, cardX + 16, cardY + 16, cardW - 32, cardW - 32, 32);
    ctx.clip();
    ctx.fillStyle = '#fff';
    ctx.fillRect(cardX, cardY, cardW, cardW);
    const zoom = 1 + 0.08 * p; // slow Ken Burns zoom
    drawImageFit(ctx, img, cardX + 16, cardY + 16, cardW - 32, cardW - 32, { mode: 'contain', zoom });
    ctx.restore();
  }

  // Top: brand pill + headline
  drawBrandPill(ctx, 70, 150, theme, 1.1);
  if (plan.headline) {
    ctx.fillStyle = theme.accent;
    const hd = fitText(ctx, plan.headline, { maxWidth: w - 140, maxLines: 1, max: 64, min: 36, weight: 700, family: SCRIPT });
    drawCentered(ctx, hd.lines, w / 2, 300, hd.size);
  }

  // Caption: words appear one by one, the newest word in accent colour
  const words = scene.text.split(/\s+/).filter(Boolean);
  const revealSpan = Math.max(0.6, dur * 0.7);
  const shown = Math.min(words.length, Math.floor((local / revealSpan) * words.length) + 1);
  // max 3 lines so the caption box never runs into the CTA bar
  const fit = fitText(ctx, scene.text, { maxWidth: w - 160, maxLines: 3, max: 64, min: 38 });
  const lh = fit.size * 1.22;
  const boxTop = cardY + cardW + 50;
  const boxH = lh * fit.lines.length + 60;
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  roundRect(ctx, 50, boxTop, w - 100, boxH, 34);
  ctx.fill();
  ctx.font = `800 ${fit.size}px ${SANS}`;
  let wordIndex = 0;
  fit.lines.forEach((line, li) => {
    const lineWords = line.split(' ');
    const lineWidth = ctx.measureText(line).width;
    let x = (w - lineWidth) / 2;
    const y = boxTop + 30 + lh * li + fit.size;
    for (const word of lineWords) {
      const visible = wordIndex < shown;
      ctx.fillStyle = wordIndex === shown - 1 ? theme.accent : theme.text;
      ctx.globalAlpha = visible ? 1 : 0.18;
      ctx.fillText(word, x, y);
      x += ctx.measureText(`${word} `).width;
      wordIndex += 1;
    }
  });
  ctx.globalAlpha = 1;

  // Bottom CTA bar (always visible, stronger on the last scene)
  const cta = plan.cta || `DM us to order • ${SITE}`;
  ctx.fillStyle = isLast ? theme.accent : 'rgba(255,255,255,0.14)';
  // keep the CTA above Instagram's caption/buttons area at the bottom of reels
  roundRect(ctx, 70, h - 360, w - 140, 100, 50);
  ctx.fill();
  ctx.fillStyle = isLast ? theme.bg[1] : theme.text;
  const ct = fitText(ctx, cta, { maxWidth: w - 220, maxLines: 1, max: 40, min: 26, weight: 700 });
  drawCentered(ctx, ct.lines, w / 2, h - 310 + ct.size * 0.36, ct.size);

  // progress bar
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(0, h - 10, w, 10);
  ctx.fillStyle = theme.accent;
  ctx.fillRect(0, h - 10, w * Math.min(1, t / total), 10);

  // fade between scenes
  const fadeIn = 1 - Math.min(1, local / 0.25);
  if (fadeIn > 0 && index > 0) {
    ctx.fillStyle = `rgba(0,0,0,${0.5 * fadeIn})`;
    ctx.fillRect(0, 0, w, h);
  }
}

/** Best video type this browser can record. Instagram needs MP4. */
export function pickVideoType() {
  if (typeof MediaRecorder === 'undefined') return null;
  const types = [
    'video/mp4;codecs=avc1.42E01F,mp4a.40.2',
    'video/mp4;codecs=avc1,mp4a',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm',
  ];
  return types.find((t) => MediaRecorder.isTypeSupported(t)) || null;
}

/** Read the length of an audio file in seconds. */
export function audioDuration(url) {
  return new Promise((resolve, reject) => {
    const a = new Audio();
    a.preload = 'metadata';
    a.onloadedmetadata = () => resolve(a.duration);
    a.onerror = () => reject(new Error('Could not read that voice file. Use an MP3, M4A or WAV file.'));
    a.src = url;
  });
}

/**
 * Play the reel on the canvas in real time. When record is true, also record it
 * (with the voice) and resolve with { blob, type }. onProgress gets 0..1.
 */
export function playReel(canvas, plan, { audioUrl, record = false, onProgress, signal } = {}) {
  return new Promise((resolve, reject) => {
    const ctx = canvas.getContext('2d');
    let audio = null;
    let audioCtx = null;
    let recorder = null;
    const chunks = [];
    let raf = 0;
    let startedAt = 0;
    let finished = false;

    const now = () => (audio ? audio.currentTime : (performance.now() - startedAt) / 1000);

    const cleanup = () => {
      cancelAnimationFrame(raf);
      if (audio) {
        audio.pause();
        audio.src = '';
      }
      audioCtx?.close().catch(() => {});
    };

    const finish = () => {
      if (finished) return;
      finished = true;
      drawReelFrame(ctx, plan.total, plan);
      if (recorder && recorder.state !== 'inactive') {
        // give the recorder a moment to capture the final frame
        setTimeout(() => recorder.stop(), 250);
      } else {
        cleanup();
        resolve(null);
      }
    };

    const tick = () => {
      const t = now();
      drawReelFrame(ctx, Math.min(t, plan.total), plan);
      onProgress?.(Math.min(1, t / plan.total));
      if (t >= plan.total || audio?.ended) finish();
      else raf = requestAnimationFrame(tick);
    };

    signal?.addEventListener('abort', () => {
      finished = true;
      if (recorder && recorder.state !== 'inactive') {
        recorder.onstop = null;
        recorder.stop();
      }
      cleanup();
      reject(new DOMException('Stopped', 'AbortError'));
    });

    const start = async () => {
      try {
        let stream = null;
        if (record) {
          const type = pickVideoType();
          if (!type || !canvas.captureStream) throw new Error('This browser cannot record video. Use Chrome or Edge on a computer.');
          stream = canvas.captureStream(30);
          recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 8_000_000, audioBitsPerSecond: 160_000 });
          recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
          recorder.onstop = () => {
            cleanup();
            resolve({ blob: new Blob(chunks, { type: type.split(';')[0] }), type: type.split(';')[0] });
          };
        }
        if (audioUrl) {
          audio = new Audio(audioUrl);
          audio.preload = 'auto';
          if (record) {
            audioCtx = new AudioContext();
            const source = audioCtx.createMediaElementSource(audio);
            const dest = audioCtx.createMediaStreamDestination();
            source.connect(dest);
            source.connect(audioCtx.destination);
            dest.stream.getAudioTracks().forEach((track) => stream.addTrack(track));
          }
          audio.onended = finish;
        }
        drawReelFrame(ctx, 0, plan);
        recorder?.start(250);
        startedAt = performance.now();
        if (audio) await audio.play();
        raf = requestAnimationFrame(tick);
      } catch (err) {
        cleanup();
        reject(err);
      }
    };
    start();
  });
}

// ---------------------------------------------------------------- captions

const TAG_SETS = [
  [/wedding|shaadi|shadi|bride|bridal|groom|haldi|mehndi|sangeet|favour|favor/i,
    ['#weddinggifts', '#weddinghampers', '#bridesmaidproposal', '#bridesmaidgifts', '#groomsmengifts', '#weddingfavours', '#indianwedding', '#shaadiseason']],
  [/birthday|bday/i, ['#birthdaygifts', '#birthdayhamper', '#birthdaysurprise']],
  [/valentine|couple|anniversary|date night/i, ['#couplegoals', '#anniversarygift', '#giftforhim', '#giftforher']],
  [/frame|photo/i, ['#photoframe', '#woodenframe', '#personalisedframe']],
  [/hamper|box/i, ['#gifthamper', '#hampers', '#giftbox']],
  [/diwali|rakhi|raksha|festival|christmas|new year/i, ['#festivegifts', '#festivehampers']],
  [/custom|personali[sz]ed|name/i, ['#customisedgifts', '#personalisedgifts']],
];
const BASE_TAGS = ['#preetiandyou', '#giftideas', '#giftsforher', '#customisedgifts', '#handmadegifts', '#giftshop', '#smallbusinessindia', '#reelsinstagram'];

const MAX_HASHTAGS = 18;

/**
 * Hashtags from the script and the picked products' names/types. Shopify tags are
 * left out on purpose: one product can be tagged for many occasions (birthday,
 * valentine…), which would add off-topic hashtags to e.g. a wedding post.
 */
export function buildHashtags(text, products = []) {
  const hay = `${text} ${products.map((p) => `${p.title} ${p.productType || ''}`).join(' ')}`;
  const tags = ['#preetiandyou'];
  for (const [re, list] of TAG_SETS) if (re.test(hay)) tags.push(...list);
  tags.push(...BASE_TAGS);
  return [...new Set(tags)].slice(0, MAX_HASHTAGS);
}

/** Instagram caption from the owner's own text + the chosen products. */
export function buildCaption({ script, products = [], hashtags }) {
  const lines = String(script || '').split(/\n+/).map((l) => l.trim()).filter(Boolean);
  const parts = [];
  if (lines.length) parts.push(lines.join('\n\n'));
  if (products.length) {
    parts.push(products.map((p) => `🎁 ${p.title}${p.price ? ` – ${formatPrice(p.price)}` : ''}`).join('\n'));
  }
  parts.push(`📩 DM us or WhatsApp ${WHATSAPP} to order\n🛍️ Shop: ${SITE}`);
  parts.push((hashtags || buildHashtags(script, products)).join(' '));
  return parts.join('\n\n');
}
