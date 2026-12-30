import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useCafe } from '../context/CafeContext';
import { resolveAssetUrl } from '../utils/geoUtils';
import { getItemDisplayMeta, resolveVariantEnergy } from '../utils/itemMetaUtils';
import {
  X,
  Clock,
  Flame,
  Check,
  Utensils,
  Plus,
  Minus
} from 'lucide-react';

export default function ItemDetailsModal({ item, initialVariantIdx = 0, onClose }) {
  const { cart, addToCart, updateQuantity, isStoreOpen } = useCafe();
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(initialVariantIdx);

  useEffect(() => {
    setSelectedVariantIdx(initialVariantIdx || 0);
  }, [item?.id, initialVariantIdx]);

  // Lock background page scroll cleanly on desktop, Android & iOS while popup is open
  useEffect(() => {
    if (!item) return;

    const scrollY = window.scrollY || window.pageYOffset || 0;
    const prevBodyStyle = {
      overflow: document.body.style.overflow,
      position: document.body.style.position,
      top: document.body.style.top,
      left: document.body.style.left,
      right: document.body.style.right,
      width: document.body.style.width,
      overscrollBehavior: document.body.style.overscrollBehavior,
    };
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevHtmlOverscroll = document.documentElement.style.overscrollBehavior;

    document.documentElement.style.overflow = 'hidden';
    document.documentElement.style.overscrollBehavior = 'none';
    document.body.style.overflow = 'hidden';
    document.body.style.overscrollBehavior = 'none';
    document.body.style.position = 'fixed';
    document.body.style.top = `-${scrollY}px`;
    document.body.style.left = '0';
    document.body.style.right = '0';
    document.body.style.width = '100%';

    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.documentElement.style.overscrollBehavior = prevHtmlOverscroll;
      document.body.style.overflow = prevBodyStyle.overflow;
      document.body.style.overscrollBehavior = prevBodyStyle.overscrollBehavior;
      document.body.style.position = prevBodyStyle.position;
      document.body.style.top = prevBodyStyle.top;
      document.body.style.left = prevBodyStyle.left;
      document.body.style.right = prevBodyStyle.right;
      document.body.style.width = prevBodyStyle.width;
      window.scrollTo({ top: scrollY, behavior: 'instant' });
    };
  }, [item, onClose]);

  if (!item) return null;

  const meta = getItemDisplayMeta(item);
  const hasVariants = Array.isArray(item.variants) && item.variants.length > 0;
  const selectedVariant = hasVariants ? (item.variants[selectedVariantIdx] || item.variants[0]) : null;
  const activePrice = selectedVariant ? selectedVariant.price : item.price;
  const activeCalories = resolveVariantEnergy(meta.calories, item.variants, selectedVariantIdx);
  const activeCartId = selectedVariant ? `${item.id}__${selectedVariant.label}` : item.id;
  const activeCartName = selectedVariant ? `${item.name} (${selectedVariant.label})` : item.name;

  const cartItem = cart.find((i) => i.id === activeCartId);
  const quantity = cartItem ? cartItem.quantity : 0;

  const handleAdd = () => {
    addToCart({
      ...item,
      id: activeCartId,
      name: activeCartName,
      price: activePrice,
    });
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-5 sm:p-6 overflow-hidden overscroll-none"
      role="dialog"
      aria-modal="true"
      aria-labelledby="item-details-title"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-sm touch-none"
        onClick={onClose}
      />

      {/* Centered Product Popup Frame (Close button stays pinned inside frame while body scrolls) */}
      <div className="relative z-10 w-full max-w-md bg-[#120f0d] border border-amber-900/35 rounded-3xl shadow-2xl overflow-hidden max-h-[88dvh] flex flex-col animate-fadeIn">
        {/* Fixed Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close item details"
          className="absolute top-3.5 right-3.5 z-20 p-2 rounded-full bg-black/80 hover:bg-black text-stone-100 hover:text-white border border-white/20 shadow-lg transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto overscroll-contain">
          {/* Product Image */}
          <div className="relative aspect-[16/10] w-full bg-black/50 overflow-hidden">
          <img
            src={resolveAssetUrl(item.image || meta.fallbackImg)}
            alt={item.name}
            onError={(e) => {
              const resolvedFallback = new URL(meta.fallbackImg, window.location.href).href;
              if (e.currentTarget.src !== resolvedFallback) {
                e.currentTarget.src = meta.fallbackImg;
              }
            }}
            className="w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#120f0d] via-transparent to-black/35" />

          {/* Veg & Special Badges */}
          <div className="absolute top-3.5 left-3.5 flex items-center gap-2">
            <div className="bg-black/75 backdrop-blur-md p-1.5 rounded border border-white/15">
              <div className="w-3.5 h-3.5 rounded-[3px] border-[1.5px] border-emerald-500 flex items-center justify-center p-0.5">
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              </div>
            </div>
            {item.isBestseller && (
              <span className="px-2.5 py-0.5 rounded-full bg-gradient-to-r from-amber-500 to-rose-600 text-white text-[10px] font-black uppercase tracking-wider shadow">
                Special
              </span>
            )}
          </div>
        </div>

        {/* Product Body */}
        <div className="p-5 sm:p-6 space-y-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
              {meta.categoryLabel}
            </span>
            <div className="flex items-start justify-between gap-3 mt-0.5">
              <h3 id="item-details-title" className="font-display font-black text-xl text-white leading-tight">
                {item.name}
              </h3>
              <span className="font-display font-black text-xl text-amber-400 whitespace-nowrap">
                ₹{activePrice}
              </span>
            </div>
            {item.description && (
              <p className="text-xs text-stone-300 leading-relaxed mt-1.5">
                {item.description}
              </p>
            )}
          </div>

          {/* Prep Time, Energy (kcal), Quality (wrap pills cleanly instead of squeezing text) */}
          <div className="flex flex-wrap gap-2">
            <div className="flex-auto px-3 py-2.5 rounded-2xl bg-white/[0.04] border border-white/10">
              <span className="text-[10px] text-stone-400 block whitespace-nowrap">Prep Time</span>
              <span className="text-xs font-bold text-white flex items-center gap-1.5 mt-0.5 whitespace-nowrap">
                <Clock className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
                <span>{meta.prepTime}</span>
              </span>
            </div>

            <div className="flex-auto px-3 py-2.5 rounded-2xl bg-white/[0.04] border border-white/10">
              <span className="text-[10px] text-stone-400 block whitespace-nowrap">Energy</span>
              <span className="text-xs font-bold text-white flex items-center gap-1.5 mt-0.5 whitespace-nowrap">
                <Flame className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" />
                <span>{activeCalories}</span>
              </span>
            </div>

            <div className="flex-auto px-3 py-2.5 rounded-2xl bg-white/[0.04] border border-white/10">
              <span className="text-[10px] text-stone-400 block whitespace-nowrap">Quality</span>
              <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5 mt-0.5 whitespace-nowrap">
                <Check className="w-3.5 h-3.5 flex-shrink-0" />
                <span>{meta.quality}</span>
              </span>
            </div>
          </div>

          {/* Chef's Signature Touch */}
          <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-2.5">
            <Utensils className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
            <div className="text-xs leading-snug">
              <span className="font-bold text-white">Chef's Signature Touch: </span>
              <span className="text-stone-300">{meta.highlight}</span>
            </div>
          </div>

          {/* Variant Selector */}
          {hasVariants && (
            <div className="flex flex-wrap gap-2">
              {item.variants.map((v, idx) => (
                <button
                  key={v.label}
                  type="button"
                  onClick={() => setSelectedVariantIdx(idx)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${selectedVariantIdx === idx
                    ? 'bg-amber-500 text-black border-amber-400 shadow-warm-amber'
                    : 'bg-white/5 text-stone-300 border-white/10 hover:border-amber-500/40'
                    }`}
                >
                  {v.label} - ₹{v.price}
                </button>
              ))}
            </div>
          )}

          {/* Add / Quantity Action */}
          <div className="pt-1">
            {quantity > 0 ? (
              <div className="flex items-center justify-between bg-amber-500/15 border border-amber-500/40 rounded-2xl p-2">
                <span className="text-xs font-bold text-amber-300 pl-2">
                  Added in Cart ({selectedVariant ? selectedVariant.label : 'Item'})
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    aria-label={`Decrease quantity of ${activeCartName}`}
                    onClick={() => updateQuantity(activeCartId, -1)}
                    className="w-8 h-8 rounded-xl bg-amber-500 hover:bg-amber-400 text-black flex items-center justify-center transition-colors active:scale-90"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="text-sm font-black w-5 text-center text-white">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    aria-label={`Increase quantity of ${activeCartName}`}
                    onClick={() => updateQuantity(activeCartId, 1)}
                    className="w-8 h-8 rounded-xl bg-amber-500 hover:bg-amber-400 text-black flex items-center justify-center transition-colors active:scale-90"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleAdd}
                disabled={!item.isAvailable || !isStoreOpen}
                className={`w-full py-3.5 rounded-2xl font-black text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] ${item.isAvailable && isStoreOpen
                  ? 'bg-gradient-to-r from-amber-500 via-amber-600 to-rose-600 hover:opacity-95 text-white shadow-warm-amber'
                  : 'bg-white/5 text-stone-500 cursor-not-allowed'
                  }`}
              >
                <Plus className="w-4 h-4" />
                <span>
                  {!item.isAvailable
                    ? 'Sold Out'
                    : !isStoreOpen
                      ? 'Store Resting'
                      : `Add ${selectedVariant ? `${selectedVariant.label} ` : ''}to Order (₹${activePrice})`}
                </span>
              </button>
            )}
          </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
