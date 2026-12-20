// Collage frames: the buyer picks a frame colour and a print size, then a collage design. Each
// design is a fixed layout of photo slots (rectangles, circles, hexagons, polaroids) plus a
// heading and a line of text. The same drawing makes the design gallery, the live preview and
// the print-ready artwork that goes with the order.
//
// Layout units: the artwork is 1 wide and H tall (H = long side / short side of the print size),
// so a design fits every size; slot shapes stretch a little between sizes and photos re-crop.

import { drawCrop } from './customiser.js';

export const FRAMES = {
  black: { label: 'Black', swatch: '#151515', outer: '#050505', face: ['#2b2b2b', '#111'], lip: '#3d3d3d' },
  white: { label: 'White', swatch: '#f6f6f4', outer: '#cfcfcb', face: ['#ffffff', '#ecece8'], lip: '#dcdcd7' },
};

// Paper sizes in cm (short × long side).
const PAPER = { A2: [42, 59.4], A3: [29.7, 42], A4: [21, 29.7], A5: [14.8, 21], A6: [10.5, 14.8] };

/** "A4" → "21 × 29.7 cm", "5x5" → "5 × 5 in": the real size under a size name, or ''. */
export function sizeHint(label) {
  const a = /\bA([2-6])\b/i.exec(String(label || ''));
  if (a) { const [w, h] = PAPER[`A${a[1]}`]; return `${w} × ${h} cm`; }
  const m = /(\d+(?:\.\d+)?)\s*[x×*]\s*(\d+(?:\.\d+)?)/i.exec(String(label || ''));
  return m ? `${m[1]} × ${m[2]} in` : '';
}

/** "A4", "8x10", "5*5", "12 × 18 in" → short side ÷ long side (portrait prints). Unknown → 4:5. */
export function sizeRatio(label) {
  const paper = /\bA([2-6])\b/i.exec(String(label || ''));
  if (paper) { const [w, h] = PAPER[`A${paper[1]}`]; return w / h; }
  const m = /(\d+(?:\.\d+)?)\s*[x×*]\s*(\d+(?:\.\d+)?)/i.exec(String(label || ''));
  if (!m) return 0.8;
  const a = Number(m[1]);
  const b = Number(m[2]);
  return a && b ? Math.min(a, b) / Math.max(a, b) : 0.8;
}

/* ------------------------------------------------------------------- designs */

const grid = (cols, rows, { x = 0.06, w = 0.88, top, bottom, gap = 0.025, shape = 'rect', r = 0.04 }) => {
  const cw = (w - gap * (cols - 1)) / cols;
  const ch = (bottom - top - gap * (rows - 1)) / rows;
  const out = [];
  for (let j = 0; j < rows; j += 1) for (let i = 0; i < cols; i += 1) out.push({ x: x + i * (cw + gap), y: top + j * (ch + gap), w: cw, h: ch, shape, r });
  return out;
};

