/**
 * =========================================================================
 * ☕ CAFE 7 (AMB, HP) — GOOGLE APPS SCRIPT BACKEND (v2.0 CLOUD SYNC)
 * =========================================================================
 * 
 * Instructions:
 * 1. Open your Google Sheet (e.g. named "Cafe 7 Database").
 * 2. Click "Extensions" -> "Apps Script".
 * 3. Delete existing code, paste this entire file, and click Save (Ctrl+S).
 * 4. From the function dropdown at top, select "setupCafeSevenSheets" and click "Run".
 *    (This will auto-create all tabs: Menu, Offers, Banners, Settings, Orders).
 * 5. Click "Deploy" -> "Manage deployments" -> Edit (pencil icon) -> Version: "New version" -> Click "Deploy".
 *    (Or "Deploy" -> "New deployment" -> Web App -> Execute as: "Me" -> Access: "Anyone").
 * 6. Copy the Web App URL and paste into your website's Sheet Sync modal!
 */

// Global Sheet Names & Retention Config
const SHEET_MENU = "Menu";
const SHEET_OFFERS = "Offers";
const SHEET_BANNERS = "Banners";
const SHEET_SETTINGS = "Settings";
const SHEET_ORDERS = "Orders";
const DEFAULT_ORDER_RETENTION_DAYS = 7;

/**
 * Custom Menu inside Google Sheets for easy 1-click management
 */
function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu("☕ Cafe 7 Management")
      .addItem("📲 Auto-Fill Telegram Chat IDs (2 Phones)", "detectTelegramChatIds")
      .addItem("🔔 Send Test Telegram & Push Alert", "sendTestAdminAlerts")
      .addSeparator()
      .addItem("📋 Populate / Update Menu Tab Only (Safe)", "setupMenuOnly")
      .addItem("🧹 Clean Orders Older Than 7 Days", "cleanupOldOrders")
      .addItem("🚀 Initialize / Reset All Tabs", "setupCafeSevenSheets")
      .addToUi();
  } catch (e) {
    // Non-UI context
  }
}

function parseOrderTimestampMs_(rawTs) {
  if (!rawTs) return null;
  if (rawTs instanceof Date && !isNaN(rawTs.getTime())) {
    return rawTs.getTime();
  }
  const s = String(rawTs).trim();
  if (!s) return null;
  // Support "yyyy-MM-dd HH:mm:ss" written in IST as well as ISO strings
  const normalized = /^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(s)
    ? s.replace(/\s+/, "T") + "+05:30"
    : s;
  const ms = new Date(normalized).getTime();
  return isNaN(ms) ? null : ms;
}

/**
 * Deletes order rows older than retentionDays (default 7) to keep Google Sheet lightweight & fast.
 * Fast-paths by checking row 2 (oldest order) first.
 */
function pruneOldOrders_(ordersSheet, retentionDays) {
  if (!ordersSheet) return 0;
  const lastRow = ordersSheet.getLastRow();
  if (lastRow <= 1) return 0;

  const days = Math.max(1, Number(retentionDays) || DEFAULT_ORDER_RETENTION_DAYS);
  const cutoffMs = Date.now() - days * 24 * 60 * 60 * 1000;

  // Fast check on oldest row first so regular polls pay ~0 overhead
  const oldestTsMs = parseOrderTimestampMs_(ordersSheet.getRange(2, 2).getValue());
  if (oldestTsMs !== null && oldestTsMs >= cutoffMs) {
    return 0;
  }

  const tsValues = ordersSheet.getRange(2, 2, lastRow - 1, 1).getValues();
  let leadingOldCount = 0;
  for (let i = 0; i < tsValues.length; i++) {
    const ms = parseOrderTimestampMs_(tsValues[i][0]);
    if (ms !== null && ms < cutoffMs) {
      leadingOldCount++;
    } else {
      break;
    }
  }

  let deleted = 0;
  if (leadingOldCount > 0) {
    ordersSheet.deleteRows(2, leadingOldCount);
    deleted += leadingOldCount;
  }

  // Handle any remaining out-of-order older rows safely bottom-to-top
  const remainingLastRow = ordersSheet.getLastRow();
  if (remainingLastRow > 1) {
    const remValues = ordersSheet.getRange(2, 2, remainingLastRow - 1, 1).getValues();
    for (let i = remValues.length - 1; i >= 0; i--) {
      const ms = parseOrderTimestampMs_(remValues[i][0]);
      if (ms !== null && ms < cutoffMs) {
        ordersSheet.deleteRow(i + 2);
        deleted++;
      }
    }
  }

  return deleted;
}

function cleanupOldOrders() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ordersSheet = ss.getSheetByName(SHEET_ORDERS);
  const settingsMap = getSettingsMap(ss.getSheetByName(SHEET_SETTINGS));
  const retentionDays = Number(settingsMap["order_retention_days"]) || DEFAULT_ORDER_RETENTION_DAYS;
  const removed = pruneOldOrders_(ordersSheet, retentionDays);
  try {
    SpreadsheetApp.getUi().alert("Cleanup complete: removed " + removed + " order(s) older than " + retentionDays + " days.");
  } catch (e) {
    // Non-UI context
  }
  return removed;
}

/**
 * Handle HTTP GET Requests: Fetches Menu, Offers, Banners & Settings in JSON
 */
