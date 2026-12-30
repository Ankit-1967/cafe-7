import React, { useState } from 'react';
import { useCafe } from '../context/CafeContext';
import { resolveAssetUrl } from '../utils/geoUtils';
import { CATEGORY_DISPLAY_META } from '../utils/itemMetaUtils';
import { Plus, Minus, Flame, Sparkles, Check } from 'lucide-react';

export default function MenuItemCard({ item, index = 0, onInspectItem }) {
  const { cart, addToCart, updateQuantity, isStoreOpen } = useCafe();
  const hasVariants = Array.isArray(item.variants) && item.variants.length > 0;
  const [selectedIdx, setSelectedIdx] = useState(0);

  const selectedVariant = hasVariants ? (item.variants[selectedIdx] || item.variants[0]) : null;
  const activePrice = selectedVariant ? selectedVariant.price : item.price;
  const activeCartId = selectedVariant ? `${item.id}__${selectedVariant.label}` : item.id;
  const activeCartName = selectedVariant ? `${item.name} (${selectedVariant.label})` : item.name;

  const cartItem = cart.find((i) => i.id === activeCartId);
  const quantity = cartItem ? cartItem.quantity : 0;

  // Total count across all sizes/variants of this card so it remains highlighted even when toggling variants
  const totalCardQuantity = cart.reduce(
    (sum, i) => (i.id === item.id || i.id.startsWith(`${item.id}__`) ? sum + i.quantity : sum),
    0
  );
  const isSelected = totalCardQuantity > 0;

  const fallbackImg = (CATEGORY_DISPLAY_META[item.category] || CATEGORY_DISPLAY_META.default).fallbackImg;

  const handleAdd = () => {
    addToCart({
      ...item,
      id: activeCartId,
      name: activeCartName,
      price: activePrice,
    });
  };

  return (
    <div
      style={{ animationDelay: `${Math.min(index % 16, 11) * 35}ms` }}
      className={`animate-menu-card group relative rounded-xl sm:rounded-2xl overflow-hidden transition-all duration-300 hover:-translate-y-0.5 flex flex-col justify-between border ${isSelected
        ? 'bg-gradient-to-b from-[#261b12] via-[#1d1510] to-[#161210] border-amber-400 ring-1 ring-amber-400/60 shadow-[0_0_24px_rgba(245,158,11,0.22)]'
        : 'bg-[#181412] border-amber-900/20 hover:border-amber-500/40 hover:shadow-xl hover:shadow-amber-500/10'
        }`}
    >
      {/* Top Active Highlight Strip when Selected */}
      {isSelected && (
        <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 z-20" />
      )}

      {/* Item Image with Badges (Tap to open full nutrition & chef details popup) */}
      <div
        role="button"
        tabIndex={0}
        aria-label={`View details for ${item.name}`}
        onClick={() => onInspectItem && onInspectItem(item, selectedIdx)}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && onInspectItem) {
            e.preventDefault();
            onInspectItem(item, selectedIdx);
          }
        }}
        className="relative aspect-[4/3] w-full overflow-hidden bg-black/40 cursor-pointer"
      >
        <img
          src={resolveAssetUrl(item.image || fallbackImg)}
          alt={item.name}
          width={400}
          height={300}
          decoding="async"
          onError={(e) => {
            const resolvedFallback = new URL(fallbackImg, window.location.href).href;
            if (e.currentTarget.src !== resolvedFallback) {
              e.currentTarget.src = fallbackImg;
            }
          }}
          className={`w-full h-full object-cover transition-transform duration-500 ${isSelected ? 'scale-105 brightness-105' : 'group-hover:scale-105'
            }`}
          loading="lazy"
        />
        <div
          className={`absolute inset-0 bg-gradient-to-t ${isSelected ? 'from-[#261b12] via-transparent to-black/25' : 'from-[#181412] via-transparent to-black/30'
            }`}
        />

        {/* Veg Badge */}
        <div className="absolute top-2 left-2 sm:top-3 sm:left-3 bg-black/70 backdrop-blur-md p-1 sm:p-1.5 rounded border border-white/10 flex items-center gap-1">
          <div className="w-3 h-3 sm:w-4 sm:h-4 rounded-[3px] border-[1.5px] sm:border-2 border-emerald-500 flex items-center justify-center p-0.5">
            <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-emerald-500" />
          </div>
        </div>

        {/* Bestseller Badge */}
        {item.isBestseller && (
          <div className="absolute top-2 right-2 sm:top-3 sm:right-3 bg-gradient-to-r from-amber-500 to-rose-600 text-white text-[9px] sm:text-[10px] font-black uppercase tracking-wider px-1.5 sm:px-2 py-0.5 rounded-full flex items-center gap-0.5 sm:gap-1 shadow-md">
            <Flame className="w-2.5 h-2.5 sm:w-3 sm:h-3 fill-white" />
            <span>Special</span>
          </div>
        )}

        {/* Selected / In-Cart Pill Badge */}
        {isSelected && (
          <div className="absolute bottom-2 right-2 sm:bottom-3 sm:right-3 bg-emerald-500 text-black text-[9px] sm:text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full flex items-center gap-1 shadow-lg">
            <Check className="w-2.5 h-2.5 sm:w-3 sm:h-3 stroke-[3]" />
            <span>{totalCardQuantity} Added</span>
          </div>
        )}

        {/* Real 3D Badge */}
        {item.is3D && (
          <div className="absolute bottom-2 left-2 sm:bottom-3 sm:left-3 bg-black/85 backdrop-blur-md px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full border border-amber-500/40 text-[9px] sm:text-[10px] font-extrabold text-amber-300 flex items-center gap-1 shadow-warm-amber">
            <Sparkles className="w-2.5 h-2.5 sm:w-3 sm:h-3 animate-pulse text-amber-400" />
            <span>Real 3D</span>
          </div>
        )}
      </div>

      {/* Item Details */}
      <div className="p-2.5 sm:p-4 flex flex-col flex-grow justify-between">
        <div>
          <div className="flex items-start justify-between gap-1.5 sm:gap-2 mb-1">
            <h3
              className={`font-display font-bold text-xs sm:text-base transition-colors leading-snug line-clamp-2 ${isSelected ? 'text-amber-300' : 'text-stone-100 group-hover:text-amber-400'
                }`}
            >
              {item.name}
            </h3>
            <span className="font-display font-black text-sm sm:text-lg text-amber-400 whitespace-nowrap">
              ₹{activePrice}
            </span>
          </div>

          <p className="text-[10px] sm:text-xs text-stone-400 line-clamp-2 mb-2 sm:mb-3 leading-snug sm:leading-relaxed">
            {item.description}
          </p>

          {/* Portion / Size Variants (Half/Full or Small/Medium/Large) */}
          {hasVariants && (
            <div className="flex flex-wrap items-center gap-1 sm:gap-1.5 mb-2.5 sm:mb-3">
              {item.variants.map((variant, idx) => {
                const isVariantSelected = idx === selectedIdx;
                return (
                  <button
                    key={variant.label}
                    type="button"
                    onClick={() => setSelectedIdx(idx)}
                    className={`px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-md sm:rounded-lg text-[9px] sm:text-[11px] font-bold transition-all border ${isVariantSelected
                      ? 'bg-amber-500/20 border-amber-500 text-amber-300 shadow-sm'
                      : 'bg-black/40 border-white/10 text-stone-400 hover:text-white hover:border-white/25'
                      }`}
                  >
                    {variant.label} - ₹{variant.price}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Action Button */}
        <div className={`pt-2 border-t flex items-center justify-between gap-1.5 ${isSelected ? 'border-amber-500/30' : 'border-white/5'}`}>
          <span className={`text-[10px] sm:text-[11px] truncate font-medium ${isSelected ? 'text-emerald-400 font-bold' : 'text-stone-400'}`}>
            {!item.isAvailable ? (
              'Sold Out'
            ) : isSelected ? (
              <>
                <span className="sm:hidden">In Cart</span>
                <span className="hidden sm:inline">{totalCardQuantity} in Cart</span>
              </>
            ) : (
              <>
                <span className="sm:hidden">Fresh</span>
                <span className="hidden sm:inline">Freshly Prepared</span>
              </>
            )}
          </span>

          {quantity > 0 ? (
            <div className="flex items-center gap-1 sm:gap-2 bg-amber-500/20 border border-amber-400/60 rounded-lg sm:rounded-xl p-0.5 sm:p-1 text-white font-bold flex-shrink-0 shadow-sm">
              <button
                type="button"
                aria-label={`Decrease quantity of ${activeCartName}`}
                onClick={() => updateQuantity(activeCartId, -1)}
                className="w-6 h-6 sm:w-7 sm:h-7 rounded-md sm:rounded-lg bg-amber-500 hover:bg-amber-400 text-black flex items-center justify-center transition-colors active:scale-90"
              >
                <Minus className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              </button>
              <span className="px-0.5 sm:px-1 text-xs sm:text-sm font-black w-4 text-center text-amber-300">
                {quantity}
              </span>
              <button
                type="button"
                aria-label={`Increase quantity of ${activeCartName}`}
                onClick={() => updateQuantity(activeCartId, 1)}
                className="w-6 h-6 sm:w-7 sm:h-7 rounded-md sm:rounded-lg bg-amber-500 hover:bg-amber-400 text-black flex items-center justify-center transition-colors active:scale-90"
              >
                <Plus className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleAdd}
              disabled={!item.isAvailable || !isStoreOpen}
              className={`px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-bold flex items-center gap-1 sm:gap-1.5 transition-all active:scale-95 flex-shrink-0 ${item.isAvailable && isStoreOpen
                ? 'bg-white/10 hover:bg-gradient-to-r hover:from-amber-500 hover:to-rose-600 text-white hover:shadow-warm-amber'
                : 'bg-white/5 text-stone-400 cursor-not-allowed'
                }`}
            >
              <Plus className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              <span>Add</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