const BASE = [
  {
    id: 'solo',
    name: 'Just Us',
    bg: ['#161616', '#262626'],
    ink: '#ffffff',
    accent: '#e9c46a',
    texts: [
      { key: 'title', label: 'Names', example: 'Riya & Aman', y: 0.865, size: 0.1, font: 'script' },
      { key: 'line', label: 'Date or a short line', example: 'Together forever · 14.02.2025', y: 0.935, size: 0.034, font: 'sans', color: 'accent' },
    ],
    slots: (H) => [{ x: 0.06, y: 0.05, w: 0.88, h: H * 0.77 - 0.05, shape: 'rect', r: 0.015 }],
  },
  {
    id: 'duo',
    name: 'Two of Us',
    bg: ['#fbf6f0', '#f3e7da'],
    ink: '#3a2a20',
    accent: '#b5485d',
    texts: [
      { key: 'title', label: 'Names', example: 'Riya ♥ Aman', y: 0.85, size: 0.095, font: 'script', color: 'accent' },
      { key: 'line', label: 'Date or a short line', example: '14 February 2025', y: 0.925, size: 0.034, font: 'sans' },
    ],
    slots: (H) => [
      { x: 0.06, y: 0.06, w: 0.415, h: H * 0.72, shape: 'rect', r: 0.03 },
      { x: 0.525, y: 0.06, w: 0.415, h: H * 0.72, shape: 'rect', r: 0.03 },
    ],
  },
  {
    id: 'polaroid4',
    name: 'Polaroids',
    bg: ['#efe3d3', '#e4d3bd'],
    ink: '#3b2a1a',
    accent: '#a0522d',
    texts: [
      { key: 'title', label: 'Heading', example: 'Our Little Moments', y: 0.085, size: 0.085, font: 'script' },
      { key: 'line', label: 'Names or a short line', example: 'Riya & Aman', y: 0.94, size: 0.036, font: 'sans', color: 'accent' },
    ],
    slots: (H) => grid(2, 2, { x: 0.08, w: 0.84, top: H * 0.14, bottom: H * 0.885, gap: 0.05 }).map((c, i) => ({
      ...c, shape: 'polaroid', rot: [-4, 3, 3, -3][i],
    })),
  },
  {
    id: 'hero5',
    name: 'Big Moment',
    bg: ['#fdf7f1', '#f6ebe1'],
    ink: '#4a1f2a',
    accent: '#b0475e',
    texts: [
      { key: 'title', label: 'Heading', example: 'Happy Birthday Riya', y: 0.875, size: 0.085, font: 'script', color: 'accent' },
      { key: 'line', label: 'A short line', example: 'Love you always', y: 0.94, size: 0.034, font: 'sans' },
    ],
    slots: (H) => {
      const top = 0.05;
      const bottom = H * 0.8;
      const gap = 0.022;
      const h = (bottom - top - gap * 3) / 4;
      return [
        { x: 0.05, y: top, w: 0.6, h: bottom - top, shape: 'rect', r: 0.02 },
        ...[0, 1, 2, 3].map((i) => ({ x: 0.675, y: top + i * (h + gap), w: 0.275, h, shape: 'rect', r: 0.05 })),
      ];
    },
  },
  {
    id: 'circle5',
    name: 'Centre Stage',
    bg: ['#fff3f6', '#ffe1e9'],
    ink: '#7a1f3d',
    accent: '#d6336c',
    texts: [
      { key: 'title', label: 'Heading', example: 'Happy Birthday', at: 'band', y: 0.42, size: 0.09, font: 'script', color: 'accent' },
      { key: 'line', label: 'Name or a short line', example: 'Riya', at: 'band', y: 0.8, size: 0.045, font: 'sans' },
    ],
    slots: (H) => {
      const d = Math.min(0.62, H * 0.48);
      const top = H * 0.05;
      const rowY = top + d + 0.035;
      const s = (0.88 - 3 * 0.025) / 4;
      return [
        { x: (1 - d) / 2, y: top, w: d, h: d, shape: 'circle' },
        ...[0, 1, 2, 3].map((i) => ({ x: 0.06 + i * (s + 0.025), y: rowY, w: s, h: s, shape: 'circle' })),
      ];
    },
  },
  {
    id: 'grid6',
    name: 'Six Squares',
    bg: ['#ffffff', '#f4f4f4'],
    ink: '#151515',
    accent: '#151515',
    texts: [
      { key: 'title', label: 'Heading', example: 'Best Friends Forever', y: 0.085, size: 0.08, font: 'script' },
      { key: 'line', label: 'Names or a short line', example: 'Riya · Neha · Simran', y: 0.935, size: 0.034, font: 'sans' },
    ],
    slots: (H) => grid(2, 3, { top: H * 0.13, bottom: H * 0.88, r: 0.02 }),
  },
  {
    id: 'honey7',
    name: 'Honeycomb',
    bg: ['#2a1420', '#3c1d2d'],
    ink: '#fff4e6',
    accent: '#f2c46d',
    texts: [
      { key: 'title', label: 'Heading', example: 'Happy Anniversary', y: 0.09, size: 0.085, font: 'script', color: 'accent' },
      { key: 'line', label: 'Names or a short line', example: 'Riya & Aman · 5 years', y: 0.93, size: 0.036, font: 'sans' },
    ],
    slots: (H) => {
      const top = H * 0.14;
      const bottom = H * 0.86;
      const s = Math.min(0.9 / (3 * Math.sqrt(3)), (bottom - top) / 5);
      const w = Math.sqrt(3) * s;
      const y0 = top + (bottom - top - 5 * s) / 2;
      const out = [];
      [2, 3, 2].forEach((n, row) => {
        for (let i = 0; i < n; i += 1) {
          const cx = 0.5 + (i - (n - 1) / 2) * w;
          out.push({ x: cx - w / 2 + 0.006, y: y0 + row * 1.5 * s + 0.006, w: w - 0.012, h: 2 * s - 0.012, shape: 'hex' });
        }
      });
      return out;
    },
  },
  {
    id: 'grid9',
    name: 'Nine Memories',
    bg: ['#111111', '#1d1d1d'],
    ink: '#ffffff',
    accent: '#d9d9d9',
    texts: [
      { key: 'title', label: 'Heading', example: 'Our Family', y: 0.085, size: 0.085, font: 'script' },
      { key: 'line', label: 'Names or a short line', example: 'The Sharmas · 2026', y: 0.935, size: 0.034, font: 'sans', color: 'accent' },
    ],
    slots: (H) => grid(3, 3, { top: H * 0.13, bottom: H * 0.88, gap: 0.02, r: 0.015 }),
  },
];