function doGet(e) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();

    // Check if sheets exist; if not, auto-create them!
    let menuSheet = ss.getSheetByName(SHEET_MENU);
    let offersSheet = ss.getSheetByName(SHEET_OFFERS);
    let bannersSheet = ss.getSheetByName(SHEET_BANNERS);
    let settingsSheet = ss.getSheetByName(SHEET_SETTINGS);

    if (!menuSheet || !offersSheet || !bannersSheet || !settingsSheet) {
      setupCafeSevenSheets();
      menuSheet = ss.getSheetByName(SHEET_MENU);
      offersSheet = ss.getSheetByName(SHEET_OFFERS);
      bannersSheet = ss.getSheetByName(SHEET_BANNERS);
      settingsSheet = ss.getSheetByName(SHEET_SETTINGS);
    }

    // 1. Fetch Menu
    const menuData = getRowsAsObjects(menuSheet);

    // 2. Fetch Offers
    const offersData = getRowsAsObjects(offersSheet);

    // 3. Fetch Banners
    const bannersData = getRowsAsObjects(bannersSheet);

    // 4. Fetch Settings (always strip sensitive server/auth keys before sending)
    const settingsMap = getSettingsMap(settingsSheet);
    const expectedPass = String(settingsMap["admin_password"] || "cafe7admin");
    const fcmConfig =
      settingsMap["fcm_api_key"] &&
        settingsMap["fcm_project_id"] &&
        settingsMap["fcm_messaging_sender_id"] &&
        settingsMap["fcm_app_id"] &&
        settingsMap["fcm_vapid_key"]
        ? {
          apiKey: String(settingsMap["fcm_api_key"]).trim(),
          projectId: String(settingsMap["fcm_project_id"]).trim(),
          messagingSenderId: String(settingsMap["fcm_messaging_sender_id"]).trim(),
          appId: String(settingsMap["fcm_app_id"]).trim(),
          vapidKey: String(settingsMap["fcm_vapid_key"]).trim(),
        }
        : null;

    delete settingsMap["admin_password"];
    delete settingsMap["fcm_client_email"];
    delete settingsMap["fcm_private_key"];
    delete settingsMap["admin_fcm_tokens"];
    delete settingsMap["telegram_bot_token"];
    delete settingsMap["telegram_chat_id_1"];
    delete settingsMap["telegram_chat_id_2"];
    delete settingsMap["telegram_chat_ids"];

    const serializeSafeOrder_ = function (match) {
      const orderType = String(match.order_type || "TAKEAWAY").toUpperCase();
      const safePlace = orderType === "DELIVERY" ? "Amb Local Delivery" : String(match.table_or_address || "Counter");
      return {
        id: String(match.order_id),
        timestamp: match.timestamp || "",
        orderType: orderType,
        tableOrAddress: safePlace,
        itemsSummary: String(match.items_summary || ""),
        subtotal: Number(match.subtotal) || 0,
        discountAmount: Number(match.discount_amount) || 0,
        deliveryCharge: Number(match.delivery_fee) || 0,
        totalAmount: Number(match.total_amount) || 0,
        paymentStatus: String(match.payment_status || "PAID_VERIFY_COUNTER").trim().toUpperCase(),
        orderStatus: String(match.order_status || "NEW").trim().toUpperCase(),
      };
    };

    const batchParam = String((e && e.parameter && e.parameter.orderIds) || "").trim().toUpperCase();
    const singleParam = String((e && e.parameter && e.parameter.orderId) || "").trim().toUpperCase();
    const requestedTrackIds = batchParam
      ? batchParam.split(",").map(function (s) { return s.trim(); }).filter(Boolean)
      : (singleParam ? [singleParam] : []);

    // 5. Public Live Order Tracking (?mode=track&orderId=... or ?mode=track&orderIds=A,B,C) - non-PII fields only
    const isTrackReq = e && e.parameter && e.parameter.mode === "track";
    if (isTrackReq) {
      if (requestedTrackIds.length === 0) {
        return ContentService.createTextOutput(JSON.stringify({
          status: "error",
          message: "Order ID is required"
        })).setMimeType(ContentService.MimeType.JSON);
      }

      const ordersSheet = ss.getSheetByName(SHEET_ORDERS);
      const ordersList = getRowsAsObjects(ordersSheet);
      const matches = ordersList
        .filter(function (r) {
          const rid = String(r.order_id || r.id || "").trim().toUpperCase();
          return requestedTrackIds.indexOf(rid) !== -1;
        })
        .map(serializeSafeOrder_);

      if (matches.length === 0) {
        return ContentService.createTextOutput(JSON.stringify({
          status: "not_found",
          message: "Order not found",
          orders: []
        })).setMimeType(ContentService.MimeType.JSON);
      }

      return ContentService.createTextOutput(JSON.stringify({
        status: "success",
        order: matches[0],
        orders: matches
      })).setMimeType(ContentService.MimeType.JSON);
    }

    // 6. If Admin Mode requested, verify password and return live Orders
    const isAdminReq = e && e.parameter && e.parameter.mode === "admin";
    if (isAdminReq) {
      const providedPass = String((e.parameter && e.parameter.pass) || "");
      if (providedPass !== expectedPass) {
        return ContentService.createTextOutput(JSON.stringify({
          status: "unauthorized",
          message: "Invalid admin password"
        })).setMimeType(ContentService.MimeType.JSON);
      }

      const retentionDays = Number(settingsMap["order_retention_days"]) || DEFAULT_ORDER_RETENTION_DAYS;
      let ordersSheet = ss.getSheetByName(SHEET_ORDERS);
      pruneOldOrders_(ordersSheet, retentionDays);
      const ordersData = getRowsAsObjects(ordersSheet).reverse(); // Newest orders first (max 7 days)
      return ContentService.createTextOutput(JSON.stringify({
        status: "success",
        authorized: true,
        settings: settingsMap,
        fcmConfig: fcmConfig,
        fcmServerReady: Boolean(fcmConfig && settingsSheet && getSettingsMap(settingsSheet)["fcm_client_email"] && getSettingsMap(settingsSheet)["fcm_private_key"]),
        orders: ordersData
      })).setMimeType(ContentService.MimeType.JSON);
    }

    // Optional trackedOrders included in initial page-load response when ?orderIds=... is provided
    let trackedOrders = [];
    if (requestedTrackIds.length > 0) {
      const ordersSheet = ss.getSheetByName(SHEET_ORDERS);
      const ordersList = getRowsAsObjects(ordersSheet);
      trackedOrders = ordersList
        .filter(function (r) {
          const rid = String(r.order_id || r.id || "").trim().toUpperCase();
          return requestedTrackIds.indexOf(rid) !== -1;
        })
        .map(serializeSafeOrder_);
    }

    const response = {
      status: "success",
      settings: settingsMap,
      menu: menuData,
      offers: offersData,
      banners: bannersData,
    };
    if (trackedOrders.length > 0) {
      response.trackedOrders = trackedOrders;
    }

    return ContentService.createTextOutput(JSON.stringify(response))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({
      status: "error",
      message: err.toString(),
      hint: "Make sure you ran setupCafeSevenSheets() in Apps Script to create all tabs!"
    })).setMimeType(ContentService.MimeType.JSON);
  }
}

/**
 * Handle HTTP POST Requests: Receives New Orders, Logs to Sheet & Triggers Admin Push
 */
