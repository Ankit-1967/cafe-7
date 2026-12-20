/**
 * Calculate great-circle distance between two points in km using Haversine formula
 */
export function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371; // Earth's radius in kilometers
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10; // Return rounded to 1 decimal place
}

function toRad(degrees) {
  return degrees * (Math.PI / 180);
}

/**
 * Robust minute parser supporting ISO date strings from Google Sheets, 24h & 12h formats
 */
export function parseMinutesFromTime(val, defaultMinutes = 570) {
  if (!val) return defaultMinutes;
  val = String(val).trim();

  // If serialized as ISO string from Google Sheets date (e.g., 1899-12-30T04:08:50.000Z)
  if (val.includes('1899') || val.includes('T')) {
    const d = new Date(val);
    if (!isNaN(d.getTime())) {
      return d.getHours() * 60 + d.getMinutes();
    }
  }

  // Support clean 12h (9:30 AM, 9:30 PM)
  const match12 = val.match(/^(\d{1,2})[:.](\d{2})\s*([AP]M)$/i);
  if (match12) {
    let hours = parseInt(match12[1], 10);
    const mins = parseInt(match12[2], 10);
    const ampm = match12[3].toUpperCase();
    if (ampm === 'PM' && hours < 12) hours += 12;
    if (ampm === 'AM' && hours === 12) hours = 0;
    return hours * 60 + mins;
  }

  // Support 24h (09:30, 21:30)
  const match24 = val.match(/^(\d{1,2})[:.](\d{2})$/);
  if (match24) {
    const hours = parseInt(match24[1], 10);
    const mins = parseInt(match24[2], 10);
    return hours * 60 + mins;
  }

  return defaultMinutes;
}

/**
 * Format cafe timings cleanly for human display (e.g. "9:30 AM" or "9:30 PM")
 */
export function formatCafeTimeDisplay(val, fallback = "9:30 AM") {
  if (!val) return fallback;
  val = String(val).trim();

  // 1. If it's already a clean 12h format like "9:30 AM" or "9:30 PM"
  const clean12Match = val.match(/^(\d{1,2})[:.](\d{2})\s*([AP]M)$/i);
  if (clean12Match) {
    return `${clean12Match[1]}:${clean12Match[2]} ${clean12Match[3].toUpperCase()}`;
  }

  // 2. Google Sheets ISO Date quirk (1899-12-30T... or any Date object serialization)
  if (val.includes('1899') || val.includes('T')) {
    const d = new Date(val);
    if (!isNaN(d.getTime())) {
      const h = d.getHours();
      const m = d.getMinutes();
      const ampm = h >= 12 ? 'PM' : 'AM';
      const h12 = h % 12 || 12;
      return `${h12}:${String(m).padStart(2, '0')} ${ampm}`;
    }
  }

  // 3. Support 24h time like "09:30" or "21:30"
  const match24 = val.match(/^(\d{1,2})[:.](\d{2})$/);
  if (match24) {
    const hours = parseInt(match24[1], 10);
    const mins = match24[2];
    const ampm = hours >= 12 ? 'PM' : 'AM';
    const h12 = hours % 12 || 12;
    return `${h12}:${mins} ${ampm}`;
  }

  return fallback;
}

/**
 * Checks if current time is within open and close hours
 */
export function isCafeCurrentlyOpen(openTimeStr = "09:30", closeTimeStr = "21:30", overrideOpen = true) {
  if (overrideOpen === false || overrideOpen === 'false') return false;

  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  const openMinutes = parseMinutesFromTime(openTimeStr, 9 * 60 + 30); // 9:30 AM (570)
  const closeMinutes = parseMinutesFromTime(closeTimeStr, 21 * 60 + 30); // 9:30 PM (1290)

  if (closeMinutes > openMinutes) {
    return currentMinutes >= openMinutes && currentMinutes <= closeMinutes;
  }

  // Handles overnight shifts (e.g. 18:00 to 02:00)
  return currentMinutes >= openMinutes || currentMinutes <= closeMinutes;
}

/**
 * Normalize Indian WhatsApp phone number to digits with country code (e.g. 919805505619)
 */