/* ---------------------------------------------------------------- more designs
 * Each extra design is a layout (where the photos go) and a colour theme with its own words.
 * 'top' puts the heading above the photos; 'bottom' puts both lines under them. */

const THEMES = {
  noir: { bg: ['#111111', '#1f1f1f'], ink: '#ffffff', accent: '#e9c46a' },
  ivory: { bg: ['#fbf6f0', '#f3e7da'], ink: '#3a2a20', accent: '#b5485d' },
  blush: { bg: ['#fff3f6', '#ffe1e9'], ink: '#7a1f3d', accent: '#d6336c' },
  kraft: { bg: ['#efe3d3', '#e4d3bd'], ink: '#3b2a1a', accent: '#a0522d' },
  wine: { bg: ['#2a1420', '#3c1d2d'], ink: '#fff4e6', accent: '#f2c46d' },
  sky: { bg: ['#eef6ff', '#dbeafe'], ink: '#1e3a5f', accent: '#2563eb' },
  mint: { bg: ['#effaf5', '#d8f3e6'], ink: '#134e3a', accent: '#0f9d6b' },
  lilac: { bg: ['#f6f1ff', '#e9ddff'], ink: '#3b2466', accent: '#7c3aed' },
  peach: { bg: ['#fff4e8', '#ffd9b8'], ink: '#6b2d0f', accent: '#e8590c' },
  navy: { bg: ['#0f1b33', '#1b2b4d'], ink: '#f1f5ff', accent: '#f7c873' },
  snow: { bg: ['#ffffff', '#f3f3f3'], ink: '#151515', accent: '#151515' },
  rose: { bg: ['#5a1630', '#7a2142'], ink: '#fff1f4', accent: '#ffc2d1' },
};

// Circles centred in the cells of a grid.
const circles = (cols, rows, a) => grid(cols, rows, a).map((c) => {
  const d = Math.min(c.w, c.h);
  return { x: c.x + (c.w - d) / 2, y: c.y + (c.h - d) / 2, w: d, h: d, shape: 'circle' };
});

// Rows of pointy-top hexagons, e.g. [3, 4, 3], centred in the band from top to bottom.
const hexes = (rows, top, bottom) => {
  const tall = (rows.length - 1) * 1.5 + 2;
  const s = Math.min(0.9 / (Math.max(...rows) * Math.sqrt(3)), (bottom - top) / tall);
  const w = Math.sqrt(3) * s;
  const y0 = top + (bottom - top - tall * s) / 2;
  const out = [];
  rows.forEach((n, row) => {
    for (let i = 0; i < n; i += 1) {
      const cx = 0.5 + (i - (n - 1) / 2) * w;
      out.push({ x: cx - w / 2 + 0.006, y: y0 + row * 1.5 * s + 0.006, w: w - 0.012, h: 2 * s - 0.012, shape: 'hex' });
    }
  });
  return out;
};

