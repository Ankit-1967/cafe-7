import { normalizeCategoryId } from './geoUtils.js';

export const DAY_CODES = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

export const DAY_LABELS = {
  SUN: 'Sunday',
  MON: 'Monday',
  TUE: 'Tuesday',
  WED: 'Wednesday',
  THU: 'Thursday',
  FRI: 'Friday',
  SAT: 'Saturday',
};

const DAY_ALIASES = {
  SUN: 'SUN',
  SUNDAY: 'SUN',
  MON: 'MON',
  MONDAY: 'MON',
  TUE: 'TUE',
  TUES: 'TUE',
  TUESDAY: 'TUE',
  WED: 'WED',
  WEDNESDAY: 'WED',
  THU: 'THU',
  THUR: 'THU',
  THURS: 'THU',
  THURSDAY: 'THU',
  FRI: 'FRI',
  FRIDAY: 'FRI',
  SAT: 'SAT',
  SATURDAY: 'SAT',
};

/**
 * Returns current 3-letter weekday code in India Standard Time (e.g. 'WED', 'SAT').
 */
export function getTodayIstDayCode(date = new Date()) {
  try {
    const short = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kolkata',
      weekday: 'short',
    })
      .format(date)
      .toUpperCase()
      .slice(0, 3);
    if (DAY_CODES.includes(short)) return short;
  } catch {
    // Fallback to local day if Intl timeZone is unavailable
  }
  return DAY_CODES[date.getDay()] || 'SUN';
}

/**
 * Parses Sheet `days` cell ("WED,SAT", "WEEKEND", "ALL", "") into normalized day codes.
 * Empty array means valid every day.
 */
export function parseOfferDays(rawDays) {
  const text = String(rawDays || '').trim().toUpperCase();
  if (!text || text === 'ALL' || text === 'DAILY' || text === 'EVERYDAY') {
    return [];
  }

  const out = [];
  const seen = new Set();
  const addDay = (code) => {
    if (code && !seen.has(code)) {
      seen.add(code);
      out.push(code);
    }
  };

  text.split(/[,/|]+/).forEach((token) => {
    const part = token.trim();
    if (!part) return;
    if (part === 'WEEKEND' || part === 'WEEKENDS') {
      addDay('SAT');
      addDay('SUN');
      return;
    }
    if (part === 'WEEKDAY' || part === 'WEEKDAYS') {
      ['MON', 'TUE', 'WED', 'THU', 'FRI'].forEach(addDay);
      return;
    }
    const mapped = DAY_ALIASES[part] || DAY_ALIASES[part.slice(0, 3)];
    addDay(mapped);
  });

  return out;
}

/**
 * Parses Sheet `categories` cell ("pizza, burgers", "ALL", "") into normalized category IDs.
 * Empty array means valid on all menu categories.
 */
export function parseOfferCategories(rawCats) {
  const text = String(rawCats || '').trim();
  if (!text || text.toUpperCase() === 'ALL') return [];

  const seen = new Set();
  const list = [];
  text.split(/[,/|]+/).forEach((token) => {
    const trimmed = token.trim();
    if (!trimmed || trimmed.toUpperCase() === 'ALL') return;
    const norm = normalizeCategoryId(trimmed);
    if (norm && !seen.has(norm)) {
      seen.add(norm);
      list.push(norm);
    }
  });
  return list;
}

export function normalizeOfferMode(rawMode) {
  return String(rawMode || 'AUTO').trim().toUpperCase() === 'MANUAL' ? 'MANUAL' : 'AUTO';
}

export function isOfferActiveToday(offer, todayCode = getTodayIstDayCode()) {
  if (!offer || offer.isActive === false) return false;
  const days = Array.isArray(offer.days) ? offer.days : parseOfferDays(offer.days);
  return days.length === 0 || days.includes(todayCode);
}

export function isWeekendOffer(offer) {
  const days = Array.isArray(offer?.days) ? offer.days : parseOfferDays(offer?.days);
  return days.includes('SAT') || days.includes('SUN');
}

/**
 * For banners & promo bar: show offers active TODAY plus all upcoming WEEKEND (Sat/Sun) offers.
 * Returns objects tagged with `{ ...offer, isLiveToday, isUpcomingWeekend }`.
 */
