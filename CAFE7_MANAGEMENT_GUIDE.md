# ☕ Cafe 7 (Amb, HP) — Complete Links & Management Guide

Everything you need to run **Cafe 7** day-to-day from your **Google Sheet** — links, table QR URLs, prices/variants, images, weekly/B3G1 offers, payment mode, notifications, and Vercel notes.

---

## 1. All Important Links

| Purpose | Live URL (Vercel — Primary) | GitHub Pages Backup |
| :--- | :--- | :--- |
| **Customer Website (Default Delivery)** | `https://cafe-7-amb.vercel.app/` | `https://ankit-1967.github.io/cafe-7/` |
| **Counter Takeaway Link (Takeaway QR)** | `https://cafe-7-amb.vercel.app/?takeaway` | `https://ankit-1967.github.io/cafe-7/?takeaway` |
| **Admin Counter / Kitchen PWA** | `https://cafe-7-amb.vercel.app/?admin=1` *(or `/admin`)* | `https://ankit-1967.github.io/cafe-7/?admin=1` |
| **Sitemap (for Google Search Console)** | `https://cafe-7-amb.vercel.app/sitemap.xml` | `https://ankit-1967.github.io/cafe-7/sitemap.xml` |
| **Robots.txt** | `https://cafe-7-amb.vercel.app/robots.txt` | `https://ankit-1967.github.io/cafe-7/robots.txt` |

---

## 2. Order Mode & Table QR Links (Auto-Detection)

- Opening the direct site (`https://cafe-7-amb.vercel.app/`) starts in **Delivery** mode by default.
- Opening `https://cafe-7-amb.vercel.app/?takeaway` starts directly in **Takeaway** mode (ideal for a counter takeaway QR standee).
- Opening any `?table=` (or `?t=`) link automatically turns on **Dine-In** mode for that table (`6 hours` cached) and shows **Table #X Active** on the customer's phone. Without a table link, customers see **Takeaway** and **Delivery** only.

### Ready-to-Use Table Links (Tables 1–12)
| Table | Live Vercel URL (Primary for QR Print) |
| :--- | :--- |
| **Table 1** | `https://cafe-7-amb.vercel.app/?table=1` |
| **Table 2** | `https://cafe-7-amb.vercel.app/?table=2` |
| **Table 3** | `https://cafe-7-amb.vercel.app/?table=3` |
| **Table 4** | `https://cafe-7-amb.vercel.app/?table=4` |
| **Table 5** | `https://cafe-7-amb.vercel.app/?table=5` |
| **Table 6** | `https://cafe-7-amb.vercel.app/?table=6` |
| **Table 7** | `https://cafe-7-amb.vercel.app/?table=7` |
| **Table 8** | `https://cafe-7-amb.vercel.app/?table=8` |
| **Table 9** | `https://cafe-7-amb.vercel.app/?table=9` |
| **Table 10** | `https://cafe-7-amb.vercel.app/?table=10` |
| **Table 11** | `https://cafe-7-amb.vercel.app/?table=11` |
| **Table 12** | `https://cafe-7-amb.vercel.app/?table=12` |

> **Tip:** Custom names like `?table=VIP` or `?table=Outdoor1` also work. Print fresh QR codes once your final Vercel URL is live.

---

## 3. How to Edit Menu Prices, Variants & Items (`Menu` Tab)

Open your Google Sheet **`Menu`** tab. Changes update automatically when customers load or refresh the site.

### Menu Columns
| Column | What to Write | Notes |
| :--- | :--- | :--- |
| **`id`** | Unique code (e.g. `PIZ-01`, `SNK-16`) | Never duplicate an `id` |
| **`category`** | `combos`, `pizza`, `burgers`, `snacks`, `sandwiches`, `chaap`, `noodles`, `pasta`, `maggi`, `prantha`, `coffee`, `shakes`, `beverages` | Controls which category tab shows the item |
| **`name`** | Item title (e.g. `Cheese Burger`) | Displayed on card & receipt |
| **`price`** | `80` OR `50/80` OR `180/340/499` | Controls variants (see rules below) |
| **`description`** | Short 1-line description | Shown under item title |
| **`image_url`** | `/images/...`, `https://...`, or Google Drive link | See Section 4 |
| **`is_veg`** | `TRUE` or `FALSE` | Green Veg icon |
| **`is_bestseller`** | `TRUE` or `FALSE` | Adds 🔥 **SPECIAL** badge (and shows in **3D Showcase** when no `is_3d` column is set) |
| **`is_3d`** *(Optional)* | `TRUE` or `FALSE` | If set `TRUE` on specific rows, only those curated items appear in the **Real 3D Signature Creations** section |
| **`prep_time`** *(Optional)* | `12-14 mins` | Shown in **Prep Time** box on 3D Showcase cards |
| **`calories`** *(or `energy`)* | `540 kcal` OR `240/420` | Shown in **Energy** box (use `/` for Half/Full or S/M/L values) |
| **`quality`** *(Optional)* | `Artisan Fresh` | Shown in **Quality** box on 3D Showcase cards |
| **`highlight`** *(Optional)* | `House Secret Red Glaze` | Shown in **Chef's Signature Touch** bar on 3D Showcase cards |
| **`is_available`** | `TRUE` or `FALSE` | Set `FALSE` to temporarily hide sold-out items |

