# Admin setup (ek baar karna hai, ~10 minute)

Admin panel: **https://preetiandyou.com/admin**

Isme ye sections hain:

- Dashboard
- Orders
- Customers
- Products & Stock
- Kharcha & Profit
- Marketing & Social
- Site images

Orders, Customers, Stock aur Kharcha seedha Shopify se live chalte hain, isliye phone ya laptop kahin se bhi same data dikhega.
Iske liye neeche ke steps ek baar karne hain.

> Keys aur password sirf **Vercel** mein daalna. Chat, code, GitHub ya WhatsApp mein kabhi paste mat karna.

## 1. Shopify app banao

1. https://dev.shopify.com/dashboard kholo aur apne Shopify store login se sign in karo.
2. **Create app** dabao. Naam rakho: `Store admin`.
3. Naya **version** banao aur **Admin API scopes** mein ye sab tick karo:
   ```
   read_orders, write_orders, read_customers, write_customers,
   read_products, write_products, read_inventory, write_inventory,
   read_locations, read_metaobject_definitions, write_metaobject_definitions,
   read_metaobjects, write_metaobjects,
   read_publications, write_publications,
   read_content, write_content,
   read_files, write_files,
   read_discounts, write_discounts
   ```
   `read_publications` / `write_publications` artist products ko approve karke Online Store + Headless par publish karne ke liye zaroori hain.
   `read_files` / `write_files` photos upload karne ke liye zaroori hain: blog cover photo, Site images, aur artist/vendor product photos.
   Purane (60 din se pehle ke) orders bhi chahiye to `read_all_orders` bhi maango.
4. **Protected customer data** mein ye allow karo: name, email, phone, address. Iske bina customers ke naam aur phone nahi dikhenge.
5. Version **Release** karo, phir app ko apne store (y3pxqz-xs) par **Install** karo.
6. App ki **Settings** se **Client ID** aur **Client secret** copy karo.

## 2. Vercel mein keys daalo

Vercel → project → **Settings → Environment Variables** mein ye add karo (Production):

| Name | Value |
| --- | --- |
| `SHOPIFY_CLIENT_ID` | Shopify app ka Client ID |
| `SHOPIFY_CLIENT_SECRET` | Shopify app ka Client secret |
| `ADMIN_EMAIL` | Admin login ka email |
| `ADMIN_PASSWORD` | Ek strong naya password (kam se kam 12 characters) |
| `ADMIN_SESSION_SECRET` | *(optional)* koi bhi lamba random text |
| `VERCEL_DEPLOY_HOOK_URL` | *(optional)* Vercel Deploy Hook ka URL. Blog post publish/delete hone par site khud rebuild hoti hai (neeche **Blog** dekho) |

Store domain pehle se `VITE_SHOPIFY_STORE_DOMAIN` se le liya jaata hai.

Phir **Deployments → latest → Redeploy** karo.

## 3. Check karo

1. `/admin` par naye email/password se login karo.
2. **Setup** tab kholo. Usme hara “Connected to …” dikhna chahiye.
3. Agar koi permission missing dikhe, to Shopify app mein woh scope add karo, naya version release karo, app ko update/approve karo, aur **Check again** dabao.

## Kaise kaam karta hai (short)

- **Login:** password server par check hota hai. Browser mein 7 din ka secure cookie rehta hai. 5 galat try ke baad 1 minute ka block lagta hai.
- **Orders:** WhatsApp ka order “New order” se Shopify mein ban jaata hai (tag `whatsapp-order`) aur stock apne aap kam hota hai. Order ka status New → Packed → Shipped → Delivered order ke tags (`status:…`) mein save hota hai. Cancel karne par stock wapas aa jaata hai.
- **Profit:** sales − product cost − kharcha. Product ka cost price **Products & Stock** mein bharo.
- **Kharcha:** Shopify metaobject `business_expense` mein save hota hai. Ye pehli baar khud ban jaata hai.
- **Leads:** website ke page **/corporate/new-joinee-kits** par companies new joinee kits / bulk gifts ka form bharti hain. Har enquiry Shopify metaobject `corporate_enquiry` mein save hoti hai aur Admin → **Leads** mein dikhti hai (naye leads ka badge). Wahan se WhatsApp/call/email karo, status (New → Contacted → Quote sent → Won/Lost) aur private note rakho, ya Excel (CSV) nikaalo.
- **Marketing & Social** browser mein hi chalta hai. Iske liye Shopify keys ki zaroorat nahi hai.
- **Site images:** naya photo pehle sirf aapke browser mein dikhta hai. **Publish for all visitors** dabane par photo Shopify Files mein upload hota hai aur sabko dikhta hai.

