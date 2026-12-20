// Royal theme art, drawn in code (original SVG, no photos): a background colour from a 10-shade
// colour plate, a repeating pattern (damask or scrolls), optional velvet folds or sunburst, and
// decorations (frames, arch, gold corners, crown, flowers) drawn by RoyalDecor.jsx.

/** Lightness of the 10 shades in every theme's colour plate, light to dark. */
export const SHADE_L = [92, 84, 74, 62, 50, 40, 30, 21, 13, 7];

const enc = (svg) => `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.replace(/\s+/g, ' '))}")`;

function damask(color, opacity) {
  // A classic fleur damask: a bulb with a crown leaf, curling side leaves and a drop below.
  const motif = (x, y, k) => `<g transform='translate(${x} ${y}) scale(${k})'>
<path d='M0 -52 C9 -40 12 -27 0 -14 C-12 -27 -9 -40 0 -52Z'/>
<path d='M0 -12 C20 -8 26 12 0 34 C-26 12 -20 -8 0 -12Z'/>
<path d='M0 34 C6 42 6 50 0 58 C-6 50 -6 42 0 34Z'/>
<g fill='none' stroke='${color}' stroke-width='3.4' stroke-linecap='round'>
<path d='M4 6 C18 -16 40 -14 38 4 C36 18 20 16 24 6'/><path d='M-4 6 C-18 -16 -40 -14 -38 4 C-36 18 -20 16 -24 6'/>
<path d='M6 30 C20 34 30 46 24 56'/><path d='M-6 30 C-20 34 -30 46 -24 56'/>
</g><circle cx='0' cy='-20' r='3'/><circle cx='0' cy='10' r='5' fill-opacity='.55'/></g>`;
  return enc(`<svg xmlns='http://www.w3.org/2000/svg' width='120' height='170' viewBox='0 0 120 170'><g fill='${color}' fill-opacity='${opacity}' stroke-opacity='${opacity}'>
${motif(60, 64, 0.82)}${motif(0, 149, 0.5)}${motif(120, 149, 0.5)}${motif(0, -21, 0.5)}${motif(120, -21, 0.5)}
</g></svg>`);
}

function scrolls(color, opacity) {
  return enc(`<svg xmlns='http://www.w3.org/2000/svg' width='150' height='150' viewBox='0 0 150 150'><g fill='none' stroke='${color}' stroke-opacity='${opacity}' stroke-width='3.2' stroke-linecap='round'>
<path d='M12 75c0-32 32-42 48-26s0 37-16 26 0-26 11-16'/><path d='M138 75c0 32-32 42-48 26s0-37 16-26 0 26-11 16'/>
<path d='M75 12c32 0 42 32 26 48s-37 0-26-16 26 0 16 11'/><path d='M75 138c-32 0-42-32-26-48s37 0 26 16-26 0-16-11'/>
</g></svg>`);
}

/** The art of each royal theme. hue/sat make its colour plate; shade is the default plate index. */
export const ROYAL_ART = {
  'royal-elegance': { hue: 40, sat: 45, shade: 0, pattern: 'damask', frame: 'rect', corners: true },
  'maharaja-moments': { hue: 350, sat: 70, shade: 6, pattern: 'damask', velvet: true, frame: 'rect', crown: true },
  'regal-romance': { hue: 30, sat: 32, shade: 0, pattern: 'scrolls', flowers: true, frame: 'inset' },
  'the-royal-affair': { hue: 190, sat: 55, shade: 4, pattern: 'scrolls', frame: 'arch', vines: true },
  'crown-and-grace': { hue: 225, sat: 55, shade: 7, pattern: 'damask', frame: 'rect', crown: true, corners: true },
  'imperial-dreams': { hue: 275, sat: 45, shade: 6, pattern: 'damask', frame: 'arch', vines: true },
  'palace-of-love': { hue: 345, sat: 60, shade: 1, pattern: 'damask', flowers: true, frame: 'inset' },
  'royal-heritage': { hue: 28, sat: 45, shade: 7, pattern: 'scrolls', frame: 'rect', corners: true },
  'majestic-celebration': { hue: 355, sat: 65, shade: 8, pattern: 'damask', frame: 'inset', corners: true },
  'the-golden-crown': { hue: 45, sat: 80, shade: 3, rays: true, frame: 'rect', crown: true, redFrame: true },
};

export const shadeColor = (art, i) => `hsl(${art.hue} ${art.sat}% ${SHADE_L[i]}%)`;

/** Colours and background for a royal theme in one shade of its plate. */
export function royalPalette(id, shadeIndex) {
  const art = ROYAL_ART[id];
  if (!art) return null;
  const i = Number.isInteger(shadeIndex) && shadeIndex >= 0 && shadeIndex < SHADE_L.length ? shadeIndex : art.shade;
  const L = SHADE_L[i];
  const light = L >= 60;
  const base = shadeColor(art, i);
  const deeper = `hsl(${art.hue} ${art.sat}% ${Math.max(3, L - (light ? 10 : 6))}%)`;
  const gold = light ? '#a47a1e' : '#e2bc5c';
  const pattern = art.pattern === 'scrolls'
    ? scrolls(light ? `hsl(${art.hue} ${art.sat}% ${L - 18}%)` : '#e2bc5c', light ? 0.35 : 0.13)
    : art.pattern === 'damask'
      ? damask(light ? `hsl(${art.hue} ${art.sat}% ${L - 16}%)` : '#e2bc5c', light ? 0.3 : 0.12)
      : '';
  const layers = [];
  if (art.velvet) layers.push('repeating-linear-gradient(90deg, rgba(0,0,0,.28) 0, rgba(255,255,255,.07) 34px, rgba(0,0,0,.28) 70px)');
  if (art.rays) layers.push(`repeating-conic-gradient(from 0deg at 50% 38%, rgba(255,255,255,.22) 0deg 6deg, rgba(255,255,255,0) 6deg 12deg)`);
  if (pattern) layers.push(pattern);
  layers.push(`radial-gradient(circle at 50% 35%, ${base} 0%, ${deeper} 100%)`);
  return {
    name: id,
    bg: layers.join(', '),
    fg: light ? `hsl(${art.hue} 40% 15%)` : '#fff7e8',
    soft: light ? `hsl(${art.hue} 25% 32%)` : 'rgba(255,240,220,.82)',
    accent: gold,
    btn: light ? '#fff' : '#2a1a06',
    card: light ? 'rgba(255,255,255,.72)' : 'rgba(0,0,0,.3)',
    light,
    art,
    shade: i,
  };
}