export function getBannerVisibleOffers(offersList, todayCode = getTodayIstDayCode()) {
  if (!Array.isArray(offersList)) return [];
  const todayList = [];
  const upcomingWeekendList = [];

  for (const offer of offersList) {
    if (!offer || offer.isActive === false) continue;
    const liveToday = isOfferActiveToday(offer, todayCode);
    if (liveToday) {
      todayList.push({ ...offer, isLiveToday: true, isUpcomingWeekend: false });
    } else if (isWeekendOffer(offer)) {
      upcomingWeekendList.push({ ...offer, isLiveToday: false, isUpcomingWeekend: true });
    }
  }

  return [...todayList, ...upcomingWeekendList];
}

export function formatOfferDaysLabel(offer) {
  const days = Array.isArray(offer?.days) ? offer.days : parseOfferDays(offer?.days);
  if (days.length === 0) return 'Daily';
  return days.map((d) => DAY_LABELS[d]?.slice(0, 3) || d).join(' & ');
}

export function formatOfferCategoriesLabel(offer) {
  const cats = Array.isArray(offer?.categories) ? offer.categories : parseOfferCategories(offer?.categories);
  if (cats.length === 0) return '';
  return cats
    .map((c) => c.replace(/(^|\s)\S/g, (ch) => ch.toUpperCase()))
    .join(', ');
}

export function formatOfferShortBadge(offer) {
  const type = String(offer?.discountType || 'PERCENT').toUpperCase();
  const val = Number(offer?.value) || 0;
  if (type === 'BOGO') return 'BUY 1 GET 1 FREE';
  if (type === 'B2G1') return 'BUY 2 GET 1 FREE';
  if (type === 'B3G1') return 'BUY 3 GET 1 FREE';
  if (type === 'BUY_X_GET_Y' || type === 'FREE_ITEM') return `BUY ${Math.max(1, val)} GET 1 FREE`;
  if (type === 'PERCENT') return `${val}% OFF`;
  return `FLAT ₹${val} OFF`;
}

function getBuyQtyForOffer(offer) {
  const type = String(offer?.discountType || '').toUpperCase();
  if (type === 'BOGO') return 1;
  if (type === 'B2G1') return 2;
  if (type === 'B3G1') return 3;
  if (type === 'BUY_X_GET_Y' || type === 'FREE_ITEM') {
    return Math.max(1, Math.floor(Number(offer?.value) || 3));
  }
  return 0;
}

export function isBuyXGetYOffer(offer) {
  return getBuyQtyForOffer(offer) > 0;
}

function resolveCartItemCategory(item, menuItemsById) {
  if (item?.category) return normalizeCategoryId(item.category);
  const rawId = String(item?.id || '').split('__')[0];
  const matched = menuItemsById?.get(rawId);
  return matched?.category ? normalizeCategoryId(matched.category) : '';
}

export function getEligibleCartMetrics(offer, cart, menuItemsById) {
  const cats = Array.isArray(offer?.categories) ? offer.categories : parseOfferCategories(offer?.categories);
  const hasCategoryFilter = cats.length > 0;
  const catSet = hasCategoryFilter ? new Set(cats) : null;

  let eligibleSubtotal = 0;
  const eligibleUnitPrices = [];

  for (const item of Array.isArray(cart) ? cart : []) {
    if (!item) continue;
    const qty = Math.max(0, Math.floor(Number(item.quantity) || 0));
    const unitPrice = Math.max(0, Number(item.price) || 0);
    if (qty <= 0 || unitPrice <= 0) continue;

    if (hasCategoryFilter) {
      const cat = resolveCartItemCategory(item, menuItemsById);
      if (!cat || !catSet.has(cat)) continue;
    }

    eligibleSubtotal += unitPrice * qty;
    for (let i = 0; i < qty; i++) {
      eligibleUnitPrices.push(unitPrice);
    }
  }

  eligibleUnitPrices.sort((a, b) => a - b);
  return {
    eligibleSubtotal,
    eligibleUnitCount: eligibleUnitPrices.length,
    eligibleUnitPrices,
  };
}

/**
 * Calculates ₹ discount for an offer given today's IST day, cart items & categories.
 */