### Removing or Changing Size Variants (`Half/Full`, `S/M/L`)
Variants are controlled automatically by `/` in the **`price`** cell (`src/utils/geoUtils.js`):
- **Single Price (No variants):** Write only one number (e.g. `80` or `180`). Variant buttons disappear automatically *(also remove `(Half / Full)` or `(S / M / L)` from `description`)*.
- **2 Variants (`Half` / `Full`):** Write `50/80`.
- **3 Variants (`Small` / `Medium` / `Large`):** Write `180/340/499`.

> **Important Sheet Tip:** Before typing `50/80`, set **Format → Number → Plain text** on those cells so Google Sheets does not turn `50/80` into a date.

---

## 4. How to Edit Item & Banner Images

Set `image_url` (in `Menu`, `Offers`, or `Banners` tabs) using any of these **3 ways**:

1. **Google Drive Photo (Easiest for real photos):**
   - Upload photo to Google Drive → **Share** → **Anyone with the link** (Viewer) → paste link into `image_url`. The site automatically converts it for display.
2. **Direct HTTPS Image URL (`https://...`):**
   - Paste any direct `.jpg` / `.png` / `.webp` URL (Unsplash URLs auto-optimize to 480px thumbnails).
3. **Built-in Repo Images (`/images/...`):**
   - Available inside `public/images/`: `/images/3d_burger_real.jpg`, `/images/3d_pizza_real.jpg`, `/images/3d_coffee_real.jpg`, `/images/3d_shake_real.jpg`, `/images/banner_cloud_ceiling_hd.jpg`, `/images/banner_street_art_hd.jpg`, `/images/banner_offer_feast_hd.jpg`.
   - To add a new built-in image: save it under `public/images/`, put `/images/your_file.jpg` in the Sheet, and push to GitHub.

### Hero Carousel Banners (`Banners` Tab)
- Columns: `id`, `title`, `subtitle`, `description`, `image_url`, `badge`, `tag`, `button_text`, `button_link`, `is_active`
- Set `is_active = FALSE` to hide a banner without deleting it.

---

## 5. Weekly, Category & Buy-3-Get-1 Offers (`Offers` + `Settings` Tabs)

### A. Auto vs Manual Control (`Settings` Tab → `offer_mode`)
- **`AUTO`** *(Default)*:
  - Customers **cannot** enter or force manual promo codes (promo input box and manual `Apply Code` buttons stay hidden).
  - Cart automatically applies the **highest-saving offer valid TODAY** for matching items in cart.
- **`MANUAL`**:
  - Shows the `Enter Promo Code` input in Cart and `Apply Code` button on Today's Hero Offer slides *(still checks `days`, `categories`, and `min_order` rules)*.