const G = 0.025;
const hero = (x, y, w, h) => ({ x, y, w, h, shape: 'rect', r: 0.015 });
const LAYOUTS = {
  g2x2: (t, b) => grid(2, 2, { top: t, bottom: b, r: 0.02 }),
  g3x2: (t, b) => grid(3, 2, { top: t, bottom: b, r: 0.02 }),
  g2x4: (t, b) => grid(2, 4, { top: t, bottom: b, gap: 0.02, r: 0.02 }),
  g3x3r: (t, b) => grid(3, 3, { top: t, bottom: b, gap: 0.02, r: 0.06 }),
  g3x4: (t, b) => grid(3, 4, { top: t, bottom: b, gap: 0.018, r: 0.015 }),
  g4x4: (t, b) => grid(4, 4, { top: t, bottom: b, gap: 0.015, r: 0.01 }),
  rows2: (t, b) => grid(1, 2, { top: t, bottom: b, r: 0.015 }),
  // Rows and columns keep their photos from getting too long or thin at any size.
  rows3: (t, b) => {
    const w = Math.min(0.88, ((b - t - 2 * G) / 3) * 2.4);
    return grid(1, 3, { x: (1 - w) / 2, w, top: t, bottom: b, r: 0.015 });
  },
  cols3: (t, b) => {
    const h = Math.min(b - t, ((0.88 - 2 * G) / 3) * 2.2);
    return grid(3, 1, { top: t + (b - t - h) / 2, bottom: t + (b - t + h) / 2, r: 0.03 });
  },
  film4: (t, b) => {
    const w = Math.min(0.6, ((b - t - 3 * 0.02) / 4) * 1.6);
    return grid(1, 4, { x: (1 - w) / 2, w, top: t, bottom: b, gap: 0.02, r: 0.005 });
  },
  heroTop2: (t, b) => {
    const split = t + (b - t) * 0.6;
    return [hero(0.06, t, 0.88, split - t - G / 2), ...grid(2, 1, { top: split + G / 2, bottom: b, r: 0.02 })];
  },
  heroTop3: (t, b) => {
    const split = t + (b - t) * 0.62;
    return [hero(0.06, t, 0.88, split - t - G / 2), ...grid(3, 1, { top: split + G / 2, bottom: b, r: 0.03 })];
  },
  heroBottom4: (t, b) => {
    const split = t + (b - t) * 0.3;
    return [...grid(4, 1, { top: t, bottom: split - G / 2, gap: 0.02, r: 0.03 }), hero(0.06, split + G / 2, 0.88, b - split - G / 2)];
  },
  heroLeft2: (t, b) => [hero(0.06, t, 0.55, b - t), ...grid(1, 2, { x: 0.635, w: 0.305, top: t, bottom: b, r: 0.03 })],
  heroLeft3: (t, b) => [hero(0.06, t, 0.55, b - t), ...grid(1, 3, { x: 0.635, w: 0.305, top: t, bottom: b, r: 0.03 })],
  triptych: (t, b) => [
    ...grid(1, 2, { x: 0.06, w: 0.24, top: t, bottom: b, r: 0.03 }),
    hero(0.325, t, 0.35, b - t),
    ...grid(1, 2, { x: 0.7, w: 0.24, top: t, bottom: b, r: 0.03 }),
  ],
  // A 4 × 4 grid whose middle four cells are one big photo.
  mosaic: (t, b) => {
    const cells = grid(4, 4, { top: t, bottom: b, gap: 0.015, r: 0.01 });
    const middle = [5, 6, 9, 10];
    const big = { ...cells[5], w: cells[6].x + cells[6].w - cells[5].x, h: cells[9].y + cells[9].h - cells[5].y };
    return [big, ...cells.filter((_, i) => !middle.includes(i))];
  },
  circle4: (t, b) => circles(2, 2, { top: t, bottom: b, gap: 0.03 }),
  circle6: (t, b) => circles(2, 3, { top: t, bottom: b, gap: 0.03 }),
  circle9: (t, b) => circles(3, 3, { top: t, bottom: b, gap: 0.03 }),
  circleTop3: (t, b) => {
    const s = (0.88 - 2 * 0.04) / 3;
    const d = Math.min(0.6, b - t - s - 0.04);
    return [
      { x: (1 - d) / 2, y: t, w: d, h: d, shape: 'circle' },
      ...[0, 1, 2].map((i) => ({ x: 0.06 + i * (s + 0.04), y: t + d + 0.04, w: s, h: s, shape: 'circle' })),
    ];
  },
  // One big circle with eight small ones around it.
  ring8: (t, b) => {
    const cy = (t + b) / 2;
    const R = Math.min(0.28, (b - t) / 2 - 0.09);
    const d = R * 0.6;
    const big = R * 1.2;
    const out = [{ x: 0.5 - big / 2, y: cy - big / 2, w: big, h: big, shape: 'circle' }];
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
      out.push({ x: 0.5 + Math.cos(a) * R * 1.25 - d / 2, y: cy + Math.sin(a) * R - d / 2, w: d, h: d, shape: 'circle' });
    }
    return out;
  },
  honey4: (t, b) => hexes([1, 2, 1], t, b),
  honey5: (t, b) => hexes([2, 1, 2], t, b),
  honey10: (t, b) => hexes([3, 4, 3], t, b),
  pola2: (t, b) => grid(1, 2, { x: 0.5 - Math.min(0.34, (b - t - 0.05) / 2 / 2), w: Math.min(0.68, (b - t - 0.05) / 2), top: t, bottom: b, gap: 0.05 }).map((c, i) => ({ ...c, shape: 'polaroid', rot: [-3, 3][i] })),
  pola3: (t, b) => {
    const h = (b - t - 2 * 0.02) / 3;
    const w = Math.min(0.6, h * 0.95);
    return [0, 1, 2].map((i) => ({ x: [0.08, 0.94 - w, 0.08 + (0.86 - w) / 2][i], y: t + i * (h + 0.02), w, h, shape: 'polaroid', rot: [-5, 4, -2][i] }));
  },
  pola6: (t, b) => grid(2, 3, { x: 0.09, w: 0.82, top: t, bottom: b, gap: 0.045 }).map((c, i) => ({ ...c, shape: 'polaroid', rot: [-4, 3, 2, -3, -2, 4][i] })),
};