export function computeOfferDiscount(
  offer,
  cart = [],
  subtotal = 0,
  todayCode = getTodayIstDayCode(),
  menuItemsById = null
) {
  if (!isOfferActiveToday(offer, todayCode) || subtotal <= 0) return 0;

  const { eligibleSubtotal, eligibleUnitPrices } = getEligibleCartMetrics(offer, cart, menuItemsById);
  if (eligibleSubtotal <= 0) return 0;

  const minOrder = Math.max(0, Number(offer?.minOrder) || 0);
  if (minOrder > 0 && eligibleSubtotal < minOrder) return 0;

  const buyQty = getBuyQtyForOffer(offer);
  if (buyQty > 0) {
    const groupSize = buyQty + 1; // e.g. Buy 3 Get 1 Free needs 4 total eligible items
    const freeCount = Math.floor(eligibleUnitPrices.length / groupSize);
    if (freeCount <= 0) return 0;
    let freeSum = 0;
    for (let i = 0; i < freeCount; i++) {
      freeSum += eligibleUnitPrices[i];
    }
    const maxCap = Number(offer?.maxDiscount) > 0 ? Number(offer.maxDiscount) : Infinity;
    return Math.min(eligibleSubtotal, Math.round(freeSum), maxCap);
  }

  const type = String(offer?.discountType || 'PERCENT').toUpperCase();
  const value = Math.max(0, Number(offer?.value) || 0);
  if (type === 'PERCENT') {
    const maxDisc = Number(offer?.maxDiscount) > 0 ? Number(offer.maxDiscount) : Infinity;
    return Math.min(eligibleSubtotal, Math.round((eligibleSubtotal * value) / 100), maxDisc);
  }

  return Math.min(eligibleSubtotal, value);
}

/**
 * Returns the highest-saving offer active TODAY for the current cart.
 */
export function findBestActiveOffer(
  offersList,
  cart = [],
  subtotal = 0,
  todayCode = getTodayIstDayCode(),
  menuItemsById = null
) {
  if (!Array.isArray(offersList) || subtotal <= 0) return null;
  let best = null;
  let bestDiscount = 0;
  for (const offer of offersList) {
    const disc = computeOfferDiscount(offer, cart, subtotal, todayCode, menuItemsById);
    if (disc > bestDiscount) {
      bestDiscount = disc;
      best = offer;
    }
  }
  return best;
}

/**
 * Helpful progress prompt for CartDrawer when no offer is currently unlocked yet.
 */
export function getNextOfferHint(
  offersList,
  cart = [],
  subtotal = 0,
  todayCode = getTodayIstDayCode(),
  menuItemsById = null
) {
  if (!Array.isArray(offersList) || subtotal <= 0) return null;

  const candidates = [];
  for (const offer of offersList) {
    if (!isOfferActiveToday(offer, todayCode)) continue;
    const { eligibleSubtotal, eligibleUnitCount } = getEligibleCartMetrics(offer, cart, menuItemsById);
    const catLabel = formatOfferCategoriesLabel(offer);
    const catSuffix = catLabel ? ` (${catLabel})` : '';
    const buyQty = getBuyQtyForOffer(offer);

    if (buyQty > 0) {
      const groupSize = buyQty + 1;
      const remainder = eligibleUnitCount % groupSize;
      const needed = remainder === 0 ? (eligibleUnitCount === 0 ? groupSize : 0) : groupSize - remainder;
      if (needed > 0 && (eligibleUnitCount > 0 || !catLabel)) {
        candidates.push({
          priority: eligibleUnitCount > 0 ? needed : needed + 100,
          message: `Add ${needed} more${catLabel ? ` ${catLabel}` : ''} item${needed === 1 ? '' : 's'} to get 1 FREE (${offer.title || offer.code})`,
        });
      }
      continue;
    }

    const minOrder = Math.max(0, Number(offer.minOrder) || 0);
    if (minOrder > eligibleSubtotal && (eligibleSubtotal > 0 || !catLabel)) {
      const diff = Math.ceil(minOrder - eligibleSubtotal);
      candidates.push({
        priority: diff,
        message: `Add ₹${diff} more${catSuffix} to unlock ${formatOfferShortBadge(offer)} (${offer.code})`,
      });
    }
  }

  candidates.sort((a, b) => a.priority - b.priority);
  return candidates[0]?.message || null;
}