### B. Banner Visibility Rule (Day-Aware + Upcoming Weekend)
- **Live Today offers** (`days` = `ALL`/blank or includes today's IST day like `WED` or `SAT`) show as **LIVE TODAY** and apply in Cart.
- **Upcoming Weekend offers** (`days` includes `SAT` or `SUN`, e.g. `WEEKEND` / `SAT,SUN`) **also show cleanly on the Hero Banner & Promo strip** marked **`Upcoming • Sat & Sun`** so customers see weekend specials in advance, while Cart does not apply them until that weekend day arrives!

### C. `Offers` Tab Columns
| Column | Example | Meaning |
| :--- | :--- | :--- |
| **`code`** | `WED25` or `B3G1BURGER` | Unique offer ID |
| **`title`** | `Wednesday Pizza Deal` | Headline shown on Hero & Cart hint |
| **`discount_type`** | `PERCENT`, `FLAT`, or **`BUY_X_GET_Y`** | Percentage off, flat ₹ off, or Buy X Get 1 Cheapest Free *(also supports `B3G1`, `B2G1`, `BOGO`)* |
| **`value`** | `25`, `50`, or `3` | `25%` (`PERCENT`), `₹50` (`FLAT`), or `3` = Buy 3 Pay + 1 Cheapest Free (`BUY_X_GET_Y`) |
| **`min_order`** | `199` or `0` | Minimum subtotal of matching category items (`0` for no minimum) |
| **`max_discount`** | `60` or `0` | Max ₹ cap (`0` = no cap for `BUY_X_GET_Y` free item) |
| **`description`** | `Buy 3 Burgers & get 1 FREE!` | Short description on banner & promo strip |
| **`banner_image`** | `/images/banner_offer_feast_hd.jpg` | Slide image |
| **`is_active`** | `TRUE` or `FALSE` | Turn `FALSE` to pause immediately |
| **`days`** | `ALL`, `WED`, `SAT`, `WED,SAT`, or `WEEKEND` | Scheduled day(s) in IST (`Asia/Kolkata`) |
| **`categories`** | `ALL`, `pizza`, or `pizza,burgers` | Target categories (`ALL` = full menu) |

### Ready-to-Use Offer Row Examples (`Offers` Tab)
- **Wednesday 25% OFF on Pizza:**
  `WED25 | Wednesday Pizza Deal | PERCENT | 25 | 199 | 100 | 25% OFF on all Pizzas every Wednesday | /images/banner_offer_feast_hd.jpg | TRUE | WED | pizza`
- **Saturday Buy 3 Get 1 Free on Burgers:**
  `B3G1SAT | Saturday Burger B3G1 | BUY_X_GET_Y | 3 | 0 | 0 | Buy 3 Burgers & get cheapest 1 FREE every Saturday | /images/banner_offer_feast_hd.jpg | TRUE | SAT | burgers`
- **Weekend Flat ₹75 OFF (Sat & Sun):**
  `WKND75 | Weekend Super Saver | FLAT | 75 | 399 | 75 | Flat ₹75 OFF on orders ₹399+ on Sat & Sun | /images/banner_offer_feast_hd.jpg | TRUE | WEEKEND | ALL`

---

## 6. Store Controls, Timings, Payments & Passwords (`Settings` Tab)

| Setting Key | Recommended Value | Effect |
| :--- | :--- | :--- |
| **`is_store_open`** | `TRUE` / `FALSE` | Instantly opens/closes ordering *(also toggleable in `/admin`)* |
| **`open_time` / `close_time`** | `09:30` / `21:30` *(or `9:30 PM`)* | Use 24-hour (`21:30`) or `AM`/`PM` so night closing never displays as `AM` |
| **`offer_mode`** | `AUTO` or `MANUAL` | Controls automatic-only offers vs manual promo code entry |
| **`delivery_fee`** | `30` | Delivery charge in ₹ (auto-free at ₹300+) |
| **`max_delivery_radius_km`** | `3` or `5` | Max delivery radius in km from `cafe_lat`, `cafe_lng` |
| **`upi_id`** | **Blank** *(Pay Later)* OR **Business UPI ID** | **Blank:** Direct **Place Order (Pay at Counter/Delivery)** + **RED Unpaid warning** in Admin.<br>**Filled:** Shows UPI QR + Tap to Pay + 10s verification lock. |
| **`upi_name`** | `Cafe Seven` | Merchant name shown on UPI payment card |
| **`whatsapp_phone_1` / `_2`** | `919805505619` | Customer "Open WhatsApp Receipt" & "Call Cafe" numbers |
| **`admin_password`** | *(your strong secret)* | Protects `/admin` dashboard (**change away from default `cafe7admin`**) |
| **`order_retention_days`** | `7` | Auto-prunes orders older than N days |

---

## 7. Admin Notifications (Chrome PWA + Multi-Phone Telegram)

### A. Telegram Alerts (Free `$0`, Custom Loud Ringtone, Multi-Phone Safe)
1. Put **`telegram_bot_token`** (from `@BotFather` `/newbot`) in `Settings`.
2. Open your bot on each phone and tap **Start** (send `"Hi"`).
3. Run **`☕ Cafe 7 Management → 📲 Auto-Fill Telegram Chat IDs (2 Phones)`** — automatically merges new chats with any existing saved IDs (`telegram_chat_id_1`, `telegram_chat_id_2`, `telegram_chat_ids`) without erasing earlier numbers.
4. **Custom Loud Ringtone:** Telegram → open Bot chat → tap Bot name → **Notifications → Customize → Sound** → choose loud alarm/MP3 + **High Priority**.
5. **Lock Group Privacy:** In `@BotFather`, send `/setjoingroups` → choose bot → **Disable**.
6. **Stop Alerts on One Phone:** Open bot chat → **`⋮` → Stop & Block Bot** (or remove that ID row from `Settings`).

### B. Chrome PWA Closed-App Push (`fcm_*` Keys in `Settings`)
- Required keys: `fcm_api_key`, `fcm_project_id`, `fcm_messaging_sender_id` *(Plain text)*, `fcm_app_id`, `fcm_vapid_key`, `fcm_client_email`, `fcm_private_key`.
- Opening `/admin` and tapping **Enable Alerts** saves `admin_fcm_tokens` automatically into `Settings`.
- On Android phone: **Phone Settings → Apps → Chrome → Battery → Unrestricted** & Notifications **ON**.
- Test anytime from Google Sheet menu: **`☕ Cafe 7 Management → 🔔 Send Test Telegram & Push Alert`**.

---

## 8. Apps Script Deploy & Vercel Migration Reminders

1. Whenever `doGet` or `doPost` in `src/backend/GoogleAppsScript.js` changes, click **Deploy → Manage deployments → Edit (✏️) → Version: `New version` → Deploy** *(saving alone is not enough for web requests; running `detectTelegramChatIds` from the Sheet only requires `Save`)*.
2. When moving to **Vercel** (`vercel.json` is already included): update `index.html` canonical/OG/JSON-LD, `public/sitemap.xml`, `public/robots.txt`, and `admin_panel_url` in `Settings` to the new Vercel URL, then verify on Google Search Console & Google Maps.
