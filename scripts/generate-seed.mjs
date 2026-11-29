/**
 * One-off migration helper: reads the legacy SQL dump and writes clean JSON
 * seed data used when no Shopify Storefront credentials are configured.
 * Run: node scripts/generate-seed.mjs
 */
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const sqlPath = path.join(root, '..', 'u331441961_greyoca (3).sql');
const sql = fs.readFileSync(sqlPath, 'utf8');

function splitRow(line) {
  const values = [];
  let current = '';
  let inString = false;
  let i = 1; // skip leading "("
  for (; i < line.length - 1; i++) {
    const ch = line[i];
    if (inString) {
      if (ch === '\\') {
        const next = line[++i];
        if (next === 'n') current += '\n';
        else if (next === 'r') current += '\r';
        else if (next === 't') current += '\t';
        else current += next;
      } else if (ch === "'") inString = false;
      else current += ch;
    } else if (ch === "'") {
      inString = true;
    } else if (ch === ',') {
      values.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  values.push(current.trim());
  return values;
}

function rowsFor(table) {
  const marker = `INSERT INTO \`${table}\``;
  const rows = [];
  let at = sql.indexOf(marker);
  while (at >= 0) {
    const end = sql.indexOf(';', at);
    rows.push(
      ...sql
        .slice(at, end)
        .split('\n')
        .filter((l) => /^\(/.test(l.trim()))
        .map(splitRow)
    );
    at = sql.indexOf(marker, end);
  }
  return rows;
}

const catRows = rowsFor('categories');
const categories = catRows.map(([id, name, slug, parentId]) => ({
  id: Number(id),
  name,
  slug,
  parentId: parentId === 'NULL' ? null : Number(parentId),
}));

const productRows = rowsFor('products');
const firstInsert = sql.indexOf('INSERT INTO `products`') + 'INSERT INTO `products`'.length;
const columnsLine = sql.slice(firstInsert, sql.indexOf('VALUES', firstInsert));
const columns = [...columnsLine.matchAll(/`(\w+)`/g)].map((m) => m[1]);
console.log('product columns:', columns.length);

const slugify = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const products = productRows.map((values) => {
  const raw = Object.fromEntries(columns.map((c, i) => [c, values[i] ?? '']));
  const str = (v) => (v === 'NULL' ? '' : v);
  const num = (v) => (v === 'NULL' || v === '' ? 0 : Number(v));
  const images = [raw.image1, raw.image2, raw.image3, raw.image4]
    .map((v) => str(v))
    .filter(Boolean)
    .map((p) => '/images/products/' + path.basename(p).replace(/\.(png|jpe?g)$/i, '.jpg'));

  const title = str(raw.name);
  const sku = str(raw.sku);
  const price = num(raw.price);
  const salePrice = num(raw.sale_price);

  return {
    id: num(raw.id),
    handle: `${slugify(title)}-${sku.toLowerCase()}`,
    sku,
    title,
    description: str(raw.description).replace(/\r/g, ''),
    price: salePrice || price,
    compareAtPrice: salePrice ? price : null,
    discount: num(raw.discount),
    stock: num(raw.stock),
    sizes: str(raw.size).split(',').map((s) => s.trim()).filter(Boolean),
    color: str(raw.color),
    brand: str(raw.brand) || 'Greyoca',
    fit: str(raw.fit),
    design: str(raw.design),
    sleeve: str(raw.sleeve),
    neck: str(raw.neck),
    type: str(raw.type),
    fabric: str(raw.fabric),
    gender: str(raw.gender),
    categoryId: num(raw.category_id),
    categoryIds: str(raw.category_ids).split(',').map(Number).filter(Boolean),
    isTrending: num(raw.is_trending) === 1,
    homepageSection: str(raw.homepage_section),
    variantGroup: str(raw.variant_group),
    images,
  };
});

// Some dump rows point at images that were never included in this checkout.
// Use a sibling product's images (same category, then type, then any) instead.
const imageExists = (image) => fs.existsSync(path.join(root, 'public', image));
products.forEach((product) => {
  product.images = product.images.filter(imageExists);
});
for (const product of products) {
  if (product.images.length) continue;
  const sibling =
    products.find((p) => p.id !== product.id && p.categoryId === product.categoryId && p.images.length) ||
    products.find((p) => p.id !== product.id && p.productType === product.productType && p.images.length) ||
    products.find((p) => p.id !== product.id && p.gender === product.gender && p.images.length) ||
    products.find((p) => p.images.length);
  product.images = sibling ? [...sibling.images].slice(0, 4) : [];
}

fs.mkdirSync(path.join(root, 'src', 'data'), { recursive: true });
fs.writeFileSync(
  path.join(root, 'src', 'data', 'seed.json'),
  JSON.stringify({ categories, products }, null, 2)
);
console.log(`wrote ${categories.length} categories and ${products.length} products`);
