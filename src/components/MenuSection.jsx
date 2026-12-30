import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Swiper, SwiperSlide } from 'swiper/react';
import { FreeMode, Autoplay, Mousewheel } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/free-mode';
import { useCafe } from '../context/CafeContext';
import MenuItemCard from './MenuItemCard';
import ItemDetailsModal from './ItemDetailsModal';
import { formatOfferDaysLabel, formatOfferShortBadge, getBannerVisibleOffers } from '../utils/offerUtils';
import { Search, Tag, Sparkles } from 'lucide-react';

export default function MenuSection() {
  const { menuItems, categories, offers, offerApplyMode, todayDayCode } = useCafe();
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [vegOnly, setVegOnly] = useState(false);
  const [showAllItems, setShowAllItems] = useState(false);
  const [inspectedTarget, setInspectedTarget] = useState(null);
  const categorySwiperRef = useRef(null);

  // Only show items that are available (is_available !== FALSE in Google Sheet)
  const availableItems = useMemo(() => {
    return (Array.isArray(menuItems) ? menuItems : []).filter(
      (item) => item && item.isAvailable !== false
    );
  }, [menuItems]);

  // Only show category tabs that have at least 1 available item (+ any custom sheet categories)
  const visibleCategories = useMemo(() => {
    const counts = {};
    for (const item of availableItems) {
      counts[item.category] = (counts[item.category] || 0) + 1;
    }

    const knownIds = new Set(categories.map((c) => c.id));
    const activeKnown = categories.filter(
      (c) => c.id === 'all' || (counts[c.id] || 0) > 0
    );

    const extraCats = Object.keys(counts)
      .filter((id) => !knownIds.has(id))
      .map((id) => ({
        id,
        name: id.replace(/(^|\s)\S/g, (ch) => ch.toUpperCase()),
      }));

    return [...activeKnown, ...extraCats];
  }, [availableItems, categories]);

  // If active category has no available items left, switch back to Full Menu
  useEffect(() => {
    if (
      selectedCategory !== 'all' &&
      !visibleCategories.some((c) => c.id === selectedCategory)
    ) {
      setSelectedCategory('all');
    }
  }, [selectedCategory, visibleCategories]);

  // Filter items
  const filteredItems = availableItems.filter((item) => {
    const matchesCategory =
      selectedCategory === 'all' || item.category === selectedCategory;
    const matchesSearch =
      String(item.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      String(item.description || '').toLowerCase().includes(searchQuery.toLowerCase());
    const matchesVeg = !vegOnly || item.isVeg;

    return matchesCategory && matchesSearch && matchesVeg;
  });

  const activeOffers = getBannerVisibleOffers(offers, todayDayCode);

  return (
    <section id="menu-section" className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      {/* Promo Bar / Offers Carousel (Today's Offers + Upcoming Weekend Offers) */}
      {activeOffers.length > 0 && (
        <div className="mb-8">
          <Swiper
            modules={[FreeMode, Autoplay, Mousewheel]}
            slidesPerView="auto"
            spaceBetween={12}
            freeMode={{ enabled: true, momentum: true }}
            grabCursor={true}
            simulateTouch={true}
            mousewheel={{ enabled: true, forceToAxis: true, releaseOnEdges: true }}
            rewind={true}
            autoplay={activeOffers.length > 1 ? { delay: 4500, disableOnInteraction: true, pauseOnMouseEnter: true } : false}
            className="py-1"
          >
            {activeOffers.map((offer) => {
              const isUnavailable = !offer.isLiveToday;
              return (
                <SwiperSlide key={offer.code} className="!w-auto">
                  <div
                    className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs select-none ${offer.isUpcomingWeekend
                        ? 'bg-purple-500/15 border-purple-400/35'
                        : 'bg-gradient-to-r from-amber-500/15 to-rose-600/15 border-amber-500/30'
                      } ${isUnavailable ? 'text-white' : 'text-stone-200'}`}
                  >
                    <Tag className={`w-3.5 h-3.5 flex-shrink-0 ${isUnavailable ? 'text-white' : 'text-amber-400'}`} />
                    <span className="whitespace-nowrap">
                      {offer.isUpcomingWeekend ? (
                        <>
                          <strong className="text-white font-bold bg-black/40 px-1.5 py-0.5 rounded border border-purple-400/25 mr-1">
                            {formatOfferDaysLabel(offer)} Special
                          </strong>
                          {formatOfferShortBadge(offer)}: {offer.description}
                        </>
                      ) : offerApplyMode === 'AUTO' ? (
                        <>
                          <strong className={`${isUnavailable ? 'text-white' : 'text-amber-300'} font-bold bg-black/40 px-1.5 py-0.5 rounded border border-amber-500/25 mr-1`}>
                            Auto-Applied
                          </strong>
                          {formatOfferShortBadge(offer)}: {offer.description}
                        </>
                      ) : (
                        <>
                          Use code <strong className="text-white font-mono bg-black/40 px-1.5 py-0.5 rounded border border-white/10">{offer.code}</strong>: {offer.description}
                        </>
                      )}
                    </span>
                  </div>
                </SwiperSlide>
              );
            })}
          </Swiper>
        </div>
      )}

      {/* Section Header & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="font-display font-black text-2xl sm:text-3xl text-white tracking-tight flex items-center gap-2">
            Explore Menu <Sparkles className="w-6 h-6 text-amber-400" />
          </h2>
          <p className="text-xs sm:text-sm text-stone-400">
            Fresh ingredients • Handcrafted recipes • Prepared on order
          </p>
        </div>

        {/* Search & Veg toggle */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          <div className="relative flex-grow sm:w-64">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              aria-label="Search menu items"
              placeholder="Search pizza, momos, burger, noodles..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#181412] border border-amber-900/30 rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-stone-400 focus:outline-none focus:border-amber-500 transition-colors"
            />
          </div>

          <button
            type="button"
            aria-pressed={vegOnly}
            onClick={() => setVegOnly(!vegOnly)}
            className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-all whitespace-nowrap ${vegOnly
              ? 'bg-emerald-500/20 border-emerald-500/60 text-emerald-400'
              : 'bg-[#181412] border-amber-900/30 text-stone-400 hover:text-white'
              }`}
          >
            <div className="w-3.5 h-3.5 rounded border border-emerald-500 flex items-center justify-center p-0.5">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            </div>
            Veg Only
          </button>
        </div>
      </div>

      {/* Category Tabs (Swiper FreeMode Drag Slider) */}
      <div className="mb-6">
        <Swiper
          modules={[FreeMode, Mousewheel]}
          slidesPerView="auto"
          spaceBetween={8}
          freeMode={{ enabled: true, momentum: true }}
          grabCursor={true}
          simulateTouch={true}
          mousewheel={{ enabled: true, forceToAxis: true, releaseOnEdges: true }}
          touchStartPreventDefault={false}
          onSwiper={(swiper) => {
            categorySwiperRef.current = swiper;
          }}
          className="py-1"
        >
          {visibleCategories.map((cat, idx) => (
            <SwiperSlide key={cat.id} className="!w-auto">
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory(cat.id);
                  categorySwiperRef.current?.slideTo(Math.max(0, idx - 1));
                }}
                className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${selectedCategory === cat.id
                  ? 'bg-gradient-to-r from-amber-500 via-amber-600 to-rose-600 text-white shadow-warm-amber'
                  : 'bg-[#181412] hover:bg-white/5 text-stone-400 hover:text-white border border-amber-900/20'
                  }`}
              >
                {cat.name}
              </button>
            </SwiperSlide>
          ))}
        </Swiper>
      </div>

      {/* Items Grid: 2 cards per row on mobile, 3 on tablet, 4 on desktop */}
      {filteredItems.length > 0 ? (() => {
        const shouldPaginate = selectedCategory === 'all' && !searchQuery.trim() && !showAllItems;
        const visibleItems = shouldPaginate ? filteredItems.slice(0, 16) : filteredItems;
        const remainingCount = filteredItems.length - visibleItems.length;
        return (
          <>
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-5">
              {visibleItems.map((item, idx) => (
                <MenuItemCard
                  key={`${selectedCategory}-${item.id}`}
                  item={item}
                  index={idx}
                  onInspectItem={(pickedItem, variantIdx) =>
                    setInspectedTarget({ item: pickedItem, initialVariantIdx: variantIdx })
                  }
                />
              ))}
            </div>
            {remainingCount > 0 && (
              <div className="mt-8 text-center">
                <button
                  type="button"
                  onClick={() => setShowAllItems(true)}
                  className="px-6 py-3 rounded-2xl bg-[#181412] hover:bg-amber-500/15 border border-amber-500/40 text-amber-300 font-bold text-xs sm:text-sm transition-all shadow-lg active:scale-95"
                >
                  Show All Menu Items (+{remainingCount} more)
                </button>
              </div>
            )}
          </>
        );
      })() : (
        <div className="py-16 text-center text-stone-400">
          <p className="text-base font-semibold">No menu items found</p>
          <p className="text-xs text-stone-400 mt-1">Try searching for something else or clearing filters.</p>
        </div>
      )}

      <ItemDetailsModal
        item={inspectedTarget?.item || null}
        initialVariantIdx={inspectedTarget?.initialVariantIdx || 0}
        onClose={() => setInspectedTarget(null)}
      />
    </section>
  );
}