// [id, name, layout, theme, text place, heading label, heading example, line label, line example]
const MORE = [
  ['love4', 'Love in Four', 'g2x2', 'blush', 'top', 'Heading', 'You & Me', 'Names', 'Riya & Aman'],
  ['family6', 'Family Wall', 'g3x2', 'ivory', 'top', 'Heading', 'Our Happy Family', 'Family name', 'The Sharmas'],
  ['eight', 'Eight Smiles', 'g2x4', 'snow', 'top', 'Heading', 'Best Friends Forever', 'Names', 'Riya · Neha · Simran'],
  ['soft9', 'Soft Squares', 'g3x3r', 'lilac', 'top', 'Heading', 'Happy Birthday', 'Name', 'Riya'],
  ['dozen', 'A Dozen Days', 'g3x4', 'kraft', 'top', 'Heading', '12 Months of Us', 'Names or year', 'Riya & Aman · 2026'],
  ['sixteen', 'Sixteen Snaps', 'g4x4', 'noir', 'top', 'Heading', 'Our Story', 'Names or year', 'Riya & Aman · 2026'],
  ['then-now', 'Then & Now', 'rows2', 'ivory', 'bottom', 'Heading', 'Then & Now', 'A short line', 'Still you, always you'],
  ['three-chapters', 'Three Chapters', 'rows3', 'sky', 'top', 'Heading', 'Our Journey', 'A short line', 'Delhi · Goa · Manali'],
  ['side-by-side', 'Side by Side', 'cols3', 'mint', 'bottom', 'Heading', 'Sisters Forever', 'Names', 'Riya · Neha · Pooja'],
  ['film', 'Film Strip', 'film4', 'noir', 'top', 'Heading', 'Our Movie', 'A short line', 'Starring Riya & Aman'],
  ['moment-two', 'Moment & Two', 'heroTop2', 'peach', 'bottom', 'Heading', 'Happy Anniversary', 'Names', 'Riya & Aman'],
  ['moment-three', 'Moment & Three', 'heroTop3', 'ivory', 'bottom', 'Heading', 'Happy Birthday Mom', 'A short line', 'Love you always'],
  ['big-below', 'Big Below', 'heroBottom4', 'navy', 'top', 'Heading', 'Our Trip', 'Place or year', 'Goa · 2026'],
  ['lean-left', 'Lean Left', 'heroLeft2', 'kraft', 'bottom', 'Heading', 'Best Dad Ever', 'A short line', 'Love, your kids'],
  ['tall-story', 'Tall Story', 'heroLeft3', 'blush', 'bottom', 'Heading', 'Will You Marry Me?', 'Names', 'Riya & Aman'],
  ['triptych', 'Triptych', 'triptych', 'wine', 'top', 'Heading', 'Happy Anniversary', 'Names or years', 'Riya & Aman · 10 years'],
  ['mosaic', 'Mosaic', 'mosaic', 'snow', 'top', 'Heading', 'Memories', 'Names or year', 'Class of 2026'],
  ['four-bubbles', 'Four Bubbles', 'circle4', 'blush', 'top', 'Heading', 'Little Princess', 'Name', 'Baby Aarya'],
  ['six-bubbles', 'Six Bubbles', 'circle6', 'sky', 'top', 'Heading', 'Happy Birthday', 'Name', 'Kabir turns 5'],
  ['nine-bubbles', 'Nine Bubbles', 'circle9', 'mint', 'top', 'Heading', 'Squad Goals', 'Names', 'The Gang · 2026'],
  ['spotlight', 'Spotlight', 'circleTop3', 'lilac', 'bottom', 'Heading', 'Happy Birthday', 'Name', 'Riya'],
  ['halo', 'Halo', 'ring8', 'navy', 'top', 'Heading', 'Happy Birthday', 'Name', 'Riya turns 25'],
  ['rose-halo', 'Rose Halo', 'ring8', 'rose', 'top', 'Heading', 'Happy Anniversary', 'Names', 'Riya & Aman'],
  ['little-hive', 'Little Hive', 'honey4', 'kraft', 'top', 'Heading', 'Home Sweet Home', 'Family name', 'The Kapoors'],
  ['hive-of-five', 'Hive of Five', 'honey5', 'peach', 'top', 'Heading', 'Friends Forever', 'Names', 'Riya · Neha · Simran'],
  ['big-hive', 'Big Hive', 'honey10', 'noir', 'top', 'Heading', 'Our Family', 'Family name', 'The Sharmas'],
  ['two-polaroids', 'Two Polaroids', 'pola2', 'kraft', 'top', 'Heading', 'Us', 'Names', 'Riya & Aman'],
  ['polaroid-trail', 'Polaroid Trail', 'pola3', 'ivory', 'top', 'Heading', 'Best Moments', 'A short line', 'Summer 2026'],
  ['polaroid-wall', 'Polaroid Wall', 'pola6', 'blush', 'top', 'Heading', 'Our Little Moments', 'Names', 'Riya & Aman'],
  ['midnight-four', 'Midnight Four', 'g2x2', 'noir', 'top', 'Heading', 'Forever Yours', 'Names', 'Riya & Aman'],
  ['garden-six', 'Garden Six', 'g3x2', 'mint', 'bottom', 'Heading', 'Happy Mother\'s Day', 'A short line', 'Love, your family'],
  ['wine-eight', 'Wine Eight', 'g2x4', 'wine', 'top', 'Heading', 'Cheers to Us', 'Names or years', 'Riya & Aman · 5 years'],
  ['peach-squares', 'Peach Squares', 'g3x3r', 'peach', 'top', 'Heading', 'Baby\'s First Year', 'Name', 'Aarya'],
  ['starry-dozen', 'Starry Dozen', 'g3x4', 'navy', 'top', 'Heading', 'Year in Pictures', 'Year', '2026'],
  ['lilac-sixteen', 'Lilac Sixteen', 'g4x4', 'lilac', 'top', 'Heading', 'Happy Birthday', 'Name', 'Riya'],
  ['before-after', 'Before & After', 'rows2', 'noir', 'bottom', 'Heading', 'Then & Now', 'A short line', '10 years together'],
  ['rose-film', 'Rose Film', 'film4', 'rose', 'top', 'Heading', 'Love Story', 'Names', 'Riya & Aman'],
  ['blue-moment', 'Blue Moment', 'heroTop3', 'sky', 'bottom', 'Heading', 'Happy Father\'s Day', 'A short line', 'Our hero, always'],
  ['clean-triptych', 'Clean Triptych', 'triptych', 'snow', 'bottom', 'Heading', 'Wedding Day', 'Names or date', 'Riya & Aman · 14.02.2026'],
  ['wine-mosaic', 'Wine Mosaic', 'mosaic', 'wine', 'top', 'Heading', 'Happy Anniversary', 'Names', 'Riya & Aman'],
  ['rose-bubbles', 'Rose Bubbles', 'circle6', 'rose', 'top', 'Heading', 'I Love You', 'Names', 'Riya & Aman'],
  ['mint-hive', 'Mint Hive', 'honey10', 'mint', 'top', 'Heading', 'Friends Forever', 'Names', 'The Gang'],
];

