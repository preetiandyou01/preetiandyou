import { createContext, useContext } from 'react';
import { FONTS, ROYAL_BY_ID, daysSince } from '../../data/moments.js';
import { royalPalette } from './royalArt.js';

// Shared by the gift runner (Experience.jsx) and every scene.
// run = { gift, def, scene, next, back, fire, sfx, start, preview, onAnswer, fill, setFx, replay, theme }
export const RunContext = createContext(null);
export const useRun = () => useContext(RunContext);

export const first = (name) => String(name || '').trim().split(/\s+/)[0];

/** Photos as {url, caption}, whatever shape they were saved in. */
export const photoList = (gift) => (gift.photos || []).map((p) => (typeof p === 'string' ? { url: p, caption: '' } : p)).filter((p) => p && p.url);

/** Is this CSS colour light? Understands #rgb, #rrggbb, rgb()/rgba() and hsl(). */
export function isLightColor(color) {
  const c = String(color || '').trim();
  let m = /^#([0-9a-f]{3})$/i.exec(c);
  if (m) return isLightColor(`#${m[1].split('').map((x) => x + x).join('')}`);
  m = /^#([0-9a-f]{6})$/i.exec(c);
  if (m) {
    const n = parseInt(m[1], 16);
    return 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 160;
  }
  m = /^rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)/i.exec(c);
  if (m) return 0.299 * m[1] + 0.587 * m[2] + 0.114 * m[3] > 160;
  m = /^hsla?\([^)]*?([\d.]+)%\s*\)?$/i.exec(c.replace(/\s*\/.*\)$/, ')'));
  if (m) return Number(m[1]) > 60;
  return true;
}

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
    case 'photoheart': return photos > 0;
    case 'stats': return statItems(scene.items || [], gift).length >= 2;
    case 'lanterns': return scene.section ? Array.isArray(v) && v.length > 0 : (scene.wishes || []).length > 0;
    default: return scene.section ? (Array.isArray(v) ? v.length > 0 : Boolean(v)) : true;
  }
}

/** Colours, font and background for a gift from its occasion and the sender's choices. */
export function themeFor(def, style = {}) {
  // A royal theme, if picked, replaces the gift's own colours and brings its photo and font.
  const royal = ROYAL_BY_ID[style.theme];
  const palette = (royal && royalPalette(royal.id, style.shade)) || def.palettes[style.palette] || def.palettes[0];
  const custom = /^#[0-9a-f]{6}$/i.test(style.accent || '') ? style.accent : '';
  return {
    ...palette,
    accent: custom || palette.accent,
    btn: custom ? textOn(custom) : palette.btn,
    font: (FONTS.find((f) => f.id === style.font) || FONTS.find((f) => f.id === royal?.font) || FONTS[0]).css,
    art: royal ? palette.art : null,
  };
}


/** Stats items: ['365', 'label'] or ['days' | 'hours', 'label'] (counted from the gift's date). */
export function statItems(items, gift) {
  return items
    .map(([value, label]) => {
      if (value === 'days') return gift.date ? [daysSince(gift.date), label] : null;
      if (value === 'hours') return gift.date ? [daysSince(gift.date) * 24, label] : null;
      return [value, label];
    })
    .filter(Boolean);
}

/** The sender's sections, with ready-made words for any they left empty. */
export function withDefaults(def, sections = {}) {
  const out = { ...sections };
  for (const sec of def.sections || []) {
    const v = out[sec.key];
    const empty = v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);
    if (empty && def.defaults?.[sec.key] !== undefined) out[sec.key] = def.defaults[sec.key];
  }
  return out;
}