function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    const ss = SpreadsheetApp.getActiveSpreadsheet();

    // Handle Admin Panel Actions (Status Update, Payment Verification, Store Toggle, Push Registration)
    if (
      data.action === "UPDATE_ORDER_STATUS" ||
      data.action === "UPDATE_PAYMENT_STATUS" ||
      data.action === "TOGGLE_STORE" ||
      data.action === "SAVE_ADMIN_PUSH_TOKEN"
    ) {
      const settingsSheet = ss.getSheetByName(SHEET_SETTINGS);
      const settingsMap = getSettingsMap(settingsSheet);
      const expectedPass = String(settingsMap["admin_password"] || "cafe7admin");

      if (String(data.adminPass || "") !== expectedPass) {
        return ContentService.createTextOutput(JSON.stringify({
          status: "unauthorized",
          message: "Invalid admin password"
        })).setMimeType(ContentService.MimeType.JSON);
      }

      if (data.action === "SAVE_ADMIN_PUSH_TOKEN" && settingsSheet) {
        const token = String(data.fcmToken || "").trim();
        if (!token) {
          return ContentService.createTextOutput(JSON.stringify({
            status: "error",
            message: "Missing FCM token"
          })).setMimeType(ContentService.MimeType.JSON);
        }
        const existingRaw = String(settingsMap["admin_fcm_tokens"] || "");
        const existingList = existingRaw.split(",").map(function (t) { return t.trim(); }).filter(Boolean);
        const deduped = [token].concat(existingList.filter(function (t) { return t !== token; })).slice(0, 10);
        upsertSettingRow_(settingsSheet, "admin_fcm_tokens", deduped.join(","));
        return ContentService.createTextOutput(JSON.stringify({
          status: "success",
          tokenCount: deduped.length
        })).setMimeType(ContentService.MimeType.JSON);
      }

      if (data.action === "TOGGLE_STORE" && settingsSheet) {
        const sRows = settingsSheet.getDataRange().getValues();
        for (let i = 1; i < sRows.length; i++) {
          if (sRows[i][0] === "is_store_open") {
            settingsSheet.getRange(i + 1, 2).setValue(Boolean(data.isStoreOpen));
            break;
          }
        }
        return ContentService.createTextOutput(JSON.stringify({
          status: "success",
          isStoreOpen: Boolean(data.isStoreOpen)
        })).setMimeType(ContentService.MimeType.JSON);
      }

      const ordersSheet = ss.getSheetByName(SHEET_ORDERS);
      if (ordersSheet && data.orderId) {
        const rows = ordersSheet.getDataRange().getDisplayValues();
        for (let i = 1; i < rows.length; i++) {
          if (String(rows[i][0]) === String(data.orderId)) {
            if (data.action === "UPDATE_ORDER_STATUS" && data.orderStatus) {
              ordersSheet.getRange(i + 1, 14).setValue(data.orderStatus);
              if (data.paymentStatus) {
                ordersSheet.getRange(i + 1, 13).setValue(data.paymentStatus);
              }
            }
            if (data.action === "UPDATE_PAYMENT_STATUS" && data.paymentStatus) {
              ordersSheet.getRange(i + 1, 13).setValue(data.paymentStatus);
            }
            return ContentService.createTextOutput(JSON.stringify({
              status: "success",
              orderId: data.orderId
            })).setMimeType(ContentService.MimeType.JSON);
          }
        }
      }

      return ContentService.createTextOutput(JSON.stringify({
        status: "error",
        message: "Order not found"
      })).setMimeType(ContentService.MimeType.JSON);
    }

    let ordersSheet = ss.getSheetByName(SHEET_ORDERS);
    if (!ordersSheet) {
      setupCafeSevenSheets();
      ordersSheet = ss.getSheetByName(SHEET_ORDERS);
    }

    // Automatically prune orders older than 7 days to prevent sheet bloat
    const postSettingsMap = getSettingsMap(ss.getSheetByName(SHEET_SETTINGS));
    const retentionDays = Number(postSettingsMap["order_retention_days"]) || DEFAULT_ORDER_RETENTION_DAYS;
    pruneOldOrders_(ordersSheet, retentionDays);

    // Timestamp in Indian Standard Time (IST)
    const timestamp = Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd HH:mm:ss");

    // Determine payment status cleanly (supports unpaid Pay-Later mode when upi_id is removed, and UPI flow)
    const rawUtr = String(data.upiUtr || "").trim();
    const configuredUpiId = String(postSettingsMap["upi_id"] || "").trim();
    let paymentStatus = "PAID_VERIFY_COUNTER";
    if (rawUtr === "PAY_LATER" || rawUtr === "UNPAID" || !configuredUpiId) {
      paymentStatus = "PAYMENT_PENDING_UNPAID";
    } else if (/^\d{12}$/.test(rawUtr)) {
      paymentStatus = "PAID_VERIFY_UTR";
    } else if (rawUtr && rawUtr !== "UPI_DIRECT") {
      paymentStatus = "TAMPER_FLAGGED";
    }

    // Append to Orders Sheet
    ordersSheet.appendRow([
      data.id || "C7-" + Math.floor(1000 + Math.random() * 9000),
      timestamp,
      data.orderType || "DINE_IN",
      data.tableOrAddress || "Counter",
      data.customerName || "Customer",
      data.customerPhone || "N/A",
      data.itemsSummary || "",
      data.subtotal || 0,
      data.discountAmount || 0,
      data.deliveryCharge || 0,
      data.totalAmount || 0,
      rawUtr || (configuredUpiId ? "UPI_DIRECT" : "PAY_LATER"),
      paymentStatus,
      "NEW"
    ]);

    // Send closed-app Chrome Web Push (FCM HTTP v1) + Telegram alerts (2 phones/chats)
    const enrichedOrder = Object.assign({}, data, { paymentStatus: paymentStatus });
    sendAdminFcmPush_(
      enrichedOrder,
      postSettingsMap,
      ss.getSheetByName(SHEET_SETTINGS)
    );
    sendTelegramOrderAlert_(enrichedOrder, postSettingsMap);

    return ContentService.createTextOutput(JSON.stringify({
      status: "success",
      message: "Order placed successfully",
      orderId: data.id
    })).setMimeType(ContentService.MimeType.JSON);

  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({
      status: "error",
      message: err.toString()
    })).setMimeType(ContentService.MimeType.JSON);
  }
}

/**
 * Upsert a key/value setting row safely in the Settings sheet
 */
function upsertSettingRow_(settingsSheet, key, value) {
  if (!settingsSheet || !key) return;
  const rows = settingsSheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0] || "").trim() === String(key).trim()) {
      settingsSheet.getRange(i + 1, 2).setValue(value);
      return;
    }
  }
  settingsSheet.appendRow([key, value]);
}

function getFcmAccessToken_(clientEmail, privateKeyRaw) {
  if (!clientEmail || !privateKeyRaw) return null;
  const cache = CacheService.getScriptCache();
  const cached = cache.get("cafe7_fcm_oauth_token");
  if (cached) return cached;

  const privateKey = String(privateKeyRaw).replace(/\\n/g, "\n").trim();
  const nowSec = Math.floor(Date.now() / 1000);
  const headerB64 = Utilities.base64EncodeWebSafe(JSON.stringify({ alg: "RS256", typ: "JWT" })).replace(/=+$/, "");
  const claimB64 = Utilities.base64EncodeWebSafe(JSON.stringify({
    iss: clientEmail,
    scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token",
    iat: nowSec,
    exp: nowSec + 3600,
  })).replace(/=+$/, "");

  const unsignedJwt = headerB64 + "." + claimB64;
  const sigBytes = Utilities.computeRsaSha256Signature(unsignedJwt, privateKey);
  const sigB64 = Utilities.base64EncodeWebSafe(sigBytes).replace(/=+$/, "");
  const assertion = unsignedJwt + "." + sigB64;

  const tokenResp = UrlFetchApp.fetch("https://oauth2.googleapis.com/token", {
    method: "post",
    contentType: "application/x-www-form-urlencoded",
    payload: "grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=" + encodeURIComponent(assertion),
    muteHttpExceptions: true,
  });

  if (tokenResp.getResponseCode() !== 200) {
    Logger.log("FCM OAuth error: " + tokenResp.getContentText());
    return null;
  }

  const parsed = JSON.parse(tokenResp.getContentText());
  if (parsed && parsed.access_token) {
    cache.put("cafe7_fcm_oauth_token", parsed.access_token, 3000);
    return parsed.access_token;
  }
  return null;
}

/**
 * Send Web Push Notification via Firebase Cloud Messaging HTTP v1 so Chrome PWA alerts even when closed
 */