## Blog aur Site content

- **Blog** tab: post likho (title, summary, content, cover photo, tags, SEO title/description). **Save draft** se post chhupi rehti hai; **Publish** se `/blog/<url>` par live hoti hai. Aage ki date daalo to post us din apne aap live hogi (Scheduled).
- Posts Shopify ke blog **"Preeti & You Blog"** (handle `blog`) mein articles ke roop mein save hoti hain (Shopify admin → Online Store → Blog posts). Blog pehli post par khud ban jaata hai.
- Content mein sirf safe formatting bachti hai (headings, bold, lists, links, photos, quotes). Script ya style apne aap hat jaate hain.
- **Site content** tab: upar ki scrolling announcement bar ki lines aur home page heading ka text. Shopify metaobject `site_content` mein save hota hai; khaali chhodo to website ka purana text dikhta hai.
- Badlav sab visitors ko **lagbhag 1 minute** mein dikhte hain.
- **Google ke liye:** post turant website par dikhti hai. Google/AI ko ready HTML page aur sitemap entry agle deploy par milti hai. Ye publish par turant ho, iske liye Vercel → project → **Settings → Git → Deploy Hooks** mein ek hook banao (branch `main`) aur uska URL `VERCEL_DEPLOY_HOOK_URL` mein daalo. Build ke time bhi wahi Shopify keys (`SHOPIFY_CLIENT_ID`, `SHOPIFY_CLIENT_SECRET`) chahiye, jo Vercel mein pehle se hain.
- Iske liye Shopify app mein `read_content` aur `write_content` scopes chahiye, aur cover photo ke liye `read_files` aur `write_files` (sab upar list mein hain). Purane setup mein ye add karke app ka naya version release karo, phir Shopify admin → Settings → Apps → Store admin → **Open app** se naya access **Update** karo.

## Artists (multivendor)

Artist website par **/artist** (footer: “Sell as an Artist”) se join karte hain:

1. Artist apne normal customer account se login/register karta hai aur artist form bharta hai (naam, store naam, mobile, UPI).
2. Admin → **Artists → Approval queue** mein artist ko Approve / Reject (wajah ke saath) karo.
3. Approved artist product bhejta hai (naam, description, category, price, MRP, stock, max 5 photos). Product Shopify mein **Draft** banta hai (tag `review-pending`), website par nahi dikhta.
4. Admin product ko Approve karta hai to woh **Active** hota hai aur Online Store + Headless par publish hota hai. Reject par wajah artist ko dikhti hai.
5. Live product mein artist price/stock turant badal sakta hai. Naam/description/category/photo badle to woh “edit pending” mein jaata hai; approve hone tak purana version live rehta hai.
6. **Commission** tab mein default % aur har category ka alag % set karo. Rate badalne se purane orders ka hisaab nahi badalta.
7. **Hisaab & payouts**: sirf paid orders gine jaate hain; delivered orders ki kamai “payable” hoti hai. Paisa khud UPI/bank se bhejo aur yahan record karo (system paisa nahi bhejta).
8. Suspend karne par artist ke saare live products website se hat jaate hain.

Artist categories: Photo Frames, Personalised Gifts, Jewellery & Accessories, Cards & Keepsakes, Portrait Sketches, Crochet & Handmade, Gift Hampers.

Artist login ke liye Vercel mein `VITE_SHOPIFY_STOREFRONT_TOKEN` pehle se hai, wahi server bhi use karta hai. Data Shopify metaobjects (`artist_profile`, `artist_payout`, `marketplace_config`) mein rehta hai; ye pehli baar khud ban jaate hain.

## Local testing (developers)

Asli keys ke bina sample data se try karne ke liye `.env.local` mein ye daalo (ye file commit nahi hoti):

```
ADMIN_MOCK_SHOPIFY=1
ADMIN_EMAIL=you@localhost.test
ADMIN_PASSWORD=any-local-test-password
```

Phir `npm run dev` chalao aur `/admin` kholo. Tests ke liye `npm test` chalao.
