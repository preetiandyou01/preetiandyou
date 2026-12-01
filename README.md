# Preeti & You — React + Shopify storefront

A React + Vite storefront for Preeti & You. Shopify handles products, inventory, cart, checkout, payments, orders and customers; this app renders the shopping experience and the static pages.

Until Shopify credentials are supplied, the app runs in **demo mode** with the migrated catalogue (`src/data/seed.json`) and a local cart/wishlist/orders stored in the browser. No payment is taken in demo mode.

---

## Quick start

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production bundle in dist/
npm run lint
```

Node 20+ recommended.

---

## Demo mode

With no `.env` file, everything works locally:

- 8 demo gift products and 19 categories remain as a local fallback
- 330 optimized product images in `public/images/products/`
- Local cart, wishlist, recently viewed, coupons and orders (`localStorage`)
- Coupon `NEW100` gives ₹100 off
- Without Shopify credentials, login/register accept any credentials; accounts live in this browser only. When Storefront credentials exist, customer accounts always use Shopify — even while the product grid is empty.
- Checkout is a simulated 2-step flow with a local order and printable invoice

A small **Demo store** label appears in the header only when local demo products exist (Shopify not connected). Customer auth is Shopify-backed whenever Storefront credentials are configured.

---

## Admin dashboard (storefront images only)

Open **`/admin`** to change the logo, homepage hero, static page banners and the product fallback image. The page is protected by an email + password sign-in screen; the session lasts until the browser tab is closed and **Sign out** ends it immediately.

- Each card shows the exact size to create in Canva/Photoshop: hero banners **2100 × 750 px**, page banners **1920 × 320 px**, header logo **600 × 160 px**, favicon **512 × 512 px**, product placeholder **800 × 1000 px**.
- The homepage supports up to **three hero banners** that rotate automatically every 6 seconds (arrows + dots on desktop, dots on mobile). Empty hero slots are hidden.
- Credentials live in `src/pages/Admin.jsx` as a SHA-256 hash (the plain password is never stored in the code or the built bundle). To change them, replace `ADMIN_CREDENTIAL_HASH` with the SHA-256 of `email::password` (lowercase email).
- This is a client-side gate: it keeps casual visitors out, but it is not server-grade security. If the site ever gets a backend, move authentication to the server.
- Shopify remains the source of truth for products, inventory, orders, payments and shipping. The dashboard does **not** edit those — manage them in Shopify admin.
- Changes apply instantly and are saved in this browser (`localStorage`). Uploaded photos are resized before saving so they fit comfortably.
- To publish the changes for every visitor:
  1. Click **Export JSON** in the dashboard.
  2. Replace `src/data/site-images.json` with the downloaded file.
  3. Rebuild and redeploy.

  **Import JSON** restores an export in another browser. **Reset** restores the site default for one slot, and **Reset all** clears every override.
- Static page banners are hidden until an image is added. They are managed per page in `src/lib/siteImages.js` (`PAGE_BANNERS`).

---

## Connecting Shopify

Credentials for `y3pxqz-xs.myshopify.com` are already in `.env` (Storefront token) and `.admin.env` (server-side only). The store currently has **40 live products** published to its Headless channel, so the app loads the real catalogue (no **Demo store** label), creates a real Shopify cart and hands checkout to Shopify. If the store is ever emptied, the app falls back to the local seed catalogue.

To configure a different store:

1. Copy `.env.example` to `.env`:

   ```bash
   cp .env.example .env
   ```

2. In Shopify admin go to **Settings → Apps and sales channels → Develop apps → Create an app**, configure a **Storefront API** access token with at least these scopes:

   - `unauthenticated_read_product_listings`
   - `unauthenticated_read_product_inventory`
   - `unauthenticated_read_collection_listings`
   - `unauthenticated_write_carts` (and `unauthenticated_read_checkouts` if your store still uses Checkout API)
   - `unauthenticated_read_customers`, `unauthenticated_write_customers`

3. Fill in `.env`:

   ```env
   VITE_SHOPIFY_STORE_DOMAIN=your-store.myshopify.com
   VITE_SHOPIFY_STOREFRONT_TOKEN=your-storefront-access-token
   VITE_SHOPIFY_API_VERSION=2025-10
   VITE_SITE_URL=https://your-storefront-domain.com
   ```

4. Import the catalogue with `node scripts/import-to-shopify.mjs` (see below), or use the CSV files in `exports/`, then restart the dev server.

Once `VITE_SHOPIFY_STORE_DOMAIN` and `VITE_SHOPIFY_STOREFRONT_TOKEN` are set, products and collections load from Shopify. Cart lines are created through the Storefront API and **Checkout is handed off to Shopify's hosted checkout** (`cart.checkoutUrl`) — cards, UPI, wallets and any other payment method enabled in Shopify are supported without extra code. Customer login, orders, addresses and password reset also use the Storefront API.

> `VITE_*` variables are embedded in the client bundle. A Storefront token is designed to be public — never put an Admin API token, Razorpay key or SMTP password in a `VITE_*` variable.

---

## Migrating the catalogue to Shopify

`exports/` contains generated files (already produced from the seed data):

| File | Purpose |
| --- | --- |
| `shopify-products.csv` | 116 products, 150 variants, all product images. Import at **Shopify admin → Products → Import CSV**. |
| `shopify-collections.csv` | Reference list of 22 smart collections with the exact tag rule for each. Create these in **Products → Collections → Smart collection** using `Product tag is cat-<slug>`. |

Regenerate after changing `src/data/seed.json`:

```bash
node scripts/generate-seed.mjs
node scripts/export-shopify-csv.mjs --base-url https://your-public-storefront.com
```

**Images:** Shopify downloads `Image Src` URLs during import, so they must be publicly reachable. Deploy this React app (or upload `public/images/products/` to a CDN) and pass that base URL with `--base-url`. The generated CSV currently points at `https://demo.greyoca.com` as a placeholder — regenerate with your real URL before importing.