function sendAdminFcmPush_(order, settingsMap, settingsSheet) {
  try {
    const projectId = String(settingsMap["fcm_project_id"] || "").trim();
    const clientEmail = String(settingsMap["fcm_client_email"] || "").trim();
    const privateKeyRaw = String(settingsMap["fcm_private_key"] || "").trim();
    const tokensRaw = String(settingsMap["admin_fcm_tokens"] || "").trim();

    if (!projectId || !clientEmail || !privateKeyRaw || !tokensRaw) return;
    const tokens = tokensRaw.split(",").map(function (t) { return t.trim(); }).filter(Boolean);
    if (tokens.length === 0) return;

    const accessToken = getFcmAccessToken_(clientEmail, privateKeyRaw);
    if (!accessToken) return;

    const endpoint = "https://fcm.googleapis.com/v1/projects/" + projectId + "/messages:send";
    const orderId = String(order.id || "NEW");
    const total = Number(order.totalAmount) || 0;
    const unpaidTag = order.paymentStatus === "PAYMENT_PENDING_UNPAID" ? " (UNPAID)" : "";
    const title = "🔔 New Order #" + orderId + " • ₹" + total + unpaidTag;
    const body = String((order.orderType || "Order").replace("_", " ") + " • " + (order.customerName || "Customer") + " — " + (order.itemsSummary || "")).slice(0, 180);

    const validTokens = [];
    tokens.forEach(function (tok) {
      const payload = {
        message: {
          token: tok,
          data: {
            title: title,
            body: body,
            orderId: orderId,
            icon: "./icons/admin-192.png",
            url: "./?admin=1"
          },
          webpush: {
            headers: {
              Urgency: "high"
            },
            fcm_options: {
              link: "./?admin=1"
            }
          }
        }
      };

      const resp = UrlFetchApp.fetch(endpoint, {
        method: "post",
        contentType: "application/json",
        headers: {
          Authorization: "Bearer " + accessToken
        },
        payload: JSON.stringify(payload),
        muteHttpExceptions: true,
      });

      const code = resp.getResponseCode();
      const text = resp.getContentText();
      if (code === 200) {
        validTokens.push(tok);
      } else if (text.indexOf("UNREGISTERED") === -1 && text.indexOf("NOT_FOUND") === -1) {
        validTokens.push(tok);
        Logger.log("FCM push warning (" + code + "): " + text);
      }
    });

    if (settingsSheet && validTokens.length !== tokens.length) {
      upsertSettingRow_(settingsSheet, "admin_fcm_tokens", validTokens.join(","));
    }
  } catch (err) {
    Logger.log("sendAdminFcmPush_ error: " + err);
  }
}

function escapeTgHtml_(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function getTelegramChatIds_(settingsMap) {
  const rawList = [
    settingsMap["telegram_chat_id_1"],
    settingsMap["telegram_chat_id_2"],
    settingsMap["telegram_chat_ids"],
  ];
  const seen = {};
  const result = [];
  rawList.forEach(function (entry) {
    String(entry || "")
      .split(",")
      .map(function (s) { return s.trim(); })
      .filter(Boolean)
      .forEach(function (id) {
        if (!seen[id]) {
          seen[id] = true;
          result.push(id);
        }
      });
  });
  return result;
}

function sendTelegramMessage_(botToken, chatId, htmlText, adminUrl) {
  if (!botToken || !chatId) return false;
  const body = {
    chat_id: chatId,
    text: htmlText,
    parse_mode: "HTML",
    disable_web_page_preview: true,
  };
  if (adminUrl && adminUrl.indexOf("https://") === 0) {
    body.reply_markup = {
      inline_keyboard: [[{ text: "📲 Open Cafe 7 Admin", url: adminUrl }]],
    };
  }
  const resp = UrlFetchApp.fetch("https://api.telegram.org/bot" + botToken + "/sendMessage", {
    method: "post",
    contentType: "application/json",
    payload: JSON.stringify(body),
    muteHttpExceptions: true,
  });
  if (resp.getResponseCode() !== 200) {
    Logger.log("Telegram send error (" + chatId + "): " + resp.getContentText());
    return false;
  }
  return true;
}

/**
 * Send instant free Telegram notification to configured staff numbers / groups
 */
function sendTelegramOrderAlert_(order, settingsMap) {
  try {
    const botToken = String(settingsMap["telegram_bot_token"] || "").trim();
    const chatIds = getTelegramChatIds_(settingsMap);
    if (!botToken || chatIds.length === 0) return;

    const orderId = String(order.id || "NEW");
    const total = Number(order.totalAmount) || 0;
    const isUnpaid = order.paymentStatus === "PAYMENT_PENDING_UNPAID" || order.upiUtr === "PAY_LATER";
    const isFlagged = order.paymentStatus === "TAMPER_FLAGGED";
    const payLine = isUnpaid
      ? "❗ <b>UNPAID — Collect ₹" + total + "</b>"
      : isFlagged
        ? "🚨 <b>VERIFY PAYMENT IN BANK APP FIRST!</b>"
        : "✅ <b>" + escapeTgHtml_(order.paymentStatus || "PAID_VERIFY_COUNTER") + "</b>";

    const msg =
      "🔔 <b>CAFE 7 — NEW ORDER #" + escapeTgHtml_(orderId) + "</b>\n" +
      "━━━━━━━━━━━━━━━━━━\n" +
      "📍 <b>Type:</b> " + escapeTgHtml_(String(order.orderType || "DINE_IN").replace("_", " ")) +
      " (" + escapeTgHtml_(order.tableOrAddress || "Counter") + ")\n" +
      "👤 <b>Customer:</b> " + escapeTgHtml_(order.customerName || "Customer") +
      " (" + escapeTgHtml_(order.customerPhone || "N/A") + ")\n" +
      "🛒 <b>Items:</b> " + escapeTgHtml_(order.itemsSummary || "") + "\n" +
      "━━━━━━━━━━━━━━━━━━\n" +
      "💵 <b>Total:</b> ₹" + total + "\n" +
      "💳 " + payLine;

    const adminUrl = String(settingsMap["admin_panel_url"] || "https://ankit-1967.github.io/cafe-7/?admin=1").trim();
    chatIds.forEach(function (cid) {
      sendTelegramMessage_(botToken, cid, msg, adminUrl);
    });
  } catch (err) {
    Logger.log("sendTelegramOrderAlert_ error: " + err);
  }
}

/**
 * One-click helper in Google Sheet menu: detects recent /start chats from BotFather token
 * and fills telegram_chat_id_1 & telegram_chat_id_2 automatically.
 */
function detectTelegramChatIds() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const settingsSheet = ss.getSheetByName(SHEET_SETTINGS);
  const settingsMap = getSettingsMap(settingsSheet);
  const botToken = String(settingsMap["telegram_bot_token"] || "").trim();

  if (!botToken) {
    const errMsg = "Add 'telegram_bot_token' in the Settings tab first (from @BotFather on Telegram), then run again.";
    Logger.log(errMsg);
    try { ss.toast(errMsg, "Cafe 7 Telegram", 8); } catch (e) {}
    return;
  }

  const resp = UrlFetchApp.fetch("https://api.telegram.org/bot" + botToken + "/getUpdates", {
    muteHttpExceptions: true,
  });
  const data = JSON.parse(resp.getContentText() || "{}");
  if (!data.ok || !Array.isArray(data.result)) {
    const errMsg = "Telegram Bot Token invalid or API error: " + resp.getContentText();
    Logger.log(errMsg);
    try { ss.toast("Telegram token error — check Execution log", "Cafe 7 Telegram", 8); } catch (e) {}
    return;
  }

  const found = [];
  const seen = {};
  data.result.forEach(function (upd) {
    const msg = upd.message || upd.my_chat_member || upd.channel_post;
    const chat = msg && msg.chat;
    if (chat && chat.id !== undefined) {
      const id = String(chat.id);
      if (!seen[id]) {
        seen[id] = true;
        const label = chat.title || [chat.first_name, chat.last_name].filter(Boolean).join(" ") || chat.username || id;
        found.push({ id: id, label: label });
      }
    }
  });

  if (found.length === 0) {
    const warnMsg = "No Telegram chats found yet. Open your Bot in Telegram and tap Start (send 'Hi'), then run again.";
    Logger.log(warnMsg);
    try { ss.toast(warnMsg, "Cafe 7 Telegram", 8); } catch (e) {}
    return;
  }

  const existingIds = getTelegramChatIds_(settingsMap);
  const existingSet = {};
  existingIds.forEach(function (id) { existingSet[id] = true; });

  const mergedIds = existingIds.slice();
  const newlyAdded = [];
  found.forEach(function (item) {
    if (!existingSet[item.id]) {
      existingSet[item.id] = true;
      mergedIds.push(item.id);
      newlyAdded.push(item);
    }
  });

  if (mergedIds[0]) upsertSettingRow_(settingsSheet, "telegram_chat_id_1", mergedIds[0]);
  if (mergedIds[1]) upsertSettingRow_(settingsSheet, "telegram_chat_id_2", mergedIds[1]);
  if (mergedIds.length > 2) {
    upsertSettingRow_(settingsSheet, "telegram_chat_ids", mergedIds.slice(2).join(","));
  }

  const adminUrl = String(settingsMap["admin_panel_url"] || "https://ankit-1967.github.io/cafe-7/?admin=1").trim();
  const notifyList = newlyAdded.length > 0 ? newlyAdded : found;
  notifyList.forEach(function (f) {
    sendTelegramMessage_(botToken, f.id, "✅ <b>Cafe 7 Telegram Order Alerts Connected!</b> (" + escapeTgHtml_(f.label) + ")", adminUrl);
  });

  const summary =
    "Total active Telegram chats: " + mergedIds.length + " (" +
    (newlyAdded.length > 0 ? "Added " + newlyAdded.length + " new" : "All already saved") + ")";
  Logger.log(summary);
  try { ss.toast(summary, "Cafe 7 Telegram", 10); } catch (e) {}
}

