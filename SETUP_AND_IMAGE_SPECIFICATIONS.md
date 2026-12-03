# ☕ Cafe Seven — Complete Master Setup & Image Specification Guide

This comprehensive reference document covers:
1. **End-to-End System Setup** (Google Sheets, Google Apps Script, Live Cloud Sync, WhatsApp Alerts, Table QR Codes, and Free Production Deployment).
2. **Complete Image Dimension & Asset Guide** (Hero banners, 3D showcases, menu cards, logos, recommended resolutions, aspect ratios, and file formats).

---

## 📐 Part 1: All Image Dimensions & Asset Specifications

To ensure your images look crisp, load instantly, and don't stretch or pixelate across mobile, tablet, and desktop screens, use the exact dimensions below:

| Asset Type | Location / Component | Aspect Ratio | Recommended Resolution | Min Resolution | Format | Max File Size |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **Hero Carousel Banners** | Top Hero Banner (`HeroBanner.jsx`) | **16:9** | **1920 × 1080 px** | 1280 × 720 px | JPG / WebP | < 900 KB |
| **Promotional Deal Banners** | Offer Slides in Hero Carousel | **16:9** | **1920 × 1080 px** | 1280 × 720 px | JPG / WebP | < 900 KB |
| **Real 3D Showcase Dishes** | Interactive 3D Card (`Real3DShowcase.jsx`) | **1:1** (Square) | **1024 × 1024 px** | 800 × 800 px | JPG / PNG | < 800 KB |
| **Menu Catalog Items** | Food & Drink Cards (`MenuItemCard.jsx`) | **4:3** | **800 × 600 px** | 600 × 450 px | JPG / WebP | < 400 KB |
| **Brand Logo** | Header & Footer Brand Badge | **1:1** (Square) | **512 × 512 px** | 128 × 128 px | PNG / SVG | < 100 KB |
| **Favicon** | Browser Tab Icon (`index.html`) | **1:1** (Square) | **64 × 64 px** | 32 × 32 px | SVG / ICO / PNG | < 50 KB |
| **Table QR Code Graphics** | Physical Table Acrylic Stands | **1:1** (Square) | **1000 × 1000 px** | 500 × 500 px | PNG / SVG | N/A (Print) |

---

### Detailed Asset Guidelines

#### 1. Hero Carousel Banners (1920 × 1080 px — 16:9)
- **Current Files:**
  - `/images/banner_cloud_ceiling_hd.jpg` (Red Cloud Ceiling Lounge)
  - `/images/banner_street_art_hd.jpg` (Street Art Murals)
  - `/images/banner_offer_feast_hd.jpg` (Promotional Feast Banner)
- **Composition Tip:** Keep the main visual focus centered or slightly toward the right half. The left 50% has a dark gradient overlay where the cafe title, buttons, and badges reside.
- **Color Grading:** Warm, atmospheric, moody lighting with deep shadows to match the dark espresso theme.

#### 2. Real 3D Showcase Dishes (1024 × 1024 px — 1:1 Square)
- **Current Files:**
  - `/images/3d_burger_real.jpg` (Monster Tower Smash Burger)
  - `/images/3d_pizza_real.jpg` (Stone-Baked Farmhouse Pizza)
  - `/images/3d_coffee_real.jpg` (Signature Red Cloud Mocha)
  - `/images/3d_shake_real.jpg` (Nutella Brownie Overload Shake)
- **Composition Tip:** Photorealistic commercial food render with appetizing highlights, molten cheese, steam, or rosetta art against a dark luxury background.
- **Interactive Depth:** When users move their mouse or finger, the card rotates in 3D perspective with dynamic specular reflections.

#### 3. Menu Item Cards (800 × 600 px — 4:3)
- **Image URL Support:** Can be a local path (e.g. `/images/my_dish.jpg` placed in the `public/images/` folder) or any public image URL (Unsplash, Imgur, Cloudinary, etc.) entered directly in your Google Sheet's `Menu` tab.

---

## 🛠️ Part 2: Complete End-to-End System Setup

```mermaid
flowchart LR
    A["Customer on Website (Mobile/Desktop)"] -->|Scan Table QR / Browse| B["React 18 Frontend (Cafe Seven)"]
    B -->|Live Cloud Sync (doGet)| C["Google Sheet Database (Menu, Offers, Banners)"]
    B -->|Place Order (doPost)| D["Google Apps Script Backend"]
    D -->|Append New Row| E["Google Sheet: Orders Tab"]
    D -->|Instant WhatsApp Alert| F["CallMeBot Gateway"]
    F -->|WhatsApp Alert| G["Cafe Owner & Kitchen Counter Phone"]
```

---

### Step 1: Google Sheets & Apps Script Setup