const PLACES = {
  top: { area: (H) => [H * 0.14, H * 0.885], title: 0.085, line: 0.935 },
  bottom: { area: (H) => [H * 0.045, H * 0.8], title: 0.865, line: 0.935 },
};

export const PATTERNS = [
  ...BASE,
  ...MORE.map(([id, name, layout, theme, place, tLabel, tEx, lLabel, lEx]) => ({
    id,
    name,
    ...THEMES[theme],
    texts: [
      { key: 'title', label: tLabel, example: tEx, y: PLACES[place].title, size: 0.085, font: 'script', color: 'accent' },
      { key: 'line', label: lLabel, example: lEx, y: PLACES[place].line, size: 0.034, font: 'sans' },
    ],
    slots: (H) => LAYOUTS[layout](...PLACES[place].area(H)),
  })),
];

export const PATTERN_BY_ID = Object.fromEntries(PATTERNS.map((p) => [p.id, p]));

/** The photo boxes of a design at a print ratio, in layout units, with each box's aspect. */
export function slotsFor(pattern, ratio) {
  const H = 1 / ratio;
  return pattern.slots(H).map((s) => {
    const photo = photoBox(s);
    return { ...s, photo, aspect: photo.w / photo.h };
  });
}

// A polaroid has a white card around the photo; the photo box is inside it.
function photoBox(s) {
  if (s.shape !== 'polaroid') return { x: s.x, y: s.y, w: s.w, h: s.h };
  const pad = s.w * 0.06;
  return { x: s.x + pad, y: s.y + pad, w: s.w - 2 * pad, h: s.h - pad - s.w * 0.2 };
}

