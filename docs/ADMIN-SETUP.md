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
   read_metaobjects, write_metaobjects
   ```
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
- **Marketing & Social** aur **Site images** browser mein hi chalte hain. Inke liye Shopify keys ki zaroorat nahi hai.

## Local testing (developers)

Asli keys ke bina sample data se try karne ke liye `.env.local` mein ye daalo (ye file commit nahi hoti):

```
ADMIN_MOCK_SHOPIFY=1
ADMIN_EMAIL=you@localhost.test
ADMIN_PASSWORD=any-local-test-password
```

Phir `npm run dev` chalao aur `/admin` kholo. Tests ke liye `npm test` chalao.
