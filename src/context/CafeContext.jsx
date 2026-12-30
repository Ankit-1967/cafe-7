import React, { createContext, useContext, useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { initialMenuItems, initialCategories, initialOffers, initialBanners, initialSettings, MENU_VERSION } from '../data/mockData';
import {
  isCafeCurrentlyOpen,
  calculateDistanceKm,
  formatCafeTimeDisplay,
  normalizeImageUrl,
  parseMenuPriceAndVariants,
  parseSheetBool,
  normalizeCategoryId,
  normalizeWhatsAppPhone,
} from '../utils/geoUtils';
import {
  computeOfferDiscount,
  findBestActiveOffer,
  formatOfferShortBadge,
  getNextOfferHint,
  getTodayIstDayCode,
  isBuyXGetYOffer,
  isOfferActiveToday,
  normalizeOfferMode,
  parseOfferCategories,
  parseOfferDays,
} from '../utils/offerUtils';

const CATEGORY_FALLBACKS = {
  pizza: './images/3d_pizza_real.jpg',
  coffee: './images/3d_coffee_real.jpg',
  shakes: './images/3d_shake_real.jpg',
  beverages: './images/3d_shake_real.jpg',
  combos: './images/banner_offer_feast_hd.jpg',
  default: './images/3d_burger_real.jpg',
};

function normalizeMenuItem(item) {
  const category = normalizeCategoryId(item.category || item.Category || 'snacks');
  const { price, variants } = parseMenuPriceAndVariants(
    item.price ?? item.Price,
    item.variants
  );
  const fallback = CATEGORY_FALLBACKS[category] || CATEGORY_FALLBACKS.default;
  return {
    id: item.id || item.ID || `ITEM-${Math.random().toString(36).substring(7)}`,
    category,
    name: item.name || item.Name || 'Special Item',
    price,
    variants,
    description: item.description || item.Description || '',
    image: normalizeImageUrl(item.image_url || item.imageUrl || item.image || item.Image, fallback),
    isVeg: parseSheetBool(item.is_veg ?? item.isVeg ?? item.IsVeg, true),
    isBestseller: parseSheetBool(item.is_bestseller ?? item.isBestseller, false),
    is3D: parseSheetBool(item.is_3d ?? item.is3D ?? item.Is3D, false),
    isAvailable: parseSheetBool(item.is_available ?? item.isAvailable, true),
    prepTime: String(item.prep_time || item.prepTime || '').trim(),
    calories: String(item.calories || item.energy || '').trim(),
    quality: String(item.quality || '').trim(),
    highlight: String(item.highlight || item.chef_note || '').trim(),
  };
}

const LEGACY_DEMO_NAMES = new Set([
  'Cafe 7 Monster Tower Burger',
  'Smoky BBQ Farmhouse Pizza',
  'Signature Red Cloud Mocha',
  'Nutella Brownie Overload Shake',
  'Classic Paneer Tikka Burger',
  'Seven Spices Peri-Peri Pizza',
  'Hazelnut Cream Cold Coffee',
  'Blueberry Mint Virgin Mojito',
]);

const CafeContext = createContext();

const TABLE_CACHE_TTL_MS = 6 * 60 * 60 * 1000;

function readStorageJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorageJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export function CafeProvider({ children }) {
  // 1. Settings & Store Status
  const [settings, setSettings] = useState(() => {
    const saved = localStorage.getItem('cafe7_settings');
    const parsed = saved ? JSON.parse(saved) : initialSettings;
    if (parsed.openTime) {
      parsed.openTime = formatCafeTimeDisplay(parsed.openTime, '9:30 AM');
    }
    if (parsed.closeTime) {
      parsed.closeTime = formatCafeTimeDisplay(parsed.closeTime, '9:30 PM');
    }
    if (!parsed.googleSheetUrl) {
      parsed.googleSheetUrl = initialSettings.googleSheetUrl;
    }
    return parsed;
  });

  const [menuItems, setMenuItems] = useState(() => {
    const savedVersion = localStorage.getItem('cafe7_menu_version');
    if (savedVersion !== MENU_VERSION) {
      localStorage.setItem('cafe7_menu_version', MENU_VERSION);
      return initialMenuItems;
    }
    const saved = localStorage.getItem('cafe7_menu');
    return saved ? JSON.parse(saved).map(normalizeMenuItem) : initialMenuItems;
  });

  const [categories] = useState(initialCategories);

  const [offers, setOffers] = useState(() => {
    const saved = localStorage.getItem('cafe7_offers');
    return saved ? JSON.parse(saved) : initialOffers;
  });

  const [banners, setBanners] = useState(() => {
    const saved = localStorage.getItem('cafe7_banners');
    return saved ? JSON.parse(saved) : initialBanners;
  });

  // Google Sheets Live Sync State (Show splash animation for at least 3s, or longer if sheet is still loading)
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isSyncingSheet, setIsSyncingSheet] = useState(false);
  const [sheetSyncError, setSheetSyncError] = useState('');
  const [lastSyncedTime, setLastSyncedTime] = useState(() => {
    return localStorage.getItem('cafe7_last_synced') || null;
  });
  const [fcmConfig, setFcmConfig] = useState(null);
  const [fcmServerReady, setFcmServerReady] = useState(false);

  // Save changes to localStorage
  useEffect(() => {
    localStorage.setItem('cafe7_settings', JSON.stringify(settings));
  }, [settings]);

  useEffect(() => {
    localStorage.setItem('cafe7_menu', JSON.stringify(menuItems));
  }, [menuItems]);

  useEffect(() => {
    localStorage.setItem('cafe7_offers', JSON.stringify(offers));
  }, [offers]);

  useEffect(() => {
    localStorage.setItem('cafe7_banners', JSON.stringify(banners));
  }, [banners]);

  // Google Sheet Synchronize Function
  const syncWithGoogleSheet = useCallback(async (customUrl) => {
    const targetUrl = (customUrl || settings.googleSheetUrl || '').trim();
    if (!targetUrl) {
      setSheetSyncError('Please provide a Google Apps Script Web App URL');
      return { success: false, error: 'No URL provided' };
    }

    setIsSyncingSheet(true);
    setSheetSyncError('');

    try {
      const cachedIds = readStorageJson('cafe7_client_orders', [])
        .slice(0, 3)
        .map((o) => String(o?.id || '').trim().toUpperCase())
        .filter(Boolean);
      const sep = targetUrl.includes('?') ? '&' : '?';
      const fetchUrl =
        cachedIds.length > 0
          ? `${targetUrl}${sep}orderIds=${encodeURIComponent(cachedIds.join(','))}&_ts=${Date.now()}`
          : targetUrl;

      const response = await fetch(fetchUrl);
      if (!response.ok) {
        throw new Error(`Server returned HTTP ${response.status}`);
      }
      const data = await response.json();

      if (data.status === 'error') {
        throw new Error(data.message || 'Google Apps Script returned an error');
      }

      // 1. Process Menu Items (skip if sheet still contains only old un-migrated demo items)
      if (Array.isArray(data.menu) && data.menu.length > 0) {
        const validRows = data.menu.filter((item) => item && String(item.name || item.Name || '').trim() !== '');
        const isLegacyDemoOnly =
          validRows.length > 0 &&
          validRows.length <= 8 &&
          validRows.every((item) => LEGACY_DEMO_NAMES.has(String(item.name || item.Name || '').trim()));

        if (validRows.length > 0 && !isLegacyDemoOnly) {
          const formattedMenu = validRows.map(normalizeMenuItem);
          setMenuItems(formattedMenu);
        }
      }

      // 2. Process Offers (supports day-of-week schedule, category filters & Buy X Get Y)
      if (Array.isArray(data.offers)) {
        const validOffers = data.offers.filter((offer) => offer && String(offer.code || offer.Code || '').trim() !== '');
        if (validOffers.length > 0) {
          const formattedOffers = validOffers.map((offer) => {
            const discountType = String(offer.discount_type || offer.discountType || 'PERCENT').trim().toUpperCase();
            const isBxgY = isBuyXGetYOffer({ discountType });
            const rawMin = offer.min_order ?? offer.minOrder ?? offer['Min Order'];
            const rawMax = offer.max_discount ?? offer.maxDiscount ?? offer['Max Discount'];
            const hasExplicitMin = rawMin !== undefined && String(rawMin).trim() !== '';
            const hasExplicitMax = rawMax !== undefined && String(rawMax).trim() !== '';

            return {
              code: String(offer.code || offer.Code || '').trim().toUpperCase(),
              title: offer.title || offer.Title || `${offer.code} Offer`,
              discountType,
              value: Number(offer.value ?? offer.Value) || (isBxgY ? 3 : 10),
              minOrder: hasExplicitMin ? Math.max(0, Number(rawMin) || 0) : (isBxgY ? 0 : 199),
              maxDiscount: hasExplicitMax ? Math.max(0, Number(rawMax) || 0) : (isBxgY ? 0 : 50),
              description: offer.description || offer.Description || '',
              banner_image: normalizeImageUrl(offer.banner_image || offer.image || offer.Image, '/images/banner_offer_feast_hd.jpg'),
              isActive: parseSheetBool(offer.is_active ?? offer.isActive, true),
              days: parseOfferDays(offer.days ?? offer.Days ?? offer.day ?? ''),
              categories: parseOfferCategories(offer.categories ?? offer.category ?? offer.Categories ?? offer.Category ?? ''),
            };
          });
          setOffers(formattedOffers);
        }
      }

      // 3. Process Banners
      if (Array.isArray(data.banners)) {
        const validBanners = data.banners.filter((b) => b && String(b.title || b.Title || '').trim() !== '');
        if (validBanners.length > 0) {
          const formattedBanners = validBanners.map((b, idx) => ({
            id: b.id || b.ID || `banner-${idx + 1}`,
            title: b.title || b.Title || 'CAFE SEVEN',
            subtitle: b.subtitle || b.Subtitle || 'Specialty Coffee & Urban Food',
            description: b.description || b.Description || '',
            image: normalizeImageUrl(b.image_url || b.imageUrl || b.image || b.Image || b['image_url'] || b['Image URL'], '/images/banner_cloud_ceiling_hd.jpg'),
            badge: b.badge || b.Badge || 'Cafe Seven Amb',
            tag: b.tag || b.Tag || 'Special Feature',
            buttonText: b.button_text || b.buttonText || b['Button Text'] || 'Browse Menu',
            buttonLink: b.button_link || b.buttonLink || b['Button Link'] || '#menu-section',
            isActive: parseSheetBool(b.is_active ?? b.isActive, true),
          }));
          setBanners(formattedBanners);
        }
      }

      // 4. Process Settings
      if (data.settings && typeof data.settings === 'object') {
        setSettings((prev) => ({
          ...prev,
          googleSheetUrl: targetUrl,
          ...(data.settings.cafe_name ? { cafeName: data.settings.cafe_name } : {}),
          ...(data.settings.cafe_address ? { address: data.settings.cafe_address } : {}),
          ...(data.settings.open_time ? { openTime: formatCafeTimeDisplay(data.settings.open_time, '9:30 AM') } : {}),
          ...(data.settings.close_time ? { closeTime: formatCafeTimeDisplay(data.settings.close_time, '9:30 PM') } : {}),
          upiId: String(data.settings.upi_id || '').trim(),
          ...(data.settings.upi_name ? { upiName: data.settings.upi_name } : {}),
          ...(data.settings.delivery_fee ? { deliveryFee: Number(data.settings.delivery_fee) } : {}),
          ...(data.settings.max_delivery_radius_km ? { maxDeliveryRadiusKm: Number(data.settings.max_delivery_radius_km) } : {}),
          ...(data.settings.whatsapp_phone_1 ? { whatsappPhone1: normalizeWhatsAppPhone(data.settings.whatsapp_phone_1) } : {}),
          ...(data.settings.whatsapp_phone_2 ? { whatsappPhone2: normalizeWhatsAppPhone(data.settings.whatsapp_phone_2) } : {}),
          offerMode: normalizeOfferMode(data.settings.offer_mode),
          ...(data.settings.is_store_open !== undefined ? { isStoreOpen: parseSheetBool(data.settings.is_store_open, true) } : {}),
        }));
      } else {
        setSettings((prev) => ({ ...prev, googleSheetUrl: targetUrl }));
      }

      // 5. Sync tracked client order statuses if backend returned them on startup/refresh
      if (Array.isArray(data.trackedOrders) && data.trackedOrders.length > 0) {
        mergeStatusesIntoClientOrders(data.trackedOrders);
      } else {
        // Fallback: sync with any fresher statuses already in local cafe7_orders
        mergeStatusesIntoClientOrders(readStorageJson('cafe7_orders', []));
      }

      const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      setLastSyncedTime(now);
      localStorage.setItem('cafe7_last_synced', now);

      return { success: true };
    } catch (err) {
      console.error('Sheet Sync Error:', err);
      setSheetSyncError(err.message || 'Failed to sync with Google Sheet');
      return { success: false, error: err.message };
    } finally {
      setIsSyncingSheet(false);
    }
  }, [settings.googleSheetUrl]);

  // Auto-sync on startup: wait for BOTH 3-second minimum animation AND sheet fetch completion
  useEffect(() => {
    const minSplashPromise = new Promise((resolve) => setTimeout(resolve, 3000));
    const sheetSyncPromise =
      settings.googleSheetUrl && settings.googleSheetUrl.startsWith('http')
        ? syncWithGoogleSheet(settings.googleSheetUrl).catch(() => null)
        : Promise.resolve();

    Promise.all([minSplashPromise, sheetSyncPromise]).finally(() => {
      setIsInitialLoading(false);
    });
  }, []);

  // 2. Real-time store operating check
  const [isStoreOpen, setIsStoreOpen] = useState(true);

  useEffect(() => {
    const checkStoreStatus = () => {
      const open = isCafeCurrentlyOpen(settings.openTime, settings.closeTime, settings.isStoreOpen);
      setIsStoreOpen(open);
    };
    checkStoreStatus();
    const timer = setInterval(checkStoreStatus, 60000); // Check every minute
    return () => clearInterval(timer);
  }, [settings]);

  // 3. Order Mode & QR Link Detection:
  // - ?table=5 / ?t=5 => DINE_IN (6h cache)
  // - ?takeaway / ?mode=takeaway => TAKEAWAY
  // - Direct site visitors => default DELIVERY
  const hasTakeawayParam = (params) =>
    params.has('takeaway') ||
    String(params.get('mode') || '').trim().toUpperCase() === 'TAKEAWAY';

  const [tableNumber] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    const tableParam = params.get('table') || params.get('t');
    if (tableParam) {
      const cleaned = String(tableParam).trim();
      writeStorageJson('cafe7_table_info', { tableNumber: cleaned, savedAt: Date.now() });
      return cleaned;
    }
    if (hasTakeawayParam(params)) {
      try {
        localStorage.removeItem('cafe7_table_info');
      } catch {
        // ignore
      }
      return null;
    }
    const cached = readStorageJson('cafe7_table_info', null);
    if (cached && cached.tableNumber && Date.now() - (cached.savedAt || 0) < TABLE_CACHE_TTL_MS) {
      return String(cached.tableNumber).trim();
    }
    return null;
  });

  const [orderMode, setOrderModeState] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    const tableParam = params.get('table') || params.get('t');
    if (tableParam) return 'DINE_IN';
    if (hasTakeawayParam(params)) return 'TAKEAWAY';
    try {
      const savedMode = localStorage.getItem('cafe7_order_mode');
      if (savedMode === 'DINE_IN') {
        const cached = readStorageJson('cafe7_table_info', null);
        if (cached && cached.tableNumber && Date.now() - (cached.savedAt || 0) < TABLE_CACHE_TTL_MS) {
          return 'DINE_IN';
        }
      }
    } catch {
      // ignore
    }
    return 'DELIVERY'; // 'DINE_IN' (QR-only) | 'TAKEAWAY' (?takeaway) | 'DELIVERY' (Direct default)
  });

  useEffect(() => {
    try {
      localStorage.setItem('cafe7_order_mode', orderMode);
    } catch {
      // ignore
    }
  }, [orderMode]);

  const setOrderMode = useCallback((mode) => {
    if (mode === 'DINE_IN' && !tableNumber) return;
    setOrderModeState(mode);
  }, [tableNumber]);

  // 4. Cart State
  const [cart, setCart] = useState(() => readStorageJson('cafe7_cart', []));

  useEffect(() => {
    writeStorageJson('cafe7_cart', cart);
  }, [cart]);

  // 5. Applied Coupon Code (auto-applies best active offer by default; supports manual override)
  const [appliedCoupon, setAppliedCoupon] = useState(() => readStorageJson('cafe7_coupon', null));
  const [isManualCoupon, setIsManualCoupon] = useState(false);
  const [autoOfferDismissed, setAutoOfferDismissed] = useState(false);
  const [couponError, setCouponError] = useState('');

  useEffect(() => {
    writeStorageJson('cafe7_coupon', appliedCoupon);
  }, [appliedCoupon]);

  // 6. Delivery Distance, Address & Customer Contact Info (all cached for repeat/table orders)
  const [customerLocation, setCustomerLocation] = useState(() =>
    readStorageJson('cafe7_customer_location', null)
  );
  const [deliveryAddress, setDeliveryAddress] = useState(() => {
    try {
      return localStorage.getItem('cafe7_delivery_address') || '';
    } catch {
      return '';
    }
  });
  const [customerInfo, setCustomerInfo] = useState(() =>
    readStorageJson('cafe7_customer_info', { name: '', phone: '', notes: '' })
  );

  useEffect(() => {
    writeStorageJson('cafe7_customer_location', customerLocation);
  }, [customerLocation]);

  useEffect(() => {
    try {
      localStorage.setItem('cafe7_delivery_address', deliveryAddress);
    } catch {
      // ignore
    }
  }, [deliveryAddress]);

  useEffect(() => {
    writeStorageJson('cafe7_customer_info', customerInfo);
  }, [customerInfo]);

  const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

  function filterRecent7DaysOrders(list) {
    if (!Array.isArray(list)) return [];
    const cutoff = Date.now() - SEVEN_DAYS_MS;
    return list.filter((ord) => {
      if (!ord) return false;
      const raw = String(ord.timestamp || '').trim();
      if (!raw) return true;
      const normalized = /^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(raw)
        ? raw.replace(/\s+/, 'T') + '+05:30'
        : raw;
      const ms = new Date(normalized).getTime();
      return Number.isNaN(ms) || ms >= cutoff;
    });
  }

  // 7. Orders List (for Kitchen Dashboard / Admin terminal — capped to 7 days)
  const [orders, setOrders] = useState(() => {
    try {
      const saved = localStorage.getItem('cafe7_orders');
      return saved ? filterRecent7DaysOrders(JSON.parse(saved)) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem('cafe7_orders', JSON.stringify(filterRecent7DaysOrders(orders)));
  }, [orders]);

  // 8. Client-Side Safe-Zone Order Cache (dedicated per-customer order history — capped to 7 days)
  const [clientOrders, setClientOrders] = useState(() => {
    try {
      const legacy = filterRecent7DaysOrders(readStorageJson('cafe7_orders', []));
      const parsed = filterRecent7DaysOrders(readStorageJson('cafe7_client_orders', []));
      if (parsed.length > 0) {
        const legacyMap = new Map(
          legacy.map((o) => [String(o?.id || '').trim().toUpperCase(), o])
        );
        return parsed.map((ord) => {
          const hit = legacyMap.get(String(ord?.id || '').trim().toUpperCase());
          return hit
            ? {
              ...ord,
              orderStatus: hit.orderStatus || ord.orderStatus,
              paymentStatus: hit.paymentStatus || ord.paymentStatus,
            }
            : ord;
        });
      }
      return legacy.slice(0, 3);
    } catch {
      return [];
    }
  });

  const mergeStatusesIntoClientOrders = useCallback((sourceList) => {
    if (!Array.isArray(sourceList) || sourceList.length === 0) return;
    const byId = new Map(
      sourceList
        .filter((o) => o && (o.id || o.order_id))
        .map((o) => [
          String(o.id || o.order_id).trim().toUpperCase(),
          {
            orderStatus: String(o.orderStatus || o.order_status || 'NEW').trim().toUpperCase(),
            paymentStatus: String(o.paymentStatus || o.payment_status || 'PAID_VERIFY_COUNTER').trim().toUpperCase(),
          },
        ])
    );
    if (byId.size === 0) return;
    setClientOrders((prev) => {
      let changed = false;
      const next = prev.map((ord) => {
        const hit = byId.get(String(ord?.id || '').trim().toUpperCase());
        if (!hit) return ord;
        if (ord.orderStatus === hit.orderStatus && ord.paymentStatus === hit.paymentStatus) {
          return ord;
        }
        changed = true;
        return { ...ord, ...hit };
      });
      return changed ? next : prev;
    });
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('cafe7_client_orders', JSON.stringify(filterRecent7DaysOrders(clientOrders)));
    } catch {
      // Ignore storage quota errors
    }
  }, [clientOrders]);

  const ordersRef = useRef(orders);
  ordersRef.current = orders;
  const clientOrdersRef = useRef(clientOrders);
  clientOrdersRef.current = clientOrders;

  // Cross-tab sync on the same browser (e.g., Admin tab updates Customer Cart tab instantly)
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === 'cafe7_client_orders' && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) setClientOrders(parsed);
        } catch {
          // ignore
        }
      }
      if (e.key === 'cafe7_orders' && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) setOrders(parsed);
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Cart operations
  const addToCart = (item) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.id === item.id);
      if (existing) {
        return prev.map((i) =>
          i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { ...item, quantity: 1 }];
    });
  };

  const removeFromCart = (itemId) => {
    setCart((prev) => prev.filter((i) => i.id !== itemId));
  };

  const updateQuantity = (itemId, delta) => {
    setCart((prev) =>
      prev
        .map((i) => {
          if (i.id === itemId) {
            const newQty = i.quantity + delta;
            return newQty > 0 ? { ...i, quantity: newQty } : null;
          }
          return i;
        })
        .filter(Boolean)
    );
  };

  const clearCart = () => {
    setCart([]);
    setAppliedCoupon(null);
    setIsManualCoupon(false);
    setAutoOfferDismissed(false);
    setCouponError('');
    writeStorageJson('cafe7_cart', []);
    writeStorageJson('cafe7_coupon', null);
  };

  // Restore items from a cached client order back into cart (e.g. after rejection or for reorder)
  const restoreOrderToCart = (orderObj) => {
    if (!orderObj) return false;
    if (Array.isArray(orderObj.items) && orderObj.items.length > 0) {
      setCart(
        orderObj.items.map((item) => ({
          ...item,
          quantity: Number(item.quantity) || 1,
        }))
      );
      return true;
    }
    return false;
  };

  // Bill & Offer calculations (respects Sheet offer_mode = AUTO | MANUAL, days & category filters)
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const offerApplyMode = normalizeOfferMode(settings.offerMode);
  const todayDayCode = getTodayIstDayCode();
  const menuItemsById = useMemo(() => {
    const map = new Map();
    for (const item of Array.isArray(menuItems) ? menuItems : []) {
      if (item?.id) map.set(String(item.id), item);
    }
    return map;
  }, [menuItems]);

  // Synchronize applied offer according to AUTO vs MANUAL mode
  useEffect(() => {
    if (cart.length === 0 || subtotal <= 0) {
      if (appliedCoupon) setAppliedCoupon(null);
      if (isManualCoupon) setIsManualCoupon(false);
      if (autoOfferDismissed) setAutoOfferDismissed(false);
      return;
    }

    if (offerApplyMode === 'MANUAL') {
      if (appliedCoupon) {
        const matched = offers.find((o) => o.code === appliedCoupon.code);
        const validDiscount = matched
          ? computeOfferDiscount(matched, cart, subtotal, todayDayCode, menuItemsById)
          : 0;
        if (validDiscount <= 0) {
          setAppliedCoupon(null);
          setIsManualCoupon(false);
        }
      }
      return;
    }

    // Strict AUTO mode: always pick best active offer for today & cart categories; block manual overrides
    if (isManualCoupon) setIsManualCoupon(false);
    if (autoOfferDismissed) setAutoOfferDismissed(false);

    const bestOffer = findBestActiveOffer(offers, cart, subtotal, todayDayCode, menuItemsById);
    if (!bestOffer) {
      if (appliedCoupon) setAppliedCoupon(null);
      return;
    }
    if (
      !appliedCoupon ||
      appliedCoupon.code !== bestOffer.code ||
      computeOfferDiscount(appliedCoupon, cart, subtotal, todayDayCode, menuItemsById) !==
      computeOfferDiscount(bestOffer, cart, subtotal, todayDayCode, menuItemsById)
    ) {
      setAppliedCoupon(bestOffer);
      setCouponError('');
    }
  }, [
    cart,
    subtotal,
    offers,
    appliedCoupon,
    isManualCoupon,
    autoOfferDismissed,
    offerApplyMode,
    todayDayCode,
    menuItemsById,
  ]);

  // Calculate Discount cleanly from applied offer
  const discountAmount = computeOfferDiscount(appliedCoupon, cart, subtotal, todayDayCode, menuItemsById);
  const isAutoAppliedOffer = Boolean(offerApplyMode === 'AUTO' && appliedCoupon && discountAmount > 0);
  const nextOfferHint =
    !appliedCoupon && subtotal > 0 && offerApplyMode === 'AUTO'
      ? getNextOfferHint(offers, cart, subtotal, todayDayCode, menuItemsById)
      : null;

  // Delivery Fee Calculation
  let deliveryCharge = 0;
  if (orderMode === 'DELIVERY') {
    if (subtotal >= settings.freeDeliveryThreshold) {
      deliveryCharge = 0;
    } else {
      deliveryCharge = settings.deliveryFee;
    }
  }

  const totalAmount = Math.max(0, subtotal - discountAmount + deliveryCharge);
  const isUpiEnabled = Boolean(String(settings.upiId || '').trim());

  // Apply Coupon Action (only active when Settings offer_mode = MANUAL)
  const applyCoupon = (codeStr) => {
    setCouponError('');
    if (offerApplyMode !== 'MANUAL') {
      setCouponError('Offers apply automatically. Manual promo codes are disabled.');
      return false;
    }
    const code = codeStr.trim().toUpperCase();
    const offer = offers.find((o) => o.code === code && o.isActive);

    if (!offer) {
      setCouponError('Invalid coupon code.');
      return false;
    }

    if (!isOfferActiveToday(offer, todayDayCode)) {
      setCouponError(`${code} is only valid on scheduled day(s).`);
      return false;
    }

    if (computeOfferDiscount(offer, cart, subtotal, todayDayCode, menuItemsById) <= 0) {
      setCouponError(
        `Add qualifying items (${formatOfferShortBadge(offer)}) or min ₹${offer.minOrder || 0} for ${code}.`
      );
      return false;
    }

    setIsManualCoupon(true);
    setAutoOfferDismissed(false);
    setAppliedCoupon(offer);
    return true;
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
    setIsManualCoupon(false);
    setAutoOfferDismissed(true);
    setCouponError('');
  };

  // Check geofence distance for delivery
  const verifyDeliveryDistance = (lat, lng) => {
    const dist = calculateDistanceKm(settings.lat, settings.lng, lat, lng);
    setCustomerLocation({ lat, lng, distanceKm: dist });
    return dist <= settings.maxDeliveryRadiusKm;
  };

  // Tracked Order ID for Customer Live Tracking
  const [trackedOrderId, setTrackedOrderId] = useState(() => {
    try {
      return localStorage.getItem('cafe7_last_order_id') || '';
    } catch {
      return '';
    }
  });

  // Add new order locally & persist in dedicated client-side safe-zone cache
  const recordOrder = (orderData) => {
    setOrders((prev) => [orderData, ...prev]);
    if (orderData && orderData.id) {
      setClientOrders((prev) => {
        const filtered = prev.filter(
          (o) => String(o.id || '').toUpperCase() !== String(orderData.id).toUpperCase()
        );
        return [orderData, ...filtered].slice(0, 20);
      });
      setTrackedOrderId(orderData.id);
      try {
        localStorage.setItem('cafe7_last_order_id', orderData.id);
      } catch {
        // Ignore storage quota errors
      }
    }
  };

  // Batch check status of multiple recent orders in 1 request (called on demand or on Cart open)
  const fetchTrackOrdersBatch = useCallback(async (rawOrderIds) => {
    const cleanIds = (Array.isArray(rawOrderIds) ? rawOrderIds : [])
      .map((id) => String(id || '').trim().toUpperCase())
      .filter(Boolean);
    if (cleanIds.length === 0) return { found: false, orders: [] };

    const url = (settings.googleSheetUrl || '').trim();
    if (!url || !url.startsWith('http')) {
      return { found: false, fromCache: true };
    }

    try {
      const sep = url.includes('?') ? '&' : '?';
      const response = await fetch(
        `${url}${sep}mode=track&orderIds=${encodeURIComponent(cleanIds.join(','))}&_ts=${Date.now()}`
      );
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();

      const returned = Array.isArray(data.orders)
        ? data.orders
        : data.order
          ? [data.order]
          : null;

      // Old deployed Apps Script returns storefront payload without orders/order; sync local fallback cleanly
      if (!returned) {
        mergeStatusesIntoClientOrders(ordersRef.current);
        if (data.status === 'not_found') return { found: false, orders: [] };
        return { found: false, fromCache: true };
      }

      mergeStatusesIntoClientOrders(returned);
      return { found: returned.length > 0, orders: returned, fromSheet: true };
    } catch {
      mergeStatusesIntoClientOrders(ordersRef.current);
      return { found: false, fromCache: true };
    }
  }, [settings.googleSheetUrl, mergeStatusesIntoClientOrders]);
  const fetchTrackOrder = useCallback(async (rawOrderId) => {
    const cleanId = String(rawOrderId || '').trim().toUpperCase();
    if (!cleanId) return { found: false, error: 'Order ID is missing.' };

    const clientMatch = clientOrdersRef.current.find(
      (o) => String(o.id || '').trim().toUpperCase() === cleanId
    );
    const adminListMatch = ordersRef.current.find(
      (o) => String(o.id || '').trim().toUpperCase() === cleanId
    );
    // Merge both so items/receipt come from clientMatch while any same-browser /admin status update is reflected
    const localMatch =
      clientMatch || adminListMatch
        ? { ...(clientMatch || {}), ...(adminListMatch || {}), items: clientMatch?.items || adminListMatch?.items }
        : null;

    const url = (settings.googleSheetUrl || '').trim();

    const syncClientCache = (orderObj) => {
      setClientOrders((prev) => {
        const idx = prev.findIndex((o) => String(o.id || '').trim().toUpperCase() === cleanId);
        if (idx >= 0) {
          const existing = prev[idx];
          if (
            existing.orderStatus === orderObj.orderStatus &&
            existing.paymentStatus === orderObj.paymentStatus
          ) {
            return prev;
          }
          return prev.map((o, i) => (i === idx ? orderObj : o));
        }
        return [orderObj, ...prev].slice(0, 20);
      });
    };

    if (!url || !url.startsWith('http')) {
      if (localMatch) {
        syncClientCache(localMatch);
        return { found: true, order: localMatch, fromCache: true };
      }
      return { found: false, error: `No order found with ID ${cleanId}.` };
    }

    try {
      const sep = url.includes('?') ? '&' : '?';
      const response = await fetch(`${url}${sep}mode=track&orderId=${encodeURIComponent(cleanId)}&_ts=${Date.now()}`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();

      if (data.status === 'success' && data.order) {
        const merged = {
          ...(localMatch || {}),
          ...data.order,
          orderStatus: String(data.order.orderStatus || 'NEW').trim().toUpperCase(),
          paymentStatus: String(data.order.paymentStatus || 'PAID_VERIFY_COUNTER').trim().toUpperCase(),
        };
        syncClientCache(merged);
        setOrders((prev) => {
          const idx = prev.findIndex((o) => String(o.id).toUpperCase() === cleanId);
          if (idx >= 0) {
            const ex = prev[idx];
            if (ex.orderStatus === merged.orderStatus && ex.paymentStatus === merged.paymentStatus) {
              return prev;
            }
            return prev.map((o, i) => (i === idx ? merged : o));
          }
          return [merged, ...prev];
        });
        return { found: true, order: merged, fromSheet: true };
      }

      if (data.status === 'not_found') {
        if (localMatch) {
          syncClientCache(localMatch);
          return { found: true, order: localMatch, fromCache: true };
        }
        return { found: false, error: `Order ${cleanId} not found.` };
      }

      // Older Apps Script without mode=track returns public store payload
      if (localMatch) {
        syncClientCache(localMatch);
        return { found: true, order: localMatch, fromCache: true, needsRedeploy: true };
      }
      return { found: false, needsRedeploy: true, error: 'Live remote tracking requires Apps Script update.' };
    } catch {
      if (localMatch) {
        syncClientCache(localMatch);
        return { found: true, order: localMatch, fromCache: true };
      }
      return { found: false, error: 'Unable to check order status right now.' };
    }
  }, [settings.googleSheetUrl]);

  // Submit order to live Google Sheet Backend
  const submitOrderToSheet = async (orderData) => {
    const url = settings.googleSheetUrl;
    if (!url || !url.startsWith('http')) {
      console.warn('No Google Sheet URL configured for order dispatch.');
      return { success: false, error: 'No Google Sheet URL configured' };
    }

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8',
        },
        body: JSON.stringify(orderData),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const result = await response.json();
      return { success: true, result };
    } catch (err) {
      console.error('Failed to submit order to Google Sheet:', err);
      return { success: false, error: err.message };
    }
  };

  // Shared order builder + dispatcher used by both direct counter checkout and UPI payment modal
  const placeCustomerOrder = async ({
    orderId: customOrderId,
    paymentStatus = isUpiEnabled ? 'PAID_VERIFY_COUNTER' : 'PAYMENT_PENDING_UNPAID',
    upiUtr = isUpiEnabled ? 'UPI_DIRECT' : 'PAY_LATER',
  } = {}) => {
    const id = customOrderId || `C7-${Math.floor(1000 + Math.random() * 9000)}`;
    const itemsSummary = cart
      .map((i) => `${i.quantity}x ${i.name} (₹${i.price * i.quantity})`)
      .join(', ');

    const newOrder = {
      id,
      timestamp: new Date().toISOString(),
      orderType: orderMode,
      tableOrAddress:
        orderMode === 'DINE_IN'
          ? `Table ${tableNumber || 'Dine-In'}`
          : orderMode === 'DELIVERY'
            ? (deliveryAddress || 'Amb Local Delivery')
            : 'Counter Takeaway',
      customerName: customerInfo.name || 'Cafe Customer',
      customerPhone: customerInfo.phone || 'N/A',
      items: cart,
      itemsSummary,
      subtotal,
      discountAmount,
      deliveryCharge,
      totalAmount,
      couponApplied: appliedCoupon?.code || 'NONE',
      upiUtr,
      paymentStatus,
      orderStatus: 'NEW',
    };

    recordOrder(newOrder);
    try {
      await submitOrderToSheet(newOrder);
    } catch (err) {
      console.warn('Google Sheet live dispatch error, order preserved locally:', err);
    }
    clearCart();
    return newOrder;
  };

  // Shared helper for authenticated admin updates to Google Sheet
  const postAdminAction = async (payload) => {
    const url = settings.googleSheetUrl;
    if (!url || !url.startsWith('http')) return { success: false };
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload),
      });
      if (!response.ok) return { success: false };
      return await response.json();
    } catch (err) {
      console.warn('Admin Sheet sync error:', err);
      return { success: false };
    }
  };

  // Protect in-flight / just-committed admin actions so a concurrent poll never reverts selected state
  const pendingOrderPatchesRef = useRef(new Map());
  const pendingStoreOverrideRef = useRef(null);

  // Continuous live order fetcher for password-protected /admin terminal
  const fetchAdminOrders = useCallback(async (adminPass) => {
    const url = (settings.googleSheetUrl || '').trim();
    const pass = String(adminPass || '');
    if (!url || !url.startsWith('http')) {
      return pass === 'cafe7admin'
        ? { success: true, needsRedeploy: true }
        : { success: false, unauthorized: true };
    }

    try {
      const sep = url.includes('?') ? '&' : '?';
      const response = await fetch(`${url}${sep}mode=admin&pass=${encodeURIComponent(pass)}&_ts=${Date.now()}`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();

      if (data.status === 'unauthorized') {
        return { success: false, unauthorized: true };
      }

      // If Apps Script is older version (doesn't return orders array), fall back cleanly to local auth + local orders
      if (!Array.isArray(data.orders)) {
        if (pass !== 'cafe7admin') {
          return { success: false, unauthorized: true };
        }
        return { success: true, needsRedeploy: true };
      }

      const nowMs = Date.now();
      const pendingMap = pendingOrderPatchesRef.current;

      const sheetOrders = data.orders
        .filter((row) => row && (row.order_id || row.id))
        .map((row) => {
          const orderId = String(row.order_id || row.id);
          const pending = pendingMap.get(orderId);
          const hasValidPending = pending && pending.expiresAt > nowMs;
          if (pending && !hasValidPending) {
            pendingMap.delete(orderId);
          }

          return {
            id: orderId,
            timestamp: row.timestamp || new Date().toISOString(),
            orderType: String(row.order_type || row.orderType || 'TAKEAWAY'),
            tableOrAddress: String(row.table_or_address || row.tableOrAddress || 'Counter'),
            customerName: String(row.customer_name || row.customerName || 'Customer'),
            customerPhone: String(row.customer_phone || row.customerPhone || 'N/A'),
            itemsSummary: String(row.items_summary || row.itemsSummary || ''),
            subtotal: Number(row.subtotal) || 0,
            discountAmount: Number(row.discount_amount) || 0,
            deliveryCharge: Number(row.delivery_fee) || 0,
            totalAmount: Number(row.total_amount) || 0,
            upiUtr: String(row.upi_utr || row.upiUtr || 'MISSING'),
            paymentStatus:
              hasValidPending && pending.paymentStatus
                ? pending.paymentStatus
                : String(row.payment_status || row.paymentStatus || 'PAID_VERIFY_UTR').trim().toUpperCase(),
            orderStatus:
              hasValidPending && pending.orderStatus
                ? pending.orderStatus
                : String(row.order_status || row.orderStatus || 'NEW').trim().toUpperCase(),
          };
        });

      setOrders(sheetOrders);
      mergeStatusesIntoClientOrders(sheetOrders);

      const storeOverride = pendingStoreOverrideRef.current;
      const storeOverrideActive = storeOverride && storeOverride.expiresAt > nowMs;
      if (storeOverride && !storeOverrideActive) {
        pendingStoreOverrideRef.current = null;
      }

      if (!storeOverrideActive && data.settings && data.settings.is_store_open !== undefined) {
        setSettings((prev) => ({
          ...prev,
          isStoreOpen: parseSheetBool(data.settings.is_store_open, true),
        }));
      }

      setFcmConfig(data.fcmConfig || null);
      setFcmServerReady(Boolean(data.fcmServerReady));

      return { success: true, fromSheet: true, count: sheetOrders.length };
    } catch (err) {
      console.warn('Admin live poll error:', err);
      return { success: false, error: err.message };
    }
  }, [settings.googleSheetUrl]);

  // Update order status (for kitchen dashboard + client cache + Google Sheet sync)
  const updateOrderStatus = async (orderId, newStatus, adminPass, extraPaymentStatus) => {
    const existing = pendingOrderPatchesRef.current.get(orderId) || {};
    pendingOrderPatchesRef.current.set(orderId, {
      ...existing,
      orderStatus: newStatus,
      ...(extraPaymentStatus ? { paymentStatus: extraPaymentStatus } : {}),
      expiresAt: Date.now() + 20000,
    });

    const patch = (ord) =>
      ord.id === orderId
        ? {
          ...ord,
          orderStatus: newStatus,
          ...(extraPaymentStatus ? { paymentStatus: extraPaymentStatus } : {}),
        }
        : ord;

    setOrders((prev) => prev.map(patch));
    setClientOrders((prev) => prev.map(patch));
    if (adminPass) {
      await postAdminAction({
        action: 'UPDATE_ORDER_STATUS',
        orderId,
        orderStatus: newStatus,
        ...(extraPaymentStatus ? { paymentStatus: extraPaymentStatus } : {}),
        adminPass,
      });
      const current = pendingOrderPatchesRef.current.get(orderId);
      if (current && current.orderStatus === newStatus) {
        pendingOrderPatchesRef.current.set(orderId, { ...current, expiresAt: Date.now() + 4000 });
      }
    }
  };

  // Mark payment verified / flagged in counter + client cache + Google Sheet
  const updatePaymentStatus = async (orderId, newPaymentStatus, adminPass) => {
    const existing = pendingOrderPatchesRef.current.get(orderId) || {};
    pendingOrderPatchesRef.current.set(orderId, {
      ...existing,
      paymentStatus: newPaymentStatus,
      expiresAt: Date.now() + 20000,
    });

    const patch = (ord) =>
      ord.id === orderId ? { ...ord, paymentStatus: newPaymentStatus } : ord;

    setOrders((prev) => prev.map(patch));
    setClientOrders((prev) => prev.map(patch));
    if (adminPass) {
      await postAdminAction({ action: 'UPDATE_PAYMENT_STATUS', orderId, paymentStatus: newPaymentStatus, adminPass });
      const current = pendingOrderPatchesRef.current.get(orderId);
      if (current && current.paymentStatus === newPaymentStatus) {
        pendingOrderPatchesRef.current.set(orderId, { ...current, expiresAt: Date.now() + 4000 });
      }
    }
  };

  // Toggle store OPEN / CLOSED locally + in Google Sheet
  const toggleStoreOpenRemote = async (nextOpen, adminPass) => {
    pendingStoreOverrideRef.current = { isStoreOpen: nextOpen, expiresAt: Date.now() + 20000 };
    setSettings((prev) => ({ ...prev, isStoreOpen: nextOpen }));
    if (adminPass) {
      await postAdminAction({ action: 'TOGGLE_STORE', isStoreOpen: nextOpen, adminPass });
      if (pendingStoreOverrideRef.current?.isStoreOpen === nextOpen) {
        pendingStoreOverrideRef.current = { isStoreOpen: nextOpen, expiresAt: Date.now() + 4000 };
      }
    }
  };

  // Register Admin PWA Web Push token in Google Sheet Settings so new orders notify closed phones
  const saveAdminPushToken = async (fcmToken, adminPass) => {
    if (!fcmToken || !adminPass) return { success: false };
    const res = await postAdminAction({ action: 'SAVE_ADMIN_PUSH_TOKEN', fcmToken, adminPass });
    return { ...res, success: res?.status === 'success' || Boolean(res?.success) };
  };

  return (
    <CafeContext.Provider
      value={{
        settings,
        setSettings,
        menuItems,
        setMenuItems,
        categories,
        offers,
        setOffers,
        banners,
        setBanners,
        syncWithGoogleSheet,
        isInitialLoading,
        isSyncingSheet,
        sheetSyncError,
        lastSyncedTime,
        isStoreOpen,
        tableNumber,
        orderMode,
        setOrderMode,
        cart,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        subtotal,
        discountAmount,
        deliveryCharge,
        totalAmount,
        isUpiEnabled,
        placeCustomerOrder,
        appliedCoupon,
        isAutoAppliedOffer,
        nextOfferHint,
        offerApplyMode,
        todayDayCode,
        applyCoupon,
        removeCoupon,
        couponError,
        customerLocation,
        verifyDeliveryDistance,
        deliveryAddress,
        setDeliveryAddress,
        customerInfo,
        setCustomerInfo,
        orders,
        clientOrders,
        recordOrder,
        restoreOrderToCart,
        trackedOrderId,
        setTrackedOrderId,
        fetchTrackOrder,
        fetchTrackOrdersBatch,
        submitOrderToSheet,
        fetchAdminOrders,
        updateOrderStatus,
        updatePaymentStatus,
        toggleStoreOpenRemote,
        fcmConfig,
        fcmServerReady,
        saveAdminPushToken,
      }}
    >
      {children}
    </CafeContext.Provider>
  );
}

export function useCafe() {
  const context = useContext(CafeContext);
  if (!context) {
    throw new Error('useCafe must be used within a CafeProvider');
  }
  return context;
}
