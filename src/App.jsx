import React, { useState, lazy, Suspense } from 'react';
import { CafeProvider, useCafe } from './context/CafeContext';
import { formatCafeTimeDisplay, DEVELOPER_WHATSAPP_URL } from './utils/geoUtils';
import Header from './components/Header';
import HeroBanner from './components/HeroBanner';
import MenuSection from './components/MenuSection';
import CafeSplashLoader from './components/CafeSplashLoader';
import {
  MapPin,
  ExternalLink,
  Code2,
  ShoppingBag,
  ArrowRight
} from 'lucide-react';

// Lazy-load heavy 3D engine (Three.js) and modals so initial mobile paint stays ultra-fast
const Real3DShowcase = lazy(() => import('./components/3d/Real3DShowcase'));
const CartDrawer = lazy(() => import('./components/CartDrawer'));
const PaymentModal = lazy(() => import('./components/PaymentModal'));
const OrderSuccessModal = lazy(() => import('./components/OrderSuccessModal'));
const KitchenDashboard = lazy(() => import('./components/admin/KitchenDashboard'));

const checkIsAdminUrl = () => {
  const path = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  const params = new URLSearchParams(window.location.search);
  const hash = window.location.hash.toLowerCase();
  return path.endsWith('/admin') || params.has('admin') || hash === '#/admin';
};