/**
 * One-click test alert from Google Sheet menu to verify Telegram + closed-app Chrome Push
 */
function sendTestAdminAlerts() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const settingsSheet = ss.getSheetByName(SHEET_SETTINGS);
  const settingsMap = getSettingsMap(settingsSheet);
  const sampleOrder = {
    id: "TEST-" + Math.floor(100 + Math.random() * 900),
    orderType: "TAKEAWAY",
    tableOrAddress: "Counter Test",
    customerName: "Alert Test",
    customerPhone: "9805505619",
    itemsSummary: "1x Cold Coffee (₹80), 1x Veg Burger (₹40)",
    totalAmount: 120,
    paymentStatus: "PAYMENT_PENDING_UNPAID",
  };
  sendAdminFcmPush_(sampleOrder, settingsMap, settingsSheet);
  sendTelegramOrderAlert_(sampleOrder, settingsMap);

  const tgChats = getTelegramChatIds_(settingsMap).length;
  const fcmReady = Boolean(
    settingsMap["fcm_project_id"] &&
    settingsMap["fcm_client_email"] &&
    settingsMap["fcm_private_key"]
  );
  const fcmTokensCount = String(settingsMap["admin_fcm_tokens"] || "")
    .split(",")
    .map(function (t) { return t.trim(); })
    .filter(Boolean).length;

  const logSummary =
    "Test Alert Sent! Telegram chats notified: " + tgChats +
    " | Chrome Push Firebase keys ready: " + (fcmReady ? "YES" : "NO") +
    " | Chrome phone tokens (admin_fcm_tokens): " + fcmTokensCount;
  Logger.log(logSummary);
  try { ss.toast(logSummary, "Cafe 7 Alert Test", 10); } catch (e) {}
}

/**
 * Helper to get Settings key-value pairs with null-safety
 */
function getSettingsMap(sheet) {
  if (!sheet) return {};
  // Use getDisplayValues to ensure times like 09:30 are returned as clean text, not 1899 Date objects
  const data = sheet.getDataRange().getDisplayValues();
  if (data.length <= 1) return {};

  const map = {};
  for (let i = 1; i < data.length; i++) {
    const key = String(data[i][0] || "").trim();
    const val = data[i][1];
    if (key) map[key] = val;
  }
  return map;
}

/**
 * Helper to convert sheet rows into array of objects with null-safety
 */
function getRowsAsObjects(sheet) {
  if (!sheet) return [];
  // Use getDisplayValues to preserve plain strings, codes and numbers accurately
  const data = sheet.getDataRange().getDisplayValues();
  if (data.length <= 1) return [];

  const headers = data[0];
  const rows = [];
  for (let i = 1; i < data.length; i++) {
    const row = {};
    for (let j = 0; j < headers.length; j++) {
      row[headers[j]] = data[i][j];
    }
    rows.push(row);
  }
  return rows;
}

/**
 * SAFE MENU-ONLY SETUP FUNCTION
 * Run "setupMenuOnly" to populate all 84 Cafe 7 menu items WITHOUT wiping Settings, Orders, Offers, or Banners.
 */
function setupMenuOnly() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  populateMenuSheet_(ss);
  try {
    SpreadsheetApp.getUi().alert("Cafe 7 Menu Tab Updated Successfully! 📋\nAll 84 items loaded. Settings, Orders & Offers were kept intact.");
  } catch (e) {
    // Non-UI context
  }
}

/**
 * Shared helper that writes the 84-item Cafe 7 menu to the Menu tab.
 */