/* ------------------------------------------------------------------- drawing */

function pathShape(ctx, shape, x, y, w, h, r = 0) {
  ctx.beginPath();
  if (shape === 'circle') {
    ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
  } else if (shape === 'hex') {
    ctx.moveTo(x + w / 2, y);
    ctx.lineTo(x + w, y + h / 4);
    ctx.lineTo(x + w, y + (3 * h) / 4);
    ctx.lineTo(x + w / 2, y + h);
    ctx.lineTo(x, y + (3 * h) / 4);
    ctx.lineTo(x, y + h / 4);
  } else {
    const rr = Math.min(r * Math.min(w, h) * 4, w / 2, h / 2);
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
  }
  ctx.closePath();
}

function placeholder(ctx, x, y, w, h, n, dark) {
  ctx.fillStyle = dark ? '#3a3a3a' : '#e7dfe3';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = dark ? 'rgba(255,255,255,.22)' : 'rgba(120,80,100,.22)';
  const s = Math.min(w, h);
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2 - s * 0.12, s * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x + w / 2, y + h / 2 + s * 0.28, s * 0.3, s * 0.2, 0, Math.PI, 0);
  ctx.fill();
  if (n != null && s > 40) {
    ctx.fillStyle = dark ? 'rgba(255,255,255,.75)' : 'rgba(90,40,60,.7)';
    ctx.font = `600 ${Math.max(10, s * 0.13)}px Outfit, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(String(n), x + s * 0.06, y + s * 0.05);
  }
}

const isDark = (hex) => {
  const v = parseInt(String(hex).slice(1), 16);
  return ((v >> 16) & 255) * 0.3 + ((v >> 8) & 255) * 0.59 + (v & 255) * 0.11 < 110;
};

/**
 * Draw a design's artwork (no frame) at `width` px into ctx at (0, 0).
 * photos[i] = { img, crop } or null; texts = { title, line } (missing → nothing, or the
 * examples when useExamples is set, as in the gallery).
 */
export function drawArtwork(ctx, { pattern, ratio, width, photos = [], texts = {}, useExamples = false }) {
  const W = width;
  const H = width / ratio;
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, pattern.bg[0]);
  bg.addColorStop(1, pattern.bg[1]);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const dark = isDark(pattern.bg[0]);
  const slots = slotsFor(pattern, ratio);

  slots.forEach((s, i) => {
    const p = s.photo;
    ctx.save();
    if (s.rot) {
      const cx = (s.x + s.w / 2) * W;
      const cy = (s.y + s.h / 2) * W;
      ctx.translate(cx, cy);
      ctx.rotate((s.rot * Math.PI) / 180);
      ctx.translate(-cx, -cy);
    }
    if (s.shape === 'polaroid') {
      ctx.shadowColor = 'rgba(0,0,0,.25)';
      ctx.shadowBlur = W * 0.015;
      ctx.shadowOffsetY = W * 0.006;
      ctx.fillStyle = '#fffdf8';
      ctx.fillRect(s.x * W, s.y * W, s.w * W, s.h * W);
      ctx.shadowColor = 'transparent';
    } else {
      // A thin light edge lifts the photo off the background.
      ctx.save();
      pathShape(ctx, s.shape, s.x * W - W * 0.005, s.y * W - W * 0.005, s.w * W + W * 0.01, s.h * W + W * 0.01, s.r || 0);
      ctx.fillStyle = dark ? 'rgba(255,255,255,.85)' : '#ffffff';
      ctx.shadowColor = 'rgba(0,0,0,.18)';
      ctx.shadowBlur = W * 0.01;
      ctx.fill();
      ctx.restore();
    }
    const [x, y, w, h] = [p.x * W, p.y * W, p.w * W, p.h * W];
    pathShape(ctx, s.shape === 'polaroid' ? 'rect' : s.shape, x, y, w, h, s.shape === 'polaroid' ? 0 : s.r || 0);
    ctx.clip();
    const photo = photos[i];
    if (photo?.img) {
      ctx.translate(x, y);
      drawCrop(ctx, photo.img, s.aspect, photo.crop, w);
    } else {
      placeholder(ctx, x, y, w, h, i + 1, dark && s.shape !== 'polaroid');
    }
    ctx.restore();
  });

  // Text: fixed rows, or a share of the band below the photos ('band').
  const lowest = Math.max(...slots.map((s) => s.y + s.h)) * W;
  for (const t of pattern.texts) {
    const value = String(texts[t.key] || (useExamples ? t.example : '') || '').trim();
    if (!value) continue;
    const y = t.at === 'band' ? lowest + (H * 0.97 - lowest) * t.y : t.y * H;
    let size = t.size * W;
    const family = t.font === 'script' ? 'Caveat, cursive' : 'Outfit, sans-serif';
    const weight = t.font === 'script' ? 700 : 500;
    ctx.font = `${weight} ${size}px ${family}`;
    while (ctx.measureText(value).width > W * 0.88 && size > 8) {
      size *= 0.94;
      ctx.font = `${weight} ${size}px ${family}`;
    }
    ctx.fillStyle = t.color === 'accent' ? pattern.accent : pattern.ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(value, W / 2, y);
  }
  return { width: W, height: H };
}

/**
 * Draw the framed design into a canvas `width` px wide: frame moulding around the artwork, and
 * with `wall` a soft wall and shadow behind it (the preview). Returns the canvas.
 */
export function drawFramed(canvas, { pattern, ratio, frame = 'black', width, photos, texts, useExamples, wall = false }) {
  const f = FRAMES[frame] || FRAMES.black;
  const pad = wall ? width * 0.09 : 0;
  const fw = width - pad * 2; // frame outer width
  const border = fw * 0.055;
  const artW = fw - border * 2;
  const artH = artW / ratio;
  const fh = artH + border * 2;
  canvas.width = Math.round(width);
  canvas.height = Math.round(fh + pad * 2);
  const ctx = canvas.getContext('2d');

  if (wall) {
    const g = ctx.createLinearGradient(0, 0, 0, canvas.height);
    g.addColorStop(0, '#f3ece4');
    g.addColorStop(1, '#e6dbcf');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.shadowColor = 'rgba(40, 25, 15, .35)';
    ctx.shadowBlur = width * 0.04;
    ctx.shadowOffsetY = width * 0.02;
    ctx.fillStyle = f.outer;
    ctx.fillRect(pad, pad, fw, fh);
    ctx.restore();
  }

  // Moulding: outer edge, bevelled face, inner lip.
  ctx.fillStyle = f.outer;
  ctx.fillRect(pad, pad, fw, fh);
  const face = ctx.createLinearGradient(pad, pad, pad + fw, pad + fh);
  face.addColorStop(0, f.face[0]);
  face.addColorStop(1, f.face[1]);
  ctx.fillStyle = face;
  const edge = border * 0.12;
  ctx.fillRect(pad + edge, pad + edge, fw - edge * 2, fh - edge * 2);
  ctx.fillStyle = f.lip;
  ctx.fillRect(pad + border - edge, pad + border - edge, artW + edge * 2, artH + edge * 2);

  ctx.save();
  ctx.translate(pad + border, pad + border);
  ctx.beginPath();
  ctx.rect(0, 0, artW, artH);
  ctx.clip();
  drawArtwork(ctx, { pattern, ratio, width: artW, photos, texts, useExamples });
  ctx.restore();
  // Glass sheen.
  const sheen = ctx.createLinearGradient(pad, pad, pad + fw, pad + fh);
  sheen.addColorStop(0, 'rgba(255,255,255,.10)');
  sheen.addColorStop(0.4, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(pad + border, pad + border, artW, artH);
  return canvas;
}

/** The print-ready artwork alone (what we print), `width` px wide. */
export function drawPrint(canvas, { pattern, ratio, width, photos, texts }) {
  canvas.width = Math.round(width);
  canvas.height = Math.round(width / ratio);
  drawArtwork(canvas.getContext('2d'), { pattern, ratio, width, photos, texts });
  return canvas;
}
