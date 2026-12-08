# New products (from the 2 WhatsApp zips, 9 Dec 2026)

Data: `src/data/new-products.json`. Photos: `public/images/products/new/`. Every product and variant is ₹299 for now, with stock 25 each.

| # | Product | Variants | Photos used |
|---|---|---|---|
| 1 | Gold Heart Pendant Necklace | – | 72, 1, 3 |
| 2 | Emerald Green Stone Pendant | – | 70 |
| 3 | Flower Charm Pendant Necklace | – | 71, 73 |
| 4 | Bow Necklace & Earrings Set | – | 69 |
| 5 | Multicolour Crystal Vine Bracelet | – | 75, 74, 76, 77 |
| 6 | Star Charm Bracelet | – | 78 |
| 7 | Custom Collage Photo Frame | Square 5x5 / A5 / A4 | 61, 63, 65 |
| 8 | Wall Mount Photo Frame Set (5 pcs) | – | 5, 4, 2 |
| 9 | Plain Photo Frame | White / Black / Silver | 55, 60, 59, 57, 58, 62 |
| 10 | Custom Polaroid Prints | Mini / Medium / Big | 42 |
| 11 | Teddy & Accessories Gift Hamper | – | 43 |
| 12 | Raksha Bandhan Gift Hamper | – | 47 |
| 13 | Gift Wrapping | – | 8 |

## Not listed yet

- Rose Pendant Necklace: the only photo (6) is a phone screenshot. Needs a clean photo.
- Magnetic Gift Box (Red / Gold): only screenshots of another app (39, 41, 44). Needs own photos.
- Left out: shipping-label parcels (9–11), "Snappy Store" polaroid ads (29–38), other screenshots (7, 45, 46, 49, 53), logos (64–68), customer photos (13–28, 48, 50–54), all 38 videos.

## Status

All 13 products were created in Shopify on 9 Dec 2026 via the Shopify connector and published to the Headless and Online Store channels.

To re-run the upload with the script instead (needs .admin.env; existing handles are skipped):

```
node scripts/import-to-shopify.mjs --file src/data/new-products.json --limit 1
node scripts/import-to-shopify.mjs --file src/data/new-products.json
node scripts/publish-to-storefront.mjs
```
