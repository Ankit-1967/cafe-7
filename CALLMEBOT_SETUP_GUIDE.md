# 📱 CallMeBot WhatsApp Setup Guide — Cafe Seven

This guide explains how to **connect**, **test**, **pause**, and **disconnect** **CallMeBot**, the free service that enables your **Google Sheet backend** to send real-time WhatsApp order alerts to the Cafe Owner and Kitchen Counter.

---

## 🎯 Notification Preview

Whenever a customer confirms an order on the Cafe 7 website, your WhatsApp receives an automated alert:

```text
🛎️ CAFE 7 - NEW ORDER RECEIVED!
━━━━━━━━━━━━━━━━━━━
🆔 Order ID: C7-4821
📍 Type: DINE_IN (Table #3)
👤 Customer: Rahul Sharma (9876543210)
🛒 Items:
 • 2x Cafe 7 Monster Tower Burger (₹338)
 • 1x Smoky BBQ Farmhouse Pizza (₹249)
 • 1x Signature Red Cloud Mocha (₹129)
━━━━━━━━━━━━━━━━━━━
💵 Total Bill: ₹716
💳 Payment: PAID_VERIFY_UTR
🔑 Bank UTR: 432198765432
━━━━━━━━━━━━━━━━━━━
👨‍🍳 Kitchen: Prepare order now!
```

---

## 🔌 Part 1: How to Connect (Step-by-Step)

Connecting CallMeBot to your Cafe 7 system takes less than 1 minute:

### Step 1.1: Activate on WhatsApp
1. Open **WhatsApp** on the phone that will receive order alerts.
2. Add CallMeBot's official number to contacts or start a chat:
   - **Bot Number:** `+34 644 44 20 84`  
     *(Alternative numbers if busy: `+34 644 64 25 57` or `+34 644 20 54 84`)*
3. Send this exact message:
   ```text
   I allow callmebot to send me messages
   ```
4. Within a few seconds, the bot replies:
   ```text
   CallMeBot API Activated!
   Your API Key is: 123456
   ```
5. Save your **6-digit API Key**.

### Step 1.2: Connect to Google Sheets
1. Open your **Cafe 7 Google Sheet** in your browser.
2. Click the **`Settings`** tab at the bottom.
3. Fill in your phone and API key in these rows:

| Column A (`key`) | Column B (`value`) | Description |
| :--- | :--- | :--- |
| `whatsapp_phone_1` | `919876543210` | Phone 1 with country code (e.g. `91` for India, **no `+`**). |
| `callmebot_api_key_1` | `123456` | The 6-digit API key you received on WhatsApp. |
| `whatsapp_phone_2` | `919876543211` | *(Optional)* Second phone (e.g. Kitchen manager). |
| `callmebot_api_key_2` | `654321` | *(Optional)* Second API key for Phone 2. |

> [!IMPORTANT]
> **Phone formatting rule:** Always use the country code without the plus sign (`+`) or dashes.  
> - Correct: `919876543210`  
> - Incorrect: `+91 9876543210` or `09876543210`

### Step 1.3: Verify the Connection
Paste this URL into your browser to verify it immediately:
```text
https://api.callmebot.com/whatsapp.php?phone=91XXXXXXXXXX&text=Cafe+7+Connected!&apikey=YOUR_API_KEY
```
If you receive the message on WhatsApp, your connection is live and ready!

---

## 🛑 Part 2: How to Disconnect or Pause

You can pause notifications temporarily or disconnect permanently at any time:

### Method A: Temporarily Pause from Google Sheet (Recommended)
If you want to stop WhatsApp alerts during holidays, closing hours, or maintenance without losing your API key:

1. Open your Google Sheet > **`Settings`** tab.
2. In the row for `callmebot_api_key_1`, simply clear the cell or delete the key.
3. **Result:** The Google Apps Script automatically checks for a valid API key before sending. If the cell is empty, it silently skips sending WhatsApp alerts while still safely recording all customer orders in the **`Orders`** sheet.
4. **To Resume:** Just paste your 6-digit API key back into the cell!

### Method B: Disconnect a Single Phone Number
If you have two numbers configured (Owner + Kitchen) and want to disconnect only one:
- Leave `whatsapp_phone_1` active, but erase `whatsapp_phone_2` and `callmebot_api_key_2`.
- Only Phone 1 will receive notifications.

### Method C: Permanently Revoke on WhatsApp
If you want to completely stop the CallMeBot service from contacting your phone:
1. Open your chat with CallMeBot (`+34 644 44 20 84`) on WhatsApp.
2. Send:
   ```text
   STOP
   ```
3. Alternatively, block the contact in WhatsApp.
4. CallMeBot will de-register your number and stop sending any messages.

---

## 🔄 Part 3: How to Reconnect Later

If you ever disconnected and want to re-enable alerts:

1. Open the CallMeBot chat on WhatsApp.
2. Send:
   ```text
   I allow callmebot to send me messages
   ```
3. The bot will re-activate and send you an API key.
4. Paste the phone and API key back into your Google Sheet **`Settings`** tab.
5. You are connected again!

---

## 🧪 Testing an End-to-End Order

1. Open your website: [http://localhost:5173/](http://localhost:5173/)
2. Add any item to cart and click **Proceed to Pay**.
3. In the UPI Payment Modal, enter a 12-digit mock UTR (e.g. `123456789012`).
4. Click **Verify & Place Order**.
5. Your WhatsApp will immediately receive the order alert with full order details, customer info, and table number!
