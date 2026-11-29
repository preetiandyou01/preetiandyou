# Greyoca — React + Shopify storefront

A headless rewrite of the original Greyoca PHP store. React + Vite on the front end; Shopify handles products, inventory, cart, checkout, payments, orders and customers.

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

- Product catalogue is intentionally empty (demo seed cleared); 41 categories remain for navigation
- 462 optimized product JPEGs in `public/images/products/`
- Local cart, wishlist, recently viewed, coupons and orders (`localStorage`)
- Coupon `NEW100` gives ₹100 off
- Without Shopify credentials, login/register accept any credentials; accounts live in this browser only. When Storefront credentials exist, customer accounts always use Shopify — even while the product grid is empty.
- Checkout is a simulated 2-step flow with a local order and printable invoice

A small **Demo store** label appears in the header only when local demo products exist (Shopify not connected). Customer auth is Shopify-backed whenever Storefront credentials are configured.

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
  pages/                    Home, Shop, ProductDetail, Cart, Wishlist, Checkout,
                            OrderSuccess, Auth, Account, Orders, Invoice, Info pages
  styles/                   design tokens and component/page CSS
public/images/              logo, favicon, banners and 462 product images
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