1. Create a new Google Sheet (e.g., named **Cafe 7 Database**).
2. In the Google Sheet top menu, go to **Extensions > Apps Script**.
3. Clear any existing code, copy everything from [`src/backend/GoogleAppsScript.js`](file:///c:/Users/Abhi/CafeSeven/src/backend/GoogleAppsScript.js), and paste it.
4. Press **Ctrl + S** (Save).
5. From the function dropdown at the top, select **`setupCafeSevenSheets`** and click **Run**.
6. Google will ask for permission:
   - Click **Review permissions** > Select your Google Account.
   - Click **Advanced** > **Go to Untitled project (unsafe)** > **Allow**.
   - Click **Run** again.
7. Switch back to your Google Sheet: **5 tabs** will be created automatically:
   - 📋 **`Menu`**: Manage dishes, prices, descriptions, images, veg status.
   - 🏷️ **`Offers`**: Manage coupons (`CAFE7NEW`, `FLAT50`), discounts, and promo slides.
   - 🖼️ **`Banners`**: Manage hero slider slides, titles, subtitles, button links.
   - ⚙️ **`Settings`**: Manage cafe name, timings (`09:30`, `21:30`), UPI ID, delivery fee.
   - 🛎️ **`Orders`**: Logs live orders placed by customers automatically!

---

### Step 2: Deploying the Web App

1. In the Apps Script editor, click **Deploy** (top right) > **New deployment**.
2. Select type: **Web app** (gear icon).
3. Set the fields:
   - **Description:** `Cafe 7 Production API`
   - **Execute as:** `Me (your email)`
   - **Who has access:** `Anyone` *(Crucial so customers' browsers can send orders)*
4. Click **Deploy**.
5. Copy the **Web App URL** (looks like `https://script.google.com/macros/s/.../exec`).

---

### Step 3: Connecting Google Sheets to the Website

1. Open your running website: [http://localhost:5173/](http://localhost:5173/)
2. In the top navbar, click the **"📊 Sheet Sync"** button.
3. Paste your Web App URL into the field.
4. Click **"Sync Now with Google Sheet"**.
5. ✅ Your dishes, prices, offers, and banners will immediately load directly from Google Sheets!

---

### Step 4: Setting Up WhatsApp Alerts (CallMeBot)

1. Open WhatsApp on your phone.
2. Send `I allow callmebot to send me messages` to `+34 644 44 20 84`.
3. The bot will reply with your **6-digit API Key** (e.g., `123456`).
4. In your Google Sheet, click the **`Settings`** tab:
   - Set `whatsapp_phone_1` to your phone number with country code without `+` (e.g. `919876543210`).
   - Set `callmebot_api_key_1` to your 6-digit API key.
   - *(Optional)* Set `whatsapp_phone_2` and `callmebot_api_key_2` for a second number (e.g. Kitchen).

---

### Step 5: Generating Table QR Codes (Dine-In)

Customers can scan a QR code at their table to order directly without waiting for a waiter:

1. The URL structure for table ordering is:
   ```text
   https://your-cafe-domain.com/?table=1
   https://your-cafe-domain.com/?table=2
   https://your-cafe-domain.com/?table=3
   ```
2. When scanned, the website automatically locks into **Dine-In Mode** and displays a glowing badge:  
   `TABLE #1 (DINE-IN) ACTIVE`.
3. When the order is placed, the WhatsApp alert and the Google Sheet `Orders` tab will explicitly state: `DINE_IN (Table #1)`.
4. **How to print:** Use any free QR code generator (or the in-app QR modal) to generate QR stickers for tables 1 through 10.

---

### Step 6: How the Order & Payment Verification Works

1. Customer adds items to the cart and clicks **Proceed to Pay**.
2. **Dynamic UPI Lock:** The payment modal generates a dynamic QR code pre-filled with the Cafe's UPI ID (`cafeseven7@upi`), Cafe Name, and exact bill amount.
3. Customer scans via GPay, PhonePe, Paytm, or BHIM and completes payment.
4. Customer enters their **12-digit Bank UTR / Transaction ID**.
5. When submitted:
   - Order is appended to Google Sheet **`Orders`** tab.
   - Instant WhatsApp notification is dispatched to the Owner.
   - If the UTR is missing or invalid, the alert flags: `⚠️ TAMPER / VERIFY ALERT! Do not cook until verified in UPI app!`
   - If valid, the alert shows: `👨‍🍳 Kitchen: Prepare order now!`

---

## 🚀 Part 3: Deploying Online for Free (Vercel / Netlify)

When you're ready to make your website live on the internet with a custom domain or free URL:

### Deploying to Vercel (Recommended — Takes 2 Minutes):
1. Push your project to GitHub (or drag-and-drop the project folder on [vercel.com](https://vercel.com)).
2. In Vercel, click **Add New Project** > Select `CafeSeven`.
3. Framework Preset will auto-detect **Vite**.
4. Build command: `npm run build`
5. Output directory: `dist`
6. Click **Deploy**.
7. You get a free, ultra-fast HTTPS URL (e.g., `https://cafe-seven.vercel.app`) with free SSL!
