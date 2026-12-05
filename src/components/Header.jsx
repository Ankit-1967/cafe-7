import React, { useState, useEffect, useRef } from 'react';
import { useCafe } from '../context/CafeContext';
import { formatCafeTimeDisplay } from '../utils/geoUtils';
import {
  ShoppingBag,
  Clock,
  MapPin,
  ChefHat,
  QrCode
} from 'lucide-react';

export default function Header({ onOpenCart, onOpenAdmin }) {
  const {
    settings,
    cart,
    tableNumber,
    orderMode,
    setOrderMode,
    isStoreOpen
  } = useCafe();

  // 'flow' scrolls naturally with top hero content (no black gap);
  // 'fixed-hidden' / 'fixed-shown' glides back in when scrolling up past the hero top.
  const [headerMode, setHeaderMode] = useState('flow');
  const [headerHeight, setHeaderHeight] = useState(116);
  const headerRef = useRef(null);
  const lastScrollYRef = useRef(0);
  const modeRef = useRef('flow');
  modeRef.current = headerMode;

  useEffect(() => {
    const updateHeight = () => {
      if (headerRef.current) {
        const h = headerRef.current.offsetHeight;
        if (h > 0) setHeaderHeight(h);
      }
    };
    updateHeight();
    window.addEventListener('resize', updateHeight, { passive: true });
    return () => window.removeEventListener('resize', updateHeight);
  }, [tableNumber]);

  useEffect(() => {
    lastScrollYRef.current = window.scrollY || window.pageYOffset || 0;

    const handleScroll = () => {
      // Ignore synthetic scroll events while a modal/drawer locks body position
      if (document.body.style.position === 'fixed') return;

      const currentY = Math.max(0, window.scrollY || window.pageYOffset || 0);
      const diff = currentY - lastScrollYRef.current;
      const threshold = (headerRef.current?.offsetHeight || headerHeight) + 16;

      if (currentY <= 2) {
        setHeaderMode('flow');
        lastScrollYRef.current = currentY;
        return;
      }

      if (modeRef.current === 'flow') {
        if (currentY > threshold && diff > 0) {
          setHeaderMode('fixed-hidden');
        }
        lastScrollYRef.current = currentY;
        return;
      }

      if (diff < -3) {
        setHeaderMode('fixed-shown');
        lastScrollYRef.current = currentY;
      } else if (diff > 6 && currentY > threshold) {
        setHeaderMode('fixed-hidden');
        lastScrollYRef.current = currentY;
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [headerHeight]);

  const totalCartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const orderModes = tableNumber
    ? [
      { id: 'DINE_IN', label: `Dine-In (#${tableNumber})` },
      { id: 'TAKEAWAY', label: 'Takeaway' },
      { id: 'DELIVERY', label: 'Delivery' },
    ]
    : [
      { id: 'TAKEAWAY', label: 'Takeaway' },
      { id: 'DELIVERY', label: 'Delivery' },
    ];

  const renderOrderModeButtons = (isMobile = false) =>
    orderModes.map((mode) => {
      const isActive = orderMode === mode.id;
      return (
        <button
          key={mode.id}
          type="button"
          onClick={() => setOrderMode(mode.id)}
          className={`whitespace-nowrap rounded-lg transition-all ${isMobile ? 'py-1.5 px-2 text-[11px] text-center' : 'px-3 py-1.5 text-xs'
            } ${isActive
              ? 'bg-amber-500 text-black font-extrabold shadow-warm-amber'
              : 'text-stone-400 hover:text-white font-semibold'
            }`}
        >
          {mode.label}
        </button>
      );
    });

  const headerPositionClass =
    headerMode === 'flow'
      ? 'relative z-40'
      : headerMode === 'fixed-shown'
        ? 'fixed top-0 inset-x-0 z-40 transition-transform duration-300 translate-y-0 will-change-transform'
        : 'fixed top-0 inset-x-0 z-40 transition-transform duration-300 -translate-y-full will-change-transform';

  return (
    <div style={{ minHeight: headerMode === 'flow' ? undefined : `${headerHeight}px` }}>
      <header
        ref={headerRef}
        className={`${headerPositionClass} bg-[#0d0b0a]/95 backdrop-blur-md border-b border-amber-900/20`}
      >
        {/* Top micro-banner for Timings & Quick Info */}
        <div className="bg-gradient-to-r from-[#14110f] via-[#1a1410] to-[#14110f] text-[11px] sm:text-xs py-1.5 px-3 sm:px-6 border-b border-amber-900/15 flex items-center justify-center sm:justify-between">
          <div className="flex items-center gap-1.5 text-stone-400">
            <Clock className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" />
            <span className="whitespace-nowrap">
              Hours:{' '}
              <strong className="text-stone-200">
                {formatCafeTimeDisplay(settings.openTime, '9:30 AM')} – {formatCafeTimeDisplay(settings.closeTime, '9:30 PM')}
              </strong>
            </span>
            <span className="mx-0.5">•</span>
            <span className={`inline-flex items-center gap-1 font-semibold whitespace-nowrap ${isStoreOpen ? 'text-emerald-400' : 'text-rose-400'}`}>
              <span className={`w-2 h-2 rounded-full ${isStoreOpen ? 'bg-emerald-400 animate-pulse' : 'bg-rose-500'}`} />
              {isStoreOpen ? 'Accepting Orders' : 'Store Resting'}
            </span>
          </div>

          {/* Location & Quick Admin Link (Desktop) */}
          <div className="hidden sm:flex items-center gap-4 text-stone-400">
            <span className="flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-amber-500" />
              Near Amb College, HP (177203)
            </span>

            <button
              onClick={onOpenAdmin}
              className="text-xs text-stone-400 hover:text-amber-400 flex items-center gap-1 transition-colors"
            >
              <ChefHat className="w-3.5 h-3.5" />
              Kitchen Counter
            </button>
          </div>
        </div>

        {/* Main Navbar Row 1: Brand Logo + Desktop Switcher + Cart */}
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between gap-2 sm:gap-4">
          {/* Brand Logo with Warm Crema Vibe */}
          <div className="flex items-center gap-2.5 min-w-0">
            <a href="./" className="group flex items-center gap-2 sm:gap-2.5 min-w-0">
              <div className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-amber-500 to-rose-700 flex items-center justify-center font-black text-xl sm:text-2xl text-white shadow-warm-amber group-hover:scale-105 transition-transform flex-shrink-0">
                7
                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-400 ring-2 ring-[#0d0b0a]" />
              </div>
              <div className="min-w-0">
                <div className="font-display font-extrabold text-lg sm:text-xl tracking-tight text-white flex items-center gap-1 whitespace-nowrap leading-tight">
                  CAFE <span className="text-amber-400">SEVEN</span>
                </div>
                <p className="text-[9px] sm:text-[10px] text-stone-400 tracking-wider uppercase font-medium truncate">
                  Artisan Eats &amp; Coffee
                </p>
              </div>
            </a>

            {/* Table QR Badge if scanned from Table */}
            {tableNumber && (
              <div className="hidden lg:flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-400 text-xs font-bold animate-pulse whitespace-nowrap">
                <QrCode className="w-3.5 h-3.5" />
                TABLE {tableNumber} (DINE-IN)
              </div>
            )}
          </div>

          {/* Center Order Mode Switcher (Desktop & Tablet) */}
          <div className="hidden md:flex items-center bg-black/60 p-1 rounded-xl border border-white/10">
            {renderOrderModeButtons(false)}
          </div>

          {/* Right Action: Cart */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`Open Order Cart (${totalCartCount} items)`}
              className="relative px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-gradient-to-r from-amber-500 via-amber-600 to-rose-600 hover:opacity-95 text-white font-bold text-xs sm:text-sm flex items-center gap-2 shadow-warm-amber transition-all active:scale-95 whitespace-nowrap"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Cart</span>
              {totalCartCount > 0 && (
                <span className="w-5 h-5 rounded-full bg-white text-black font-black text-xs flex items-center justify-center">
                  {totalCartCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Mobile Row 2: Full-Width Order Mode Switcher (No wrapping or clipping) */}
        <div className="md:hidden px-3 pb-2.5">
          <div className={`grid ${tableNumber ? 'grid-cols-3' : 'grid-cols-2'} gap-1 bg-black/60 p-1 rounded-xl border border-white/10`}>
            {renderOrderModeButtons(true)}
          </div>
        </div>
      </header>
    </div>
  );
}
