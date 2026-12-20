import { createContext, useContext } from 'react';
import { FONTS } from '../../data/moments';

// Shared by the gift runner (Experience.jsx) and every scene.
// run = { gift, def, scene, next, back, fire, sfx, start, preview, onAnswer, fill, setFx, replay, theme }
export const RunContext = createContext(null);
export const useRun = () => useContext(RunContext);

export const first = (name) => String(name || '').trim().split(/\s+/)[0];

/** Photos as {url, caption}, whatever shape they were saved in. */
export const photoList = (gift) => (gift.photos || []).map((p) => (typeof p === 'string' ? { url: p, caption: '' } : p)).filter((p) => p && p.url);

/** Readable text colour on top of a hex colour. */
export function textOn(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return '#fff';
  const n = parseInt(m[1], 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b > 160 ? '#1a1020' : '#fff';
}

/** Should this scene show for this gift? Scenes with nothing in them are skipped. */
export function hasContent(scene, gift) {
  const v = scene.section ? gift.sections?.[scene.section] : null;
  const photos = photoList(gift).length;
  switch (scene.type) {
    case 'gallery': return photos > (scene.skipFirst ? 1 : 0);
    case 'voice': return Boolean(gift.voice?.url);
    case 'video': return Boolean(gift.video?.url);
    case 'counter': return Boolean(gift.date);
    case 'letter': return Boolean(gift.letter);
    case 'puzzle': return photos > 0;
    case 'giftbox': return scene.section ? Boolean(v) : photos > 0;
    default: return scene.section ? (Array.isArray(v) ? v.length > 0 : Boolean(v)) : true;
  }
}

/** Colours, font and background for a gift from its occasion and the sender's choices. */
export function themeFor(def, style = {}) {
  const palette = def.palettes[style.palette] || def.palettes[0];
  const custom = /^#[0-9a-f]{6}$/i.test(style.accent || '') ? style.accent : '';
  return {
    ...palette,
    accent: custom || palette.accent,
    btn: custom ? textOn(custom) : palette.btn,
    font: (FONTS.find((f) => f.id === style.font) || FONTS[0]).css,
  };
}

