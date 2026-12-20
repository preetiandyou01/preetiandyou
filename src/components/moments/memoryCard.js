// A downloadable "memory card" PNG (1080×1350, Instagram portrait) of a digital gift.
import { MOMENT_TAGLINE } from '../../data/moments';

function loadImage(src) {
  return new Promise((resolve) => {
    if (!src) { resolve(null); return; }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrap(ctx, text, x, y, maxWidth, lineHeight, maxLines = 4) {
  const words = String(text || '').split(/\s+/);
  let line = '';
  let lines = 0;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y);
      y += lineHeight;
      lines += 1;
      if (lines >= maxLines) return y;
      line = word;
    } else line = test;
  }
  if (line) { ctx.fillText(line, x, y); y += lineHeight; }
  return y;
}

export async function downloadMemoryCard({ gift, line, photo, theme }) {
  const W = 1080;
  const H = 1350;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const accent = theme?.accent || '#ff2e74';
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#1b1030');
  g.addColorStop(1, '#3a0f2a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // soft sparkles
  for (let i = 0; i < 120; i += 1) {
    ctx.globalAlpha = Math.random() * 0.6;
    ctx.fillStyle = i % 3 ? '#fff' : accent;
    ctx.beginPath();
    ctx.arc(Math.random() * W, Math.random() * H, Math.random() * 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const img = await loadImage(photo);
  let y = 150;
  if (img) {
    const box = 760;
    const x0 = (W - box) / 2;
    ctx.fillStyle = '#fff';
    ctx.shadowColor = 'rgba(0,0,0,.4)';
    ctx.shadowBlur = 40;
    ctx.fillRect(x0 - 24, y - 24, box + 48, box + 110);
    ctx.shadowBlur = 0;
    const s = Math.max(box / img.width, box / img.height);
    const sw = box / s;
    const sh = box / s;
    try {
      ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x0, y, box, box);
    } catch { /* a photo without CORS cannot be drawn; keep the white frame */ }
    ctx.fillStyle = '#3a2a2a';
    ctx.font = '700 46px Caveat, cursive';
    ctx.textAlign = 'center';
    ctx.fillText(`${gift.toName} ♥ ${gift.fromName}`, W / 2, y + box + 64);
    y += box + 170;
  } else {
    y = 420;
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = '700 64px Outfit, sans-serif';
  y = wrap(ctx, line, W / 2, y, W - 160, 74, 2);
  ctx.fillStyle = 'rgba(255,255,255,.8)';
  ctx.font = '500 34px Outfit, sans-serif';
  ctx.fillText(new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }), W / 2, y + 10);

  ctx.fillStyle = accent;
  ctx.font = '700 30px Outfit, sans-serif';
  ctx.fillText('PREETIANDYOU.COM', W / 2, H - 90);
  ctx.fillStyle = 'rgba(255,255,255,.7)';
  ctx.font = '500 26px Outfit, sans-serif';
  ctx.fillText(MOMENT_TAGLINE, W / 2, H - 50);

  let url;
  try {
    url = c.toDataURL('image/png');
  } catch {
    // The photo blocked the export; make the card without it.
    return downloadMemoryCard({ gift, line, photo: null, theme });
  }
  const a = document.createElement('a');
  a.href = url;
  a.download = `memory-card-${String(gift.toName || 'gift').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
