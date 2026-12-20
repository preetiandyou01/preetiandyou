// Collage frame builder (see src/lib/collage.js and src/components/CollageBuilder.jsx): the buyer
// picks a frame colour and size, a collage design, adds and crops a photo for each slot and sees
// the framed preview; photos, text and the print-ready artwork travel with the cart line into the
// Shopify order.
//
// A product gets the builder with the Shopify product tag "collage-builder" (Admin → Products).
// Its sizes are the product's Size variants (8x10, 10x14, 12x18...), each with its own price.

export const COLLAGE_TAG = 'collage-builder';
export const TEXT_MAX = 40;

// A product made for one design carries "collage-design-<design id>" next to "collage-builder";
// its builder opens with that design already chosen.
export const DESIGN_TAG = 'collage-design-';

/** Is the collage builder turned on for this product, and is it made for one design? */
export function customiserFor(product) {
  const tags = (product?.tags || []).map((t) => String(t).trim().toLowerCase());
  if (!tags.includes(COLLAGE_TAG)) return null;
  const design = tags.find((t) => t.startsWith(DESIGN_TAG));
  return design ? { collage: true, design: design.slice(DESIGN_TAG.length) } : { collage: true };
}

/** The product's tags with the builder turned on or off; every other tag is kept. */
export function customiserTags(tags = [], on = false) {
  const keep = tags.filter((t) => String(t).trim().toLowerCase() !== COLLAGE_TAG);
  return on ? [...keep, COLLAGE_TAG] : keep;
}

/* ------------------------------------------------------------------ crop maths
 * A crop is { x, y, zoom, rotate }: x and y move the photo by a share of the frame's width and
 * height, zoom ≥ 1 enlarges it past "just covers the frame", rotate is 0, 90, 180 or 270.
 * The same numbers draw the small editor on screen and the full-size photo we upload. */

export const NO_CROP = { x: 0, y: 0, zoom: 1, rotate: 0 };
export const MAX_ZOOM = 4;

/** Scale and on-screen size of the photo inside a frame `width` wide. */
export function cropLayout(img, aspect, crop, width) {
  const height = width / aspect;
  const turned = crop.rotate % 180 !== 0;
  const w = turned ? img.height : img.width;
  const h = turned ? img.width : img.height;
  const scale = Math.max(width / w, height / h) * crop.zoom;
  return { width, height, scale, shownW: w * scale, shownH: h * scale };
}

/** Keep the photo covering the whole frame: no empty edges. */
export function clampCrop(img, aspect, crop) {
  const zoom = Math.min(MAX_ZOOM, Math.max(1, Number(crop.zoom) || 1));
  const rotate = ((Math.round((Number(crop.rotate) || 0) / 90) * 90) % 360 + 360) % 360;
  const next = { ...crop, zoom, rotate };
  const { width, height, shownW, shownH } = cropLayout(img, aspect, next, 1);
  const mx = (shownW - width) / 2 / width;
  const my = (shownH - height) / 2 / height;
  const clip = (v, m) => Math.max(-m, Math.min(m, Number(v) || 0));
  return { x: clip(next.x, mx), y: clip(next.y, my), zoom, rotate };
}

/** Draw the cropped photo into a 2D context of size width × width/aspect. */
export function drawCrop(ctx, img, aspect, crop, width) {
  const { height, scale } = cropLayout(img, aspect, crop, width);
  ctx.save();
  ctx.translate(width / 2 + crop.x * width, height / 2 + crop.y * height);
  ctx.rotate((crop.rotate * Math.PI) / 180);
  ctx.scale(scale, scale);
  ctx.drawImage(img, -img.width / 2, -img.height / 2, img.width, img.height);
  ctx.restore();
}

/* ------------------------------------------------------------ cart line notes
 * Shopify shows line notes at checkout and on the order. Notes whose key starts with "_" are
 * hidden from the buyer, so the long photo addresses go there and the admin shows them. */

export function customAttributes({ photos = [], details = [], preview = '' }) {
  const out = details.filter((d) => d.key && String(d.value || '').trim()).map((d) => ({ key: d.key, value: String(d.value).trim().slice(0, 120) }));
  out.push({ key: 'Photos', value: `${photos.length} added` });
  photos.forEach((url, i) => out.push({ key: `_Photo ${i + 1}`, value: url }));
  if (preview) out.push({ key: '_Preview', value: preview });
  return out;
}

/** Read the notes back: { photos, preview, details } (details are the ones buyers can see). */
export function readCustomAttributes(attributes = []) {
  const photos = [];
  let preview = '';
  const details = [];
  for (const { key, value } of attributes || []) {
    const m = /^_Photo (\d+)$/.exec(key);
    if (m) photos[Number(m[1]) - 1] = value;
    else if (key === '_Preview') preview = value;
    else if (!String(key).startsWith('_')) details.push({ key, value });
  }
  return { photos: photos.filter(Boolean), preview, details };
}

/** "📸 9 photos · Riya & Aman": a short line for the cart, or '' when the line has no photos. */
/** "📸 5 photos · Big Moment · Black frame": a short line for the cart, or '' without photos. */
export function customLabel(attributes = []) {
  const { photos, details } = readCustomAttributes(attributes);
  if (!photos.length) return '';
  const get = (k) => details.find((d) => d.key === k)?.value;
  return [`📸 ${photos.length} ${photos.length === 1 ? 'photo' : 'photos'}`, get('Design'), get('Frame') && `${get('Frame')} frame`].filter(Boolean).join(' · ');
}