function CafeMain() {
  const { settings, isInitialLoading, cart, totalAmount } = useCafe();
  const totalCartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const [isAdminRoute, setIsAdminRoute] = useState(checkIsAdminUrl);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [hasOpenedCart, setHasOpenedCart] = useState(false);
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState(null);

  React.useEffect(() => {
    const onPopState = () => setIsAdminRoute(checkIsAdminUrl());
    window.addEventListener('popstate', onPopState);
    window.addEventListener('hashchange', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('hashchange', onPopState);
    };
  }, []);

  const openAdminPage = () => {
    const u = new URL(window.location.href);
    const cleanPath = u.pathname.replace(/\/+$/, '');
    if (cleanPath === '' || cleanPath.toLowerCase() === '/admin') {
      window.history.pushState({}, '', '/admin');
    } else {
      u.searchParams.set('admin', '1');
      window.history.pushState({}, '', u.toString());
    }
    setIsAdminRoute(true);
  };

  const closeAdminPage = () => {
    const u = new URL(window.location.href);
    u.searchParams.delete('admin');
    if (u.hash.toLowerCase() === '#/admin') u.hash = '';
    if (u.pathname.replace(/\/+$/, '').toLowerCase() === '/admin') {
      u.pathname = '/';
    } else if (/\/admin\/?$/i.test(u.pathname)) {
      u.pathname = u.pathname.replace(/\/admin\/?$/i, '/');
    }
    window.history.pushState({}, '', u.toString());
    setIsAdminRoute(false);
  };

  const openCart = () => {
    setHasOpenedCart(true);
    setIsCartOpen(true);
  };

  const handleProceedToPayment = () => {
    setIsCartOpen(false);
    setIsPaymentOpen(true);
  };

  const handlePaymentConfirmed = (order) => {
    setIsPaymentOpen(false);
    setConfirmedOrder(order);
  };

  const handleViewOrdersInCart = () => {
    setConfirmedOrder(null);
    openCart();
  };

  if (isAdminRoute) {
    return (
      <div className="min-h-screen bg-[#0a0908] text-stone-200">
        <Suspense fallback={null}>
          <KitchenDashboard
            isStandalonePage={true}
            onClose={closeAdminPage}
          />
        </Suspense>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-[#0d0b0a] text-stone-200 flex flex-col justify-between overflow-x-clip selection:bg-amber-500 selection:text-black">
      {/* Animated CAFE 7 One-by-One Splash Loader while Sheet Fetches */}
      <CafeSplashLoader isVisible={isInitialLoading} />

      {/* Top Header */}
      <Header
        onOpenCart={openCart}
        onOpenAdmin={openAdminPage}
      />

      <main className="flex-1">
        {/* HERO BANNER WITH HD AMBIANCE & DYNAMIC OFFER SLIDES */}
        <HeroBanner onOpenCart={openCart} />

        {/* REAL 3D SIGNATURE DISHES & INTERACTIVE EXPERIENCE (Code-split Three.js) */}
        <Suspense
          fallback={
            <section className="py-10 sm:py-14 px-4 sm:px-6 max-w-7xl mx-auto min-h-[520px]" aria-hidden="true" />
          }
        >
          <Real3DShowcase />
        </Suspense>

        {/* FULL MENU & CATALOG SECTION */}
        <MenuSection />
      </main>

      {/* FOOTER */}
      <footer
        className={`bg-[#120f0d] border-t border-amber-900/20 mt-16 pt-12 ${totalCartCount > 0 ? 'pb-24 sm:pb-12' : 'pb-12'
          }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
            {/* Brand Col */}
            <div className="space-y-3 md:col-span-2">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-500 to-rose-700 flex items-center justify-center font-black text-lg text-white shadow-warm-amber">
                  7
                </div>
                <span className="font-display font-extrabold text-xl text-white tracking-tight">
                  CAFE <span className="text-amber-400">SEVEN</span>
                </span>
              </div>
              <p className="text-xs text-stone-400 max-w-sm leading-relaxed">
                Amb's premier urban cafe and lounge. Enjoy artisan coffees, fresh-baked stone pizzas, gourmet smash burgers, and signature shakes in a cozy amber-lit atmosphere with street art murals.
              </p>
              <div className="text-xs text-stone-300 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" />
                <span>{settings.address}</span>
              </div>
            </div>

            {/* Quick Links */}
            <div className="space-y-2 text-xs">
              <h2 className="font-display font-bold text-white text-sm">Services</h2>
              <ul className="space-y-1.5 text-stone-400">
                <li>• Counter Takeaway Pre-Orders</li>
                <li>• Amb City Delivery (Within {settings.maxDeliveryRadiusKm || 3} KM)</li>
                <li>• Fresh Stone Pizza &amp; Fast Food</li>
                <li>• Casual &amp; Group Dining Lounge</li>
              </ul>
            </div>

            {/* Timings & Terminal */}
            <div className="space-y-2 text-xs">
              <h2 className="font-display font-bold text-white text-sm">Hours &amp; Management</h2>
              <p className="text-stone-400">
                Monday – Sunday: <br />
                <strong className="text-stone-200">
                  {formatCafeTimeDisplay(settings.openTime, '9:30 AM')} – {formatCafeTimeDisplay(settings.closeTime, '9:30 PM')}
                </strong>
              </p>

              <div className="pt-2 flex flex-col gap-1.5">
                <a
                  href="https://share.google/qOpGHknFe6gB5IzKx"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs text-amber-400 hover:underline font-semibold"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  View on Google Maps
                </a>

                <a
                  href={DEVELOPER_WHATSAPP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs text-stone-400 hover:text-amber-300 transition-colors py-1"
                >
                  <Code2 className="w-3.5 h-3.5 text-amber-500" />
                  <span>
                    Developed by{' '}
                    <strong className="font-semibold text-amber-400 hover:underline">Ankit Thakur</strong>
                  </span>
                </a>
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-white/5 flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs text-stone-400 text-center sm:text-left">
            <p>© {new Date().getFullYear()} Cafe 7 Fast Food, Amb. All rights reserved.</p>
            <p>Freshly Prepared • Opp. Maharana Pratap Govt. College, Amb</p>
          </div>
        </div>
      </footer>

      {/* Floating Bottom Cart Bar when items are in Cart */}
      {totalCartCount > 0 && !isCartOpen && !isPaymentOpen && !confirmedOrder && !isInitialLoading && (
        <div className="fixed bottom-4 inset-x-4 sm:inset-x-auto sm:right-6 sm:left-auto z-30 pointer-events-none flex justify-center sm:justify-end">
          <button
            type="button"
            onClick={openCart}
            className="pointer-events-auto w-full max-w-md sm:w-auto sm:min-w-[290px] px-4 py-3 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-600 to-rose-600 text-white shadow-2xl shadow-amber-950/60 border border-amber-300/30 flex items-center justify-between gap-4 hover:brightness-110 active:scale-[0.98] transition-all"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-black/25 flex items-center justify-center">
                <ShoppingBag className="w-4 h-4 text-white" />
              </div>
              <div className="text-left leading-tight">
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-100">
                  {totalCartCount} {totalCartCount === 1 ? 'Item' : 'Items'} Added
                </p>
                <p className="text-sm font-black text-white">₹{totalAmount}</p>
              </div>
            </div>
            <span className="px-3 py-1.5 rounded-xl bg-black/30 text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap">
              <span>View Cart</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </button>
        </div>
      )}

      {/* Lazy Modals & Drawers */}
      <Suspense fallback={null}>
        {hasOpenedCart && (
          <CartDrawer
            isOpen={isCartOpen}
            onClose={() => setIsCartOpen(false)}
            onProceedToPayment={handleProceedToPayment}
            onDirectOrderPlaced={(order) => {
              setIsCartOpen(false);
              setConfirmedOrder(order);
            }}
          />
        )}

        {isPaymentOpen && (
          <PaymentModal
            isOpen={isPaymentOpen}
            onClose={() => setIsPaymentOpen(false)}
            onPaymentConfirmed={handlePaymentConfirmed}
          />
        )}

        {confirmedOrder && (
          <OrderSuccessModal
            order={confirmedOrder}
            onClose={() => setConfirmedOrder(null)}
            onViewOrdersInCart={handleViewOrdersInCart}
          />
        )}
      </Suspense>
    </div>
  );
}

export default function App() {
  return (
    <CafeProvider>
      <CafeMain />
    </CafeProvider>
  );
}
