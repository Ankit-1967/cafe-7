export const CATEGORY_DISPLAY_META = {
  pizza: {
    label: 'Artisan Stone Pizza',
    fallbackImg: './images/3d_pizza_real.jpg',
    prepTime: '15-18 mins',
    calories: '620 kcal',
    highlight: 'Hand-Stretched Stone Crust',
  },
  burgers: {
    label: 'Gourmet Burgers',
    fallbackImg: './images/3d_burger_real.jpg',
    prepTime: '12-14 mins',
    calories: '520 kcal',
    highlight: 'Toasted Brioche & Signature Sauce',
  },
  coffee: {
    label: 'Artisan Specialty Coffee',
    fallbackImg: './images/3d_coffee_real.jpg',
    prepTime: '5-7 mins',
    calories: '185 kcal',
    highlight: 'Fresh Roasted Espresso Brew',
  },
  shakes: {
    label: 'Signature Coolers & Shakes',
    fallbackImg: './images/3d_shake_real.jpg',
    prepTime: '6-8 mins',
    calories: '420 kcal',
    highlight: 'Thick Creamy Blended Serve',
  },
  beverages: {
    label: 'Coolers & Beverages',
    fallbackImg: './images/3d_shake_real.jpg',
    prepTime: '5-7 mins',
    calories: '160 kcal',
    highlight: 'Chilled Fresh Craft',
  },
  combos: {
    label: 'Cafe 7 Feast Combos',
    fallbackImg: './images/banner_offer_feast_hd.jpg',
    prepTime: '14-18 mins',
    calories: '750 kcal',
    highlight: 'Curated Value Combo',
  },
  default: {
    label: 'Cafe Seven Special',
    fallbackImg: './images/3d_burger_real.jpg',
    prepTime: '10-15 mins',
    calories: '420 kcal',
    highlight: 'Freshly Prepared on Order',
  },
};

/**
 * Normalizes numeric calorie strings ("240") to "240 kcal".
 */
export function formatKcalText(rawPart) {
  const cleaned = String(rawPart || '').trim();
  if (!cleaned) return '';
  return /^\d+$/.test(cleaned) ? `${cleaned} kcal` : cleaned;
}

/**
 * Resolves per-variant Energy (kcal) from Sheet "240/420" or scales single/default kcal cleanly.
 */
export function resolveVariantEnergy(caloriesValue, variants, selectedIdx = 0) {
  const raw = String(caloriesValue || '').trim();
  const hasVariants = Array.isArray(variants) && variants.length > 0;

  if (raw.includes('/')) {
    const parts = raw
      .split('/')
      .map(formatKcalText)
      .filter(Boolean);
    if (parts.length > 0) {
      if (!hasVariants) return parts[0];
      return parts[Math.min(selectedIdx, parts.length - 1)] || parts[0];
    }
  }

  const singleText = formatKcalText(raw);
  if (!hasVariants) return singleText;

  const baseMatch = singleText.match(/\d+/);
  if (!baseMatch) return singleText;
  const baseNum = Number(baseMatch[0]);
  if (!Number.isFinite(baseNum) || baseNum <= 0) return singleText;

  const round10 = (n) => Math.max(50, Math.round(n / 10) * 10);
  if (variants.length === 2) {
    return selectedIdx === 0 ? `${round10(baseNum * 0.6)} kcal` : `${baseNum} kcal`;
  }
  if (variants.length >= 3) {
    if (selectedIdx === 0) return `${round10(baseNum * 0.7)} kcal`;
    if (selectedIdx === 1) return `${baseNum} kcal`;
    return `${round10(baseNum * 1.35)} kcal`;
  }
  return singleText;
}

/**
 * Resolves display metadata (category label, fallback image, prepTime, calories, quality, highlight).
 */
export function getItemDisplayMeta(item) {
  const catKey = String(item?.category || '').toLowerCase();
  const meta = CATEGORY_DISPLAY_META[catKey] || CATEGORY_DISPLAY_META.default;
  return {
    categoryLabel: meta.label,
    fallbackImg: meta.fallbackImg,
    prepTime: String(item?.prepTime || '').trim() || meta.prepTime,
    calories: String(item?.calories || '').trim() || meta.calories,
    quality: String(item?.quality || '').trim() || 'Artisan Fresh',
    highlight: String(item?.highlight || '').trim() || meta.highlight,
  };
}