function populateMenuSheet_(ss) {
  let menu = ss.getSheetByName(SHEET_MENU);
  if (!menu) menu = ss.insertSheet(SHEET_MENU);
  menu.clear();
  menu.appendRow(["id", "category", "name", "price", "description", "image_url", "is_veg", "is_bestseller", "is_available"]);

  const IMG = {
    burger: "/images/3d_burger_real.jpg",
    burgerAlt: "https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=700&q=80",
    pizza: "/images/3d_pizza_real.jpg",
    pizzaAlt: "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=700&q=80",
    coffee: "/images/3d_coffee_real.jpg",
    coldCoffee: "https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=700&q=80",
    tea: "https://images.unsplash.com/photo-1571934811356-5cc061b6821f?auto=format&fit=crop&w=700&q=80",
    shake: "/images/3d_shake_real.jpg",
    mojito: "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=700&q=80",
    noodles: "https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=700&q=80",
    pasta: "https://images.unsplash.com/photo-1551183053-bf91a1d81141?auto=format&fit=crop&w=700&q=80",
    fries: "https://images.unsplash.com/photo-1541592106381-b31e9677c0e5?auto=format&fit=crop&w=700&q=80",
    sandwich: "https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=700&q=80",
    momos: "https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=700&q=80",
    paneer: "https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?auto=format&fit=crop&w=700&q=80",
    chaap: "https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?auto=format&fit=crop&w=700&q=80",
    prantha: "https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=700&q=80",
    combo: "/images/banner_offer_feast_hd.jpg"
  };

  const menuRows = [
    // COMBO OFFERS
    ["CMB-01", "combos", "Burger + Fries + Drink Combo", "99", "Value combo: crispy veg burger, golden fries & chilled drink", IMG.combo, true, true, true],
    ["CMB-02", "combos", "Small Pizza + Burger + Drink Combo", "159", "Popular meal deal: small pizza, veg burger & chilled beverage", IMG.pizza, true, true, true],
    ["CMB-03", "combos", "Medium Pizza + Fries + Burger + Drink Combo", "279", "Ultimate feast: medium pizza, fries, signature burger & drink", IMG.combo, true, true, true],
    // SNACKS & MOMOS (H/F)
    ["SNK-01", "snacks", "Tandoori Momos", "180", "Char-grilled momos marinated in smoky tandoori spices", IMG.momos, true, true, true],
    ["SNK-02", "snacks", "Chilli Momos", "110", "Wok-tossed crispy momos glazed in fiery garlic-chili sauce", IMG.momos, true, false, true],
    ["SNK-03", "snacks", "Steam Momos", "50/70", "Steamed veg dumplings served with spicy red momo chutney", IMG.momos, true, false, true],
    ["SNK-04", "snacks", "Fried Momos", "50/80", "Golden deep-fried crunchy momos served with house dip", IMG.momos, true, false, true],
    ["SNK-05", "snacks", "Spring Roll", "50/80", "Crispy golden rolls stuffed with seasoned stir-fried veggies", IMG.fries, true, false, true],
    ["SNK-06", "snacks", "French Fries", "50/80", "Crisp golden potato fries tossed in classic salt & seasoning", IMG.fries, true, false, true],
    ["SNK-07", "snacks", "Cheese Chilli", "150/250", "Soft paneer cubes tossed with bell peppers & chilli glaze", IMG.paneer, true, true, true],
    ["SNK-08", "snacks", "Paneer Bhurji", "120/200", "Spiced scrambled cottage cheese cooked fresh with onions & herbs", IMG.paneer, true, false, true],
    ["SNK-09", "snacks", "Paneer Tikka", "180/300", "Tandoor-roasted paneer chunks marinated in spiced yogurt", IMG.paneer, true, true, true],
    ["SNK-10", "snacks", "Paneer Malayi Tikka", "200/360", "Creamy cashew-malayi marinated paneer roasted to perfection", IMG.paneer, true, false, true],
    ["SNK-11", "snacks", "Chilli Potato", "80/140", "Crispy potato fingers wok-tossed in spicy red chilli garlic sauce", IMG.fries, true, false, true],
    ["SNK-12", "snacks", "Honey Chilli Potato", "100/180", "Crispy potato batons glazed in sweet-spicy honey chilli sauce", IMG.fries, true, true, true],
    ["SNK-13", "snacks", "Veg Crispy", "80/140", "Batter-fried mixed garden veggies tossed with Schezwan spices", IMG.fries, true, false, true],
    ["SNK-14", "snacks", "Manchurian Dry", "100/160", "Crispy vegetable dumplings tossed in savory garlic soy sauce", IMG.momos, true, false, true],
    ["SNK-15", "snacks", "Manchurian Gravy", "100/160", "Veg Manchurian balls simmered in rich garlic soy gravy", IMG.momos, true, false, true],
    // PIZZA (S/M/L)
    ["PIZ-01", "pizza", "Kullad Pizza", "80", "Hot earthen kulhad packed with molten cheese, veggies & herbs", IMG.pizza, true, true, true],
    ["PIZ-02", "pizza", "Mix Veg Pizza", "180/340/499", "Loaded with onions, capsicum, corn, tomatoes & mozzarella", IMG.pizza, true, true, true],
    ["PIZ-03", "pizza", "Farm Fresh Pizza", "180/340/499", "Crisp bell peppers, garden onions, tomatoes & golden crust", IMG.pizzaAlt, true, true, true],
    ["PIZ-04", "pizza", "Cheese Burst Pizza", "200/380/520", "Double liquid-cheese stuffed crust with extra mozzarella blend", IMG.pizza, true, true, true],
    ["PIZ-05", "pizza", "Cheese Tomato Pizza", "180/340/499", "Herb-seasoned tomato slices over marinara & molten mozzarella", IMG.pizzaAlt, true, false, true],
    ["PIZ-06", "pizza", "Margherita Pizza", "100/160/300", "Classic golden crust topped with marinara & 100% real cheese", IMG.pizzaAlt, true, false, true],
    ["PIZ-07", "pizza", "Cheese Chilli Pizza", "180/340/499", "Spicy paneer chilli chunks, capsicum & paprika on cheesy crust", IMG.pizza, true, false, true],
    ["PIZ-08", "pizza", "Corn Paneer Pizza", "140/280/440", "Sweet golden corn & spiced paneer cubes baked with mozzarella", IMG.pizzaAlt, true, false, true],
    ["PIZ-09", "pizza", "Corn Capsicum Pizza", "120/220/420", "Crunchy green capsicum paired with sweet corn over melted cheese", IMG.pizzaAlt, true, false, true],
    ["PIZ-10", "pizza", "Onion Capsicum Pizza", "120/180/380", "Classic duo of crisp onion rings & green bell peppers", IMG.pizzaAlt, true, false, true],
    ["PIZ-11", "pizza", "Capsicum Pizza", "120/180/380", "Fresh sliced green capsicum baked with mozzarella & pizza sauce", IMG.pizzaAlt, true, false, true],
    ["PIZ-12", "pizza", "Onion Pizza", "100/180/380", "Caramelized sweet onion toppings on golden baked crust", IMG.pizzaAlt, true, false, true],
    ["PIZ-13", "pizza", "Spicy Pizza", "140/280/440", "Fiery peri-peri & chilli-infused pizza with jalapenos & peppers", IMG.pizza, true, false, true],
    ["PIZ-14", "pizza", "Tandoori Sauce Pizza", "140/280/440", "Smoky desi tandoori sauce base with veggies & owner choice toppings", IMG.pizza, true, false, true],
    // BURGER
    ["BUR-01", "burgers", "Cheese Burger", "80", "Crispy golden patty stacked with melted cheese slice & house sauce", IMG.burger, true, true, true],
    ["BUR-02", "burgers", "Double Tikki Burger", "60", "Double crunchy veg tikkis layered with creamy mayo & sauces", IMG.burger, true, true, true],
    ["BUR-03", "burgers", "Cheese Slice Burger", "60", "Herb-crusted tikki burger topped with cheddar cheese slice", IMG.burgerAlt, true, false, true],
    ["BUR-04", "burgers", "Tandoori Burger", "50", "Crispy veg patty glazed with smoky tandoori mayo & onions", IMG.burgerAlt, true, false, true],
    ["BUR-05", "burgers", "Veg. Burger", "40", "Classic crispy vegetable patty, fresh tomatoes & burger mayo", IMG.burgerAlt, true, false, true],
    ["BUR-06", "burgers", "Noodle Burger", "40", "Street-style desi burger stuffed with spicy veg noodles & tikki", IMG.burgerAlt, true, false, true],
    // SANDWICH
    ["SND-01", "sandwiches", "Grilled Sandwich", "100", "Crispy butter-grilled sandwich stuffed with spiced veggies", IMG.sandwich, true, false, true],
    ["SND-02", "sandwiches", "Paneer Sandwich", "130", "Grilled bread packed with spiced paneer, capsicum & mint mayo", IMG.sandwich, true, false, true],
    ["SND-03", "sandwiches", "Cheese Sandwich", "140", "Melted mozzarella & cheddar grilled between crisp buttered slices", IMG.sandwich, true, false, true],
    ["SND-04", "sandwiches", "Corn Cheese Sandwich", "120", "Sweet golden corn folded in creamy melted cheese & oregano", IMG.sandwich, true, false, true],
    ["SND-05", "sandwiches", "Cheese Slice Sandwich", "160", "Extra-loaded grilled sandwich layered with cheese slices", IMG.sandwich, true, false, true],
    ["SND-06", "sandwiches", "Special Sandwich", "200", "Triple-layer signature club sandwich loaded with paneer, corn & cheese", IMG.sandwich, true, true, true],
    ["SND-07", "sandwiches", "Tandoori Sandwich", "150", "Smoky tandoori-spiced veggies & paneer grilled crisp", IMG.sandwich, true, false, true],
    // TANDOORI CHAAP
    ["CHP-01", "chaap", "Malayi Chaap", "220", "Creamy cashew-butter marinated soya chaap grilled smoky in tandoor", IMG.chaap, true, true, true],
    ["CHP-02", "chaap", "Soya Chilli Chaap", "170", "Crispy tossed soya chaap bites in fiery chilli garlic sauce", IMG.chaap, true, false, true],
    ["CHP-03", "chaap", "Lemon Chaap", "220", "Zesty lemon-pepper & herb marinated tandoori chaap", IMG.chaap, true, false, true],
    ["CHP-04", "chaap", "Afgani Chaap", "220", "Mildly spiced rich cream & cardamom marinated Afgani chaap", IMG.chaap, true, false, true],
    // NOODLES (H/F)
    ["NDL-01", "noodles", "Paneer Noodle", "80/140", "Wok-tossed noodles loaded with fried paneer cubes & veggies", IMG.noodles, true, true, true],
    ["NDL-02", "noodles", "Hakka Noodle", "80/140", "Classic smoky Hakka noodles stir-fried with crunchy veggies", IMG.noodles, true, false, true],
    ["NDL-03", "noodles", "Special Noodle", "90/150", "Chef's loaded Cafe 7 special noodles with paneer & sweet corn", IMG.noodles, true, true, true],
    ["NDL-04", "noodles", "Chilli Noodle", "70/120", "Spicy chilli-garlic wok-tossed noodles with spring onions", IMG.noodles, true, false, true],
    ["NDL-05", "noodles", "Schezwan Noodle", "60/100", "Fiery red Schezwan pepper tossed noodles for spice lovers", IMG.noodles, true, false, true],
    ["NDL-06", "noodles", "Singapuri Noodle", "60/100", "Fragrant curry-spiced Singapuri noodles with bell peppers", IMG.noodles, true, false, true],
    ["NDL-07", "noodles", "Veg Noodle", "50/80", "Classic street-style chowmein tossed with julienned veggies", IMG.noodles, true, false, true],
    // PASTA (H/F)
    ["PST-01", "pasta", "White Sauce Pasta", "100/180", "Penne simmered in rich creamy Alfredo sauce with corn & herbs", IMG.pasta, true, true, true],
    ["PST-02", "pasta", "Red Sauce Pasta", "90/170", "Tangy Arrabbiata tomato basil pasta with garlic & veggies", IMG.pasta, true, false, true],
    ["PST-03", "pasta", "Red & White Sauce Pasta", "90/180", "Creamy pink rose sauce penne with melted cheese pull", IMG.pasta, true, true, true],
    ["PST-04", "pasta", "Paneer Makhni Pasta", "150/250", "Fusion penne tossed in velvety desi makhni gravy & paneer", IMG.pasta, true, true, true],
    // MAGGI
    ["MAG-01", "maggi", "Veg Maggi", "40", "Classic masala Maggi cooked fresh with sautéed veggies & butter", IMG.noodles, true, false, true],
    ["MAG-02", "maggi", "Paneer Maggi", "70", "Hot masala Maggi loaded with soft paneer cubes & house herbs", IMG.noodles, true, true, true],
    ["MAG-03", "maggi", "Plain Maggi", "30", "Steaming hot comfort bowl of classic masala Maggi", IMG.noodles, true, false, true],
    // PRANTHA
    ["PRN-01", "prantha", "Aloo Prantha", "50", "Golden tawa stuffed potato paratha served hot with pickle", IMG.prantha, true, true, true],
    ["PRN-02", "prantha", "Onion Prantha", "50", "Crispy wheat paratha stuffed with spiced onions & green chillies", IMG.prantha, true, false, true],
    ["PRN-03", "prantha", "Gobhi Prantha", "50", "Traditional spiced cauliflower stuffed paratha", IMG.prantha, true, false, true],
    ["PRN-04", "prantha", "Paneer Prantha", "90", "Generously stuffed cottage cheese & fresh coriander paratha", IMG.prantha, true, true, true],
    ["PRN-05", "prantha", "Dahi (Fresh Curd)", "20", "Chilled thick bowl of fresh curd — side with hot parathas", IMG.prantha, true, false, true],
    ["PRN-06", "prantha", "Butter (Add-on)", "10", "Rich Amul butter cube add-on for your paratha", IMG.prantha, true, false, true],
    // COFFEE / TEA
    ["COF-01", "coffee", "Cold Coffee", "80", "Thick creamy blended cold coffee with froth & chocolate drizzle", IMG.coldCoffee, true, true, true],
    ["COF-02", "coffee", "Hot Kulhad Coffee", "40", "Frothy hot coffee served in an aromatic clay kulhad cup", IMG.coffee, true, true, true],
    ["COF-03", "coffee", "Coffee", "20", "Classic steaming hot Cafe 7 espresso milk coffee", IMG.coffee, true, false, true],
    ["COF-04", "coffee", "Kulad Tea", "20", "Aromatic Indian masala chai served hot in traditional clay kulhad", IMG.tea, true, true, true],
    ["COF-05", "coffee", "Tea", "10", "Freshly brewed kadak ghar-style adrak-elaichi chai", IMG.tea, true, false, true],
    ["COF-06", "coffee", "Lemon Tea", "20", "Refreshing tangy spiced black lemon tea", IMG.tea, true, false, true],
    // SHAKES
    ["SHK-01", "shakes", "KitKat Shake", "90", "Creamy chocolate shake blended with crunchy KitKat wafer bars", IMG.shake, true, true, true],
    ["SHK-02", "shakes", "Oreo Shake", "80", "Thick cookies-and-cream thickshake crushed with Oreo biscuits", IMG.shake, true, true, true],
    ["SHK-03", "shakes", "5 Star Shake", "80", "Rich caramel & nougat chocolate thickshake with 5 Star", IMG.shake, true, false, true],
    ["SHK-04", "shakes", "Banana Shake", "70", "Fresh chilled creamy banana milkshake", IMG.shake, true, false, true],
    ["SHK-05", "shakes", "Mango Shake", "90", "Thick luscious ripe mango thickshake served ice cold", IMG.shake, true, false, true],
    // BEVERAGES
    ["BEV-01", "beverages", "Mojito", "80", "Chilled virgin mint & zesty lime mojito with sparkling fizz", IMG.mojito, true, true, true],
    ["BEV-02", "beverages", "Watermelon", "80", "Refreshing ice-cold watermelon cooler with mint & lime splash", IMG.mojito, true, false, true],
    ["BEV-03", "beverages", "Fresh Lemon Soda", "40", "Bubbly chilled fresh lime soda (sweet & salted mix)", IMG.mojito, true, false, true],
    ["BEV-04", "beverages", "Nimbu Pani", "30", "Classic chilled desi shikanji with roasted cumin & black salt", IMG.mojito, true, false, true]
  ];

  // Format price column as plain text so Google Sheets never converts "50/80" to dates
  menu.getRange(2, 4, menuRows.length, 1).setNumberFormat("@");
  menu.getRange(2, 1, menuRows.length, 9).setValues(menuRows);
}

