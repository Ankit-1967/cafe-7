import React, { useState, useMemo, useRef } from 'react';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Autoplay, Mousewheel } from 'swiper/modules';
import 'swiper/css';
import { useCafe } from '../context/CafeContext';
import { formatCafeTimeDisplay, resolveAssetUrl } from '../utils/geoUtils';
import {
  formatOfferCategoriesLabel,
  formatOfferDaysLabel,
  formatOfferShortBadge,
  getBannerVisibleOffers,
} from '../utils/offerUtils';
import {
  ChevronRight,
  QrCode,
  Clock,
  MapPin,
  Compass,
  Flame,
  ArrowUpRight,
  ChevronLeft,
  Tag,
  Check
} from 'lucide-react';

export default function HeroBanner({ onOpenCart }) {
  const { tableNumber, settings, banners, offers, offerApplyMode, todayDayCode, applyCoupon } = useCafe();
  const [currentSlide, setCurrentSlide] = useState(0);
  const [copiedCode, setCopiedCode] = useState(null);
  const swiperRef = useRef(null);

  // Combine standard banners with active offers as slides
  const allSlides = useMemo(() => {
    const list = [];

    // 1. Ambiance / Standard Banners (From Google Sheet or Default)
    if (Array.isArray(banners) && banners.length > 0) {
      banners.filter(b => b.isActive !== false).forEach((b) => {
        const rawImg = b.image || './images/banner_cloud_ceiling_hd.jpg';
        const img = resolveAssetUrl(rawImg);
        const mobileImage = resolveAssetUrl(
          b.mobileImage || (rawImg.includes('banner_cloud_ceiling_hd.jpg') ? './images/banner_cloud_ceiling_mobile.jpg' : null)
        );
        list.push({
          id: b.id || `banner-${b.title}`,
          isOffer: false,
          title: b.title,
          subtitle: b.subtitle,
          description: b.description,
          image: img,
          mobileImage,
          badge: b.badge || 'Ambiance & Dining',
          tag: b.tag || 'Cafe 7 Experience',
          buttonText: b.buttonText || 'Browse Menu',
          buttonLink: b.buttonLink || '#menu-section',
        });
      });
    } else {
      // Fallback
      list.push({
        id: 'cloud-ceiling',
        isOffer: false,
        title: 'THE ICONIC RED CLOUD LOUNGE',
        subtitle: 'Amb’s Premier Ambient Dining & Specialty Coffee Experience',
        description: 'Dine under our signature crimson illuminated cloud ceiling. Handcrafted stone pizzas, smashed gourmet burgers, and artisan brews in an unforgettable cyberpunk atmosphere.',
        image: './images/banner_cloud_ceiling_hd.jpg',
        mobileImage: './images/banner_cloud_ceiling_mobile.jpg',
        badge: 'Iconic Dine-In Atmosphere',
        tag: 'Red Cloud Ceiling',
        buttonText: 'Browse Full Menu',
        buttonLink: '#menu-section',
      });
      list.push({
        id: 'street-art',
        isOffer: false,
        title: 'STREET ART & URBAN CULTURE',
        subtitle: 'Custom Hand-Painted Murals, Pop Graffiti & Good Vibes',
        description: 'Immerse yourself in vibrant street character murals and cozy seating. The perfect hangout in Amb for friends, family, celebrations, and late evening coffee runs.',
        image: './images/banner_street_art_hd.jpg',
        badge: 'Urban Street Aesthetics',
        tag: 'Graffiti Lounge Murals',
        buttonText: 'Explore Amb Vibe',
        buttonLink: '#menu-section',
      });
    }

    // 2. Day-aware Today Offers + Upcoming Weekend Offers (From Google Sheet or Default)
    const bannerOffers = getBannerVisibleOffers(offers, todayDayCode);
    bannerOffers.forEach((offer) => {
      const discountText = formatOfferShortBadge(offer);
      const daysLabel = formatOfferDaysLabel(offer);
      const catLabel = formatOfferCategoriesLabel(offer);
      const isUpcoming = Boolean(offer.isUpcomingWeekend);
      const scopeHint = catLabel ? ` on ${catLabel}` : '';

      list.push({
        id: `offer-${offer.code}`,
        isOffer: true,
        isLiveToday: Boolean(offer.isLiveToday),
        isUpcomingWeekend: isUpcoming,
        daysLabel,
        catLabel,
        offerCode: offer.code,
        discountText,
        minOrder: offer.minOrder,
        title: isUpcoming ? `WEEKEND SPECIAL: ${discountText}` : `SPECIAL DEAL: ${discountText}`,
        subtitle: offer.title || `${discountText}${scopeHint}`,
        description:
          offer.description ||
          `${discountText}${scopeHint}${offer.minOrder > 0 ? ` on orders ₹${offer.minOrder}+` : ''}.`,
        image: resolveAssetUrl(offer.banner_image || './images/banner_offer_feast_hd.jpg'),
        badge: isUpcoming ? `Upcoming • ${daysLabel}` : 'Live Today',
        tag: offerApplyMode === 'AUTO' ? (isUpcoming ? daysLabel : 'Auto-Applied') : `Code: ${offer.code}`,
        buttonText: `Apply ${offer.code} & Order`,
        buttonLink: '#menu-section',
      });
    });

    return list;
  }, [banners, offers, todayDayCode, offerApplyMode]);

  const handleApplyOffer = (code) => {
    applyCoupon(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 3000);
    if (onOpenCart) onOpenCart();
  };

  if (!allSlides.length) return null;

  const canLoop = allSlides.length > 1;
  const slidesKey = allSlides.map((s) => s.id).join('|');

  return (
    <div className="relative w-full overflow-hidden bg-[#0d0b0a] border-b border-amber-900/20">
      <Swiper
        key={slidesKey}
        modules={[Autoplay, Mousewheel]}
        loop={canLoop}
        grabCursor={true}
        simulateTouch={true}
        touchStartPreventDefault={false}
        mousewheel={{ enabled: true, forceToAxis: true, releaseOnEdges: true, thresholdDelta: 15, thresholdTime: 250 }}
        speed={650}
        autoplay={canLoop ? { delay: 6000, disableOnInteraction: false, pauseOnMouseEnter: true } : false}
        onSwiper={(swiper) => {
          swiperRef.current = swiper;
        }}
        onSlideChange={(swiper) => setCurrentSlide(swiper.realIndex)}
        className="w-full"
      >
        {allSlides.map((slide, idx) => (
          <SwiperSlide key={slide.id} className="!h-auto">
            <div className="relative min-h-[520px] sm:min-h-[580px] lg:min-h-[640px] flex items-center">
              {/* Background Banner Image (Responsive Mobile Portrait + Desktop 16:9) */}
              <div className="absolute inset-0 z-0 pointer-events-none select-none">
                <picture className="w-full h-full block">
                  {slide.mobileImage && (
                    <source media="(max-width: 639px)" srcSet={slide.mobileImage} />
                  )}
                  <img
                    src={slide.image}
                    alt={slide.title}
                    width={1280}
                    height={720}
                    loading={idx === 0 ? 'eager' : 'lazy'}
                    decoding={idx === 0 ? 'sync' : 'async'}
                    fetchpriority={idx === 0 ? 'high' : 'low'}
                    className="w-full h-full object-cover object-center filter brightness-90 contrast-105"
                  />
                </picture>

                {/* Multi-layered Warm Cinematic Vignette & Color Grading */}
                <div className="absolute inset-0 bg-gradient-to-r from-[#0d0b0a] via-[#0d0b0a]/85 to-transparent lg:w-3/4" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0d0b0a] via-[#0d0b0a]/45 to-black/60" />

                {/* Atmospheric Warm Amber & Ruby Crema Glow */}
                <div className="absolute top-0 left-0 w-96 h-96 bg-amber-500/15 blur-[130px]" />
                <div className="absolute bottom-0 right-1/4 w-80 h-80 bg-rose-600/15 blur-[120px]" />
              </div>

              {/* Banner Content Container */}
              <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-20 sm:py-14 lg:py-16 w-full">
                <div className="max-w-2xl lg:max-w-3xl space-y-5 sm:space-y-6">
                  {/* Slide Category & Badges */}
                  <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
                    {slide.isOffer ? (
                      <span
                        className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-xs font-black backdrop-blur-md shadow-warm-amber ${slide.isUpcomingWeekend
                            ? 'bg-purple-500/20 border-purple-400/40 text-white'
                            : 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                          }`}
                      >
                        <Tag className={`w-3.5 h-3.5 ${slide.isUpcomingWeekend ? 'text-white' : 'text-amber-400'}`} />
                        <span>{slide.discountText}</span>
                        <span className={`text-[10px] font-mono bg-black/40 px-1.5 py-0.5 rounded ${slide.isUpcomingWeekend ? 'text-white' : 'text-amber-200/90'}`}>
                          {slide.isUpcomingWeekend
                            ? `UPCOMING • ${slide.daysLabel.toUpperCase()}`
                            : offerApplyMode === 'AUTO'
                              ? `AUTO • ${slide.daysLabel.toUpperCase()}`
                              : slide.offerCode}
                        </span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-rose-500/20 border border-rose-500/40 text-xs font-bold text-rose-200 backdrop-blur-md shadow-warm-crimson">
                        <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                        {slide.badge}
                      </span>
                    )}

                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/10 text-xs text-gray-200">
                      <MapPin className="w-3.5 h-3.5 text-amber-400" />
                      Near Amb College, HP
                    </span>

                    {tableNumber && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-black">
                        <QrCode className="w-3.5 h-3.5" />
                        Table #{tableNumber} Active
                      </span>
                    )}
                  </div>

                  {/* Main Headline */}
                  <div className="space-y-2">
                    <p className="text-xs sm:text-sm font-extrabold uppercase tracking-widest text-amber-400">
                      {slide.isOffer
                        ? slide.isUpcomingWeekend
                          ? `Upcoming Weekend Special (${slide.daysLabel}) • Cafe Seven`
                          : `Live Today${slide.catLabel ? ` • ${slide.catLabel}` : ''} • Cafe Seven`
                        : 'Welcome to Cafe Seven, Amb'}
                    </p>
                    {idx === 0 ? (
                      <h1 className="font-display font-black text-3xl sm:text-5xl lg:text-6xl text-white tracking-tight leading-[1.08] drop-shadow-md">
                        {slide.title.split(' ')[0]} {slide.title.split(' ')[1] || ''}{' '}
                        <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-amber-200 to-rose-400">
                          {slide.title.split(' ').slice(2).join(' ')}
                        </span>
                      </h1>
                    ) : (
                      <h2 className="font-display font-black text-3xl sm:text-5xl lg:text-6xl text-white tracking-tight leading-[1.08] drop-shadow-md">
                        {slide.title.split(' ')[0]} {slide.title.split(' ')[1] || ''}{' '}
                        <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-amber-200 to-rose-400">
                          {slide.title.split(' ').slice(2).join(' ')}
                        </span>
                      </h2>
                    )}
                  </div>

                  {/* Description */}
                  <p className="text-sm sm:text-base text-stone-300 leading-relaxed max-w-xl font-normal drop-shadow">
                    {slide.description}
                  </p>

                  {/* Banner Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-1 sm:pt-2">
                    {slide.isOffer ? (
                      slide.isUpcomingWeekend ? (
                        <>
                          <span className="px-5 py-3.5 rounded-2xl bg-purple-500/20 border border-purple-400/40 text-white font-extrabold text-sm flex items-center gap-2">
                            <Clock className="w-4 h-4 text-white" />
                            <span>Valid on {slide.daysLabel}</span>
                          </span>
                          <a
                            href="#menu-section"
                            className="px-5 py-3.5 rounded-2xl bg-black/60 hover:bg-black/80 backdrop-blur-md border border-white/20 text-white font-bold text-sm flex items-center gap-2 transition-all hover:border-amber-400/50 active:scale-95"
                          >
                            <span>Explore Menu</span>
                            <ChevronRight className="w-4 h-4" />
                          </a>
                        </>
                      ) : offerApplyMode === 'AUTO' ? (
                        <a
                          href="#menu-section"
                          className="px-6 py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-600 to-rose-600 hover:opacity-95 text-white font-extrabold text-sm flex items-center gap-2 shadow-warm-amber transition-all active:scale-95"
                        >
                          <Tag className="w-4 h-4" />
                          <span>Order &amp; Auto-Save</span>
                          <ChevronRight className="w-4 h-4" />
                        </a>
                      ) : (
                        <>
                          <button
                            onClick={() => handleApplyOffer(slide.offerCode)}
                            className="px-6 py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-600 to-rose-600 hover:opacity-95 text-white font-extrabold text-sm flex items-center gap-2 shadow-warm-amber transition-all active:scale-95"
                          >
                            {copiedCode === slide.offerCode ? (
                              <>
                                <Check className="w-4 h-4 text-white" />
                                <span>Coupon Applied!</span>
                              </>
                            ) : (
                              <>
                                <Tag className="w-4 h-4" />
                                <span>Apply Code {slide.offerCode}</span>
                              </>
                            )}
                          </button>

                          <a
                            href="#menu-section"
                            className="px-5 py-3.5 rounded-2xl bg-black/60 hover:bg-black/80 backdrop-blur-md border border-white/20 text-white font-bold text-sm flex items-center gap-2 transition-all hover:border-amber-400/50 active:scale-95"
                          >
                            <span>Browse Menu</span>
                            <ChevronRight className="w-4 h-4" />
                          </a>
                        </>
                      )
                    ) : (
                      <>
                        <a
                          href={slide.buttonLink || '#menu-section'}
                          className="px-6 py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-rose-600 hover:opacity-95 text-white font-extrabold text-sm flex items-center gap-2 shadow-warm-amber transition-all active:scale-95"
                        >
                          <span>{slide.buttonText || 'Browse Full Menu'}</span>
                          <ChevronRight className="w-4 h-4" />
                        </a>

                        <button
                          onClick={onOpenCart}
                          className="px-5 sm:px-6 py-3.5 rounded-2xl bg-black/60 hover:bg-black/80 backdrop-blur-md border border-white/20 text-white font-bold text-sm flex items-center gap-2 transition-all hover:border-amber-400/50 active:scale-95"
                        >
                          <QrCode className="w-4 h-4 text-amber-400" />
                          <span>{tableNumber ? `Order Table #${tableNumber}` : 'Quick Order'}</span>
                        </button>

                        <a
                          href="https://share.google/qOpGHknFe6gB5IzKx"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-4 py-3.5 rounded-2xl bg-white/5 hover:bg-white/10 backdrop-blur-md border border-white/10 text-stone-300 hover:text-white text-xs font-semibold flex items-center gap-1.5 transition-all"
                        >
                          <Compass className="w-4 h-4 text-amber-400" />
                          <span>Directions</span>
                          <ArrowUpRight className="w-3.5 h-3.5 text-stone-400" />
                        </a>
                      </>
                    )}
                  </div>

                  {/* Highlights Grid */}
                  <div className="pt-2 sm:pt-4 grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5 max-w-xl text-left">
                    <div className="p-2.5 sm:p-3 rounded-xl bg-black/55 backdrop-blur-md border border-white/10">
                      <p className="text-[11px] sm:text-xs font-bold text-white flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
                        <span className="truncate">{formatCafeTimeDisplay(settings.openTime, '9:30 AM')} – {formatCafeTimeDisplay(settings.closeTime, '9:30 PM')}</span>
                      </p>
                      <p className="text-[10px] text-stone-400 mt-0.5">Open Everyday</p>
                    </div>

                    <div className="p-2.5 sm:p-3 rounded-xl bg-black/55 backdrop-blur-md border border-white/10">
                      <p className="text-[11px] sm:text-xs font-bold text-white flex items-center gap-1.5">
                        <QrCode className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
                        <span>{tableNumber ? `Table #${tableNumber}` : 'Quick Pickup'}</span>
                      </p>
                      <p className="text-[10px] text-stone-400 mt-0.5">
                        {tableNumber ? 'QR Dine-In Active' : 'Fresh Counter Takeaway'}
                      </p>
                    </div>

                    <div className="p-2.5 sm:p-3 rounded-xl bg-black/55 backdrop-blur-md border border-white/10">
                      <p className="text-[11px] sm:text-xs font-bold text-white flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
                        <span>{settings.maxDeliveryRadiusKm || 3} KM Radius</span>
                      </p>
                      <p className="text-[10px] text-stone-400 mt-0.5">Doorstep Delivery</p>
                    </div>

                    <div className="p-2.5 sm:p-3 rounded-xl bg-black/55 backdrop-blur-md border border-white/10">
                      <p className="text-[11px] sm:text-xs font-bold text-white flex items-center gap-1.5">
                        <Flame className="w-3.5 h-3.5 text-rose-400 flex-shrink-0" />
                        <span>Fresh On Order</span>
                      </p>
                      <p className="text-[10px] text-stone-400 mt-0.5">Stone Oven &amp; Coffee</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </SwiperSlide>
        ))}
      </Swiper>

      {/* Slide Controls & Drag-Wrap Navigation (Pinned cleanly in reserved bottom bar on mobile, bottom-right on desktop) */}
      {canLoop && (
        <div className="relative lg:absolute lg:bottom-6 lg:right-8 z-20 px-4 pb-4 sm:pb-6 lg:p-0 -mt-12 lg:mt-0 flex justify-center lg:justify-end">
          <div className="max-w-full overflow-x-auto no-scrollbar flex items-center gap-1.5 sm:gap-2 bg-black/80 backdrop-blur-lg p-1.5 rounded-2xl border border-white/15 shadow-2xl">
            {allSlides.map((b, i) => (
              <button
                key={b.id}
                type="button"
                aria-label={`Show slide ${i + 1}: ${b.tag}`}
                onClick={() => swiperRef.current?.slideToLoop(i)}
                className={`flex-shrink-0 flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${currentSlide === i
                  ? 'bg-gradient-to-r from-amber-500 to-rose-600 text-white shadow-warm-amber'
                  : 'text-stone-400 hover:text-white bg-white/5'
                  }`}
              >
                {b.isOffer ? (
                  <Tag className="w-3 h-3 text-amber-300" />
                ) : (
                  <span className="w-2 h-2 rounded-full bg-white/80" />
                )}
                <span className="hidden lg:inline">{b.tag}</span>
                <span className="lg:hidden">{i + 1}</span>
              </button>
            ))}

            <div className="flex items-center gap-1 pl-1 border-l border-white/10 flex-shrink-0">
              <button
                type="button"
                aria-label="Previous slide"
                onClick={() => swiperRef.current?.slidePrev()}
                className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/15 text-white flex items-center justify-center transition-colors"
                title="Previous slide"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Next slide"
                onClick={() => swiperRef.current?.slideNext()}
                className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/15 text-white flex items-center justify-center transition-colors"
                title="Next slide"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