export function normalizeWhatsAppPhone(phone, fallback = '919805505619') {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return fallback;
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export const DEVELOPER_WHATSAPP_URL =
  `https://wa.me/919736456873?text=${encodeURIComponent(
    'Hi Ankit Thakur! I checked out the Cafe 7 website you developed and would like to connect with you regarding a website/project.'
  )}`;

/**
 * Parse spreadsheet boolean values ("TRUE", "FALSE", true, false, 1, 0)
 */
export function parseSheetBool(val, defaultVal = true) {
  if (val === undefined || val === null || val === '') return defaultVal;
  if (typeof val === 'boolean') return val;
  const s = String(val).trim().toLowerCase();
  if (['true', 'yes', '1', 'y'].includes(s)) return true;
  if (['false', 'no', '0', 'n'].includes(s)) return false;
  return defaultVal;
}

const CATEGORY_ALIASES = {
  'combo offers': 'combos',
  'combo offer': 'combos',
  combo: 'combos',
  combos: 'combos',
  sandwich: 'sandwiches',
  sandwiches: 'sandwiches',
  'sandwiches & wraps': 'sandwiches',
  'tandoori chaap': 'chaap',
  chaap: 'chaap',
  'coffee/tea': 'coffee',
  'coffee / tea': 'coffee',
  'coffee & tea': 'coffee',
  'artisan coffee': 'coffee',
  coffee: 'coffee',
  tea: 'coffee',
  'snacks & momos': 'snacks',
  snacks: 'snacks',
  momos: 'snacks',
  chinese: 'snacks',
  burger: 'burgers',
  burgers: 'burgers',
  'stone pizza': 'pizza',
  pizza: 'pizza',
  shake: 'shakes',
  shakes: 'shakes',
  'shakes & coolers': 'shakes',
  beverage: 'beverages',
  beverages: 'beverages',
  noodle: 'noodles',
  noodles: 'noodles',
  pasta: 'pasta',
  maggi: 'maggi',
  prantha: 'prantha',
  paratha: 'prantha',
};

/**
 * Normalize sheet category names (e.g. "combo offers" -> "combos", "coffee/tea" -> "coffee")
 */
export function normalizeCategoryId(cat) {
  const key = String(cat || 'snacks').trim().toLowerCase();
  return CATEGORY_ALIASES[key] || key;
}

/**
 * Resolve local public asset paths safely across root ('/') and subpath deployments (e.g. GitHub Pages)
 */
export function resolveAssetUrl(url) {
  if (!url || typeof url !== 'string') return url;
  const trimmed = url.trim();
  if (/^(https?:\/\/|data:|blob:|\.?\/)/i.test(trimmed)) {
    // Convert leading single-slash local path "/images/..." to "./images/..."
    if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
      const base = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL) || './';
      const normalizedBase = base.endsWith('/') ? base : `${base}/`;
      return `${normalizedBase}${trimmed.slice(1)}`;
    }
    return trimmed;
  }
  return trimmed;
}

/**
 * Normalize image URLs including Google Drive direct-view links
 */
export function normalizeImageUrl(url, fallback = './images/banner_cloud_ceiling_hd.jpg') {
  const safeFallback = resolveAssetUrl(fallback);
  if (!url || typeof url !== 'string' || !url.trim()) return safeFallback;
  url = url.trim();

  // Reject placeholder text like "[Add image URL]"
  if (!/^(https?:\/\/|\/|\.\/|data:image\/)/i.test(url)) {
    return safeFallback;
  }

  // Convert Google Drive sharing links to direct image source
  const driveMatch = url.match(/\/d\/([a-zA-Z0-9_-]+)/) || url.match(/id=([a-zA-Z0-9_-]+)/);
  if (driveMatch && (url.includes('drive.google.com') || url.includes('docs.google.com'))) {
    return `https://drive.google.com/uc?export=view&id=${driveMatch[1]}`;
  }

  // Automatically resize & compress raw Unsplash menu URLs to fast 480px WebP/AVIF thumbnails
  if (url.includes('images.unsplash.com/photo-')) {
    const base = url.split('?')[0];
    return `${base}?auto=format&fit=crop&w=480&q=75`;
  }

  return resolveAssetUrl(url);
}

/**
 * Parse menu price string (single "80", Half/Full "50/80", or S/M/L "180/340/499")
 * into { price: number, variants: Array<{ label: string, price: number }> | null }
 */
export function parseMenuPriceAndVariants(rawPrice, explicitVariants = null) {
  if (Array.isArray(explicitVariants) && explicitVariants.length > 0) {
    return {
      price: Number(explicitVariants[0].price) || Number(rawPrice) || 0,
      variants: explicitVariants.map((v) => ({
        label: String(v.label),
        price: Number(v.price) || 0,
      })),
    };
  }

  if (typeof rawPrice === 'string' && rawPrice.includes('/')) {
    const parts = rawPrice
      .split('/')
      .map((p) => Number(p.replace(/[^\d.]/g, '')))
      .filter((n) => !isNaN(n) && n > 0);

    if (parts.length === 2) {
      return {
        price: parts[0],
        variants: [
          { label: 'Half', price: parts[0] },
          { label: 'Full', price: parts[1] },
        ],
      };
    }

    if (parts.length === 3) {
      return {
        price: parts[0],
        variants: [
          { label: 'Small', price: parts[0] },
          { label: 'Medium', price: parts[1] },
          { label: 'Large', price: parts[2] },
        ],
      };
    }
  }

  const single = Number(String(rawPrice ?? '').replace(/[^\d.]/g, ''));
  return {
    price: !isNaN(single) && single > 0 ? single : 50,
    variants: null,
  };
}