`scripts/convert-images.sh` is the helper that produced the JPEGs from the legacy PNGs.

### Importing with the Admin API (no public image host needed)

`scripts/import-to-shopify.mjs` reads `.admin.env` (gitignored) and uploads product images as base64 attachments, so it works before the storefront is deployed. It needs the Admin API scopes `read_products` and `write_products` on the app.

The app in Shopify's **Dev Dashboard** does not show a copyable `shpat_…` token. The script therefore exchanges the Client ID and Client secret for a short-lived token using the **client credentials grant** (app and store must be in the same Shopify organisation and the app must be installed on the store):

```bash
node scripts/import-to-shopify.mjs --limit 1   # trial run
node scripts/import-to-shopify.mjs             # all products
node scripts/publish-to-storefront.mjs          # publish to the Headless channel
```

The last step is required: products created through the Admin API are published to the Online Store channel only. Until they are published to the Headless channel associated with the Storefront token, the Storefront API returns an empty catalogue and the app keeps showing demo data.

`.admin.env` should contain:

```env
SHOPIFY_STORE_DOMAIN=y3pxqz-xs.myshopify.com
SHOPIFY_ADMIN_API_VERSION=2025-10
SHOPIFY_CLIENT_ID=…
SHOPIFY_CLIENT_SECRET=…
# Optional fallback for legacy custom apps that expose a token:
SHOPIFY_ADMIN_TOKEN=shpat_…
```

Re-running is safe: existing handles are skipped. `SHOPIFY_CLIENT_SECRET` is a secret — keep it out of `VITE_*`, source code and version control.

---

## Project structure

```
src/
  main.jsx, App.jsx        entry point and route table
  components/              Header, Footer, Layout, ProductCard, common UI, guards
  context/StoreContext.jsx  all store state: products, cart, wishlist, auth, orders, Shopify calls
  lib/shopify.js            Storefront GraphQL client + normalizers
  lib/storage.js            localStorage helpers
  lib/format.js             price/date/id formatting
  data/seed.json            migrated products and categories (demo fallback)
  data/site-images.json     default logo, hero and page banner images
  pages/                    Home, Shop, ProductDetail, Cart, Wishlist, Checkout,
                            OrderSuccess, Auth, Account, Orders, Invoice, Info pages,
                            Admin (site image studio at /admin)
  styles/                   design tokens and component/page/admin CSS
public/images/              logo, favicon, banners and 330 product images
scripts/                    seed generation, image conversion, Shopify CSV export
exports/                    ready-to-import Shopify CSV files
```

### Routes

`/` · `/shop` · `/products/:handle` · `/categories` · `/cart` · `/wishlist` · `/checkout` · `/order-success/:orderId` · `/login` · `/register` · `/forgot-password` · `/account` (dashboard, orders, addresses, profile, returns, invoice) · `/about` · `/contact` · `/faq` · `/track-order` · `/return-order` · `/returns` · `/cancel-order` · `/terms` · `/privacy` · `/hiring` · `/dropshipping` · `/blog`

---

## Deployment notes

Vite builds a single-page app with client-side routing. Configure your host to serve `index.html` for every unknown path (SPA fallback):

- **Netlify:** `/* /index.html 200` in `public/_redirects`
- **Vercel:** a rewrite `{ "source": "/(.*)", "destination": "/index.html" }`
- **Cloudflare Pages / nginx / Apache:** equivalent catch-all rewrite to `/index.html`

Set the same `VITE_*` environment variables at build time. Shopify's hosted checkout redirect works from any domain; add your storefront domain to Shopify's allowed redirect origins if required.

---

## Security note

The legacy PHP checkout left real-looking Razorpay and SMTP credentials in the old `.env`. They were **not** copied into this project and should be rotated in the respective provider dashboards.