/**
 * ONE-CLICK FULL SETUP FUNCTION (Resets ALL 5 tabs)
 * Run this only for a fresh Google Sheet setup.
 */
function setupCafeSevenSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  // 1. Setup Menu
  populateMenuSheet_(ss);

  // 2. Setup Offers (Controls Offer Slides, Weekly Schedules, Category Filters & B3G1 on Website)
  let offers = ss.getSheetByName(SHEET_OFFERS);
  if (!offers) offers = ss.insertSheet(SHEET_OFFERS);
  offers.clear();
  offers.appendRow(["code", "title", "discount_type", "value", "min_order", "max_discount", "description", "banner_image", "is_active", "days", "categories"]);
  offers.appendRow(["CAFE7NEW", "20% OFF Welcome Deal", "PERCENT", 20, 249, 60, "20% OFF up to ₹60 on your favorite burgers, pizza & brews", "/images/banner_offer_feast_hd.jpg", true, "ALL", "ALL"]);
  offers.appendRow(["FLAT50", "Flat ₹50 Super Saver", "FLAT", 50, 349, 50, "Flat ₹50 OFF on orders above ₹349 across full menu", "/images/banner_offer_feast_hd.jpg", true, "ALL", "ALL"]);
  offers.appendRow(["SNACK10", "10% Quick Bites Offer", "PERCENT", 10, 199, 30, "10% OFF on all sandwiches, sides and mocktails above ₹199", "/images/banner_offer_feast_hd.jpg", true, "ALL", "ALL"]);

  // 3. Setup Banners (Controls Ambiance Slides on Website)
  let banners = ss.getSheetByName(SHEET_BANNERS);
  if (!banners) banners = ss.insertSheet(SHEET_BANNERS);
  banners.clear();
  banners.appendRow(["id", "title", "subtitle", "description", "image_url", "badge", "tag", "button_text", "button_link", "is_active"]);
  banners.appendRow([
    "banner-1",
    "THE ICONIC RED CLOUD LOUNGE",
    "Amb's Premier Ambient Dining & Specialty Coffee Experience",
    "Dine under our signature crimson illuminated cloud ceiling with artisanal stone pizzas and gourmet smash burgers.",
    "/images/banner_cloud_ceiling_hd.jpg",
    "Iconic Dine-In Atmosphere",
    "Red Cloud Ceiling",
    "Browse Full Menu",
    "#menu-section",
    true
  ]);
  banners.appendRow([
    "banner-2",
    "STREET ART & URBAN CULTURE",
    "Custom Hand-Painted Murals, Pop Graffiti & Good Vibes",
    "Immerse yourself in vibrant street character murals and cozy seating. The perfect hangout in Amb for friends and family.",
    "/images/banner_street_art_hd.jpg",
    "Urban Street Aesthetics",
    "Graffiti Lounge Murals",
    "Explore Amb Vibe",
    "#menu-section",
    true
  ]);

  // 4. Setup Settings
  let settings = ss.getSheetByName(SHEET_SETTINGS);
  if (!settings) settings = ss.insertSheet(SHEET_SETTINGS);
  settings.clear();
  settings.appendRow(["key", "value"]);
  settings.appendRow(["cafe_name", "Cafe 7 Fast Food"]);
  settings.appendRow(["cafe_address", "Opp. Maharana Pratap Govt. College, Amb, Himachal Pradesh 177203"]);
  settings.appendRow(["cafe_lat", 31.6967]);
  settings.appendRow(["cafe_lng", 76.1245]);
  settings.appendRow(["max_delivery_radius_km", 3.0]);
  settings.appendRow(["delivery_fee", 30]);
  settings.appendRow(["open_time", "08:00"]);
  settings.appendRow(["close_time", "21:30"]);
  settings.appendRow(["is_store_open", true]);
  settings.appendRow(["upi_id", "at667448@oksbi"]);
  settings.appendRow(["upi_name", "Cafe Seven"]);
  settings.appendRow(["whatsapp_phone_1", "919805505619"]);
  settings.appendRow(["whatsapp_phone_2", "917018654530"]);
  settings.appendRow(["offer_mode", "AUTO"]);
  settings.appendRow(["admin_password", "cafe7admin"]);
  settings.appendRow(["order_retention_days", DEFAULT_ORDER_RETENTION_DAYS]);

  // 5. Setup Orders
  let orders = ss.getSheetByName(SHEET_ORDERS);
  if (!orders) orders = ss.insertSheet(SHEET_ORDERS);
  orders.clear();
  orders.appendRow([
    "order_id", "timestamp", "order_type", "table_or_address",
    "customer_name", "customer_phone", "items_summary",
    "subtotal", "discount_amount", "delivery_fee", "total_amount",
    "upi_utr", "payment_status", "order_status"
  ]);

  try {
    SpreadsheetApp.getUi().alert("Cafe 7 Sheets Setup Completed Successfully! 🎉\nAll tabs (Menu, Offers, Banners, Settings, Orders) created.");
  } catch (e) {
    // Non-UI context
  }
}
