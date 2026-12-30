import React, { useState, useEffect } from 'react';
import { useCafe } from '../context/CafeContext';
import { formatCafeTimeDisplay, DEVELOPER_WHATSAPP_URL } from '../utils/geoUtils';
import {
  parseOrderItems,
  getOrderStatusInfo,
  getOrderPriceBreakdown,
  ORDER_TRACK_STEPS,
} from '../utils/orderUtils';
import {
  X,
  Trash2,
  Plus,
  Minus,
  Tag,
  MapPin,
  QrCode,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  ShoppingBag,
  Navigation,
  PackageCheck,
  RotateCcw,
  Clock
} from 'lucide-react';

export default function CartDrawer({ isOpen, onClose, onProceedToPayment, onDirectOrderPlaced }) {
  const {
    cart,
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
    applyCoupon,
    removeCoupon,
    couponError,
    orderMode,
    setOrderMode,
    tableNumber,
    deliveryAddress,
    setDeliveryAddress,
    customerLocation,
    verifyDeliveryDistance,
    settings,
    customerInfo,
    setCustomerInfo,
    isStoreOpen,
    clientOrders,
    restoreOrderToCart,
    fetchTrackOrdersBatch,
  } = useCafe();

  const [inputCoupon, setInputCoupon] = useState('');
  const [geoChecking, setGeoChecking] = useState(false);
  const [geoError, setGeoError] = useState('');
  const [formErrors, setFormErrors] = useState({});
  const [isPlacingDirectOrder, setIsPlacingDirectOrder] = useState(false);
  const [shouldRender, setShouldRender] = useState(isOpen);
  const [isDrawerVisible, setIsDrawerVisible] = useState(false);

  const recentOrders = clientOrders.slice(0, 3);
  const activeOrderIdsKey = recentOrders
    .filter((o) => {
      const st = String(o?.orderStatus || 'NEW').trim().toUpperCase();
      return st !== 'COMPLETED' && st !== 'CANCELLED' && st !== 'REJECTED';
    })
    .map((o) => o.id)
    .join(',');

  // Auto-update status every 10 seconds while Cart is open and an order is still active
  useEffect(() => {
    if (!isOpen || !activeOrderIdsKey) return;
    const ids = activeOrderIdsKey.split(',').filter(Boolean);
    if (ids.length === 0) return;

    fetchTrackOrdersBatch(ids);
    const timer = setInterval(() => {
      fetchTrackOrdersBatch(ids);
    }, 10000);

    return () => clearInterval(timer);
  }, [isOpen, activeOrderIdsKey, fetchTrackOrdersBatch]);

  // Smooth slide-in & slide-out animation lifecycle
  useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
      let raf2 = 0;
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => {
          setIsDrawerVisible(true);
        });
      });
      return () => {
        cancelAnimationFrame(raf1);
        if (raf2) cancelAnimationFrame(raf2);
      };
    }

    setIsDrawerVisible(false);
    const timer = setTimeout(() => {
      setShouldRender(false);
    }, 300);
    return () => clearTimeout(timer);
  }, [isOpen]);

  // Lock background page scrolling across desktop, Android & iOS while CartDrawer is rendered
  useEffect(() => {
    if (!shouldRender) return;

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

    return () => {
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
  }, [shouldRender]);

  if (!shouldRender) return null;

  const handleOrderModeChange = (mode) => {
    setOrderMode(mode);
    setFormErrors({});
  };

  const clearFieldError = (field) => {
    if (formErrors[field]) {
      setFormErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  // Handle GPS location for delivery
  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      setGeoError('Geolocation is not supported by your browser.');
      return;
    }
    setGeoChecking(true);
    setGeoError('');

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        const isDeliverable = verifyDeliveryDistance(latitude, longitude);
        setGeoChecking(false);
        if (!isDeliverable) {
          setGeoError(
            `You are ${customerLocation?.distanceKm || 'far'} km away. We only deliver within ${settings.maxDeliveryRadiusKm} km of Cafe 7, Amb.`
          );
        } else {
          clearFieldError('address');
        }
      },
      (err) => {
        setGeoChecking(false);
        setGeoError('Unable to retrieve GPS location. Please ensure location is enabled.');
      },
      { timeout: 10000 }
    );
  };

  const handleApplyPromo = (e) => {
    e.preventDefault();
    if (inputCoupon.trim()) {
      applyCoupon(inputCoupon);
    }
  };

  const isDeliveryBlocked =
    orderMode === 'DELIVERY' &&
    customerLocation &&
    customerLocation.distanceKm > settings.maxDeliveryRadiusKm;

  // Strict Validation before opening Payment Screen (or placing Pay-Later order when UPI ID is blank)
  const handleProceedToPayment = async () => {
    const errors = {};

    // 1. DINE-IN: Allowed only when tableNumber comes from QR scan
    if (orderMode === 'DINE_IN') {
      if (!tableNumber || String(tableNumber).trim() === '') {
        errors.table = 'Dine-In requires scanning a Cafe 7 Table QR code';
      }
      if (customerInfo.phone && customerInfo.phone.trim().replace(/\D/g, '').length !== 10) {
        errors.phone = 'Phone number must be 10 digits';
      }
    }

    // 2. TAKEAWAY: Name and 10-digit phone required
    if (orderMode === 'TAKEAWAY') {
      if (!customerInfo.name || customerInfo.name.trim().length < 2) {
        errors.name = 'Please enter your name for pickup';
      }
      const cleanPhone = (customerInfo.phone || '').trim().replace(/\D/g, '');
      if (cleanPhone.length !== 10) {
        errors.phone = 'Please enter a valid 10-digit mobile number';
      }
    }

    // 3. DELIVERY: Address, Name, and 10-digit phone required
    if (orderMode === 'DELIVERY') {
      if (!deliveryAddress || deliveryAddress.trim().length < 5) {
        errors.address = 'Please enter your Amb delivery location (Street / Landmark / Ward)';
      }
      if (!customerInfo.name || customerInfo.name.trim().length < 2) {
        errors.name = 'Please enter your name for delivery';
      }
      const cleanPhone = (customerInfo.phone || '').trim().replace(/\D/g, '');
      if (cleanPhone.length !== 10) {
        errors.phone = 'Please enter a valid 10-digit mobile number';
      }
      if (isDeliveryBlocked) {
        errors.address = `Address is outside ${settings.maxDeliveryRadiusKm}km delivery radius of Cafe 7, Amb`;
      }
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    setFormErrors({});
    if (isUpiEnabled) {
      onProceedToPayment();
      return;
    }

    if (isPlacingDirectOrder) return;
    setIsPlacingDirectOrder(true);
    const createdOrder = await placeCustomerOrder({
      paymentStatus: 'PAYMENT_PENDING_UNPAID',
      upiUtr: 'PAY_LATER',
    });
    setIsPlacingDirectOrder(false);
    if (onDirectOrderPlaced) {
      onDirectOrderPlaced(createdOrder);
    }
  };

  const renderTrackAndRecentOrders = () => (
    <div className="bg-[#14110f] rounded-2xl p-3.5 border border-amber-900/25 space-y-3">
      <div className="flex items-center gap-1.5">
        <PackageCheck className="w-4 h-4 text-amber-400" />
        <h3 className="text-xs font-extrabold text-white">Your Recent Orders (Last 3)</h3>
      </div>

      {recentOrders.length === 0 ? (
        <p className="text-xs text-stone-400 py-2">
          Your last 3 orders will appear here automatically with live kitchen tracking after you place an order.
        </p>
      ) : (
        <div className="space-y-2.5">
          {recentOrders.map((ord) => {
            const statusInfo = getOrderStatusInfo(ord.orderStatus);
            const items = parseOrderItems(ord.items, ord.itemsSummary);
            const priceInfo = getOrderPriceBreakdown(ord);
            const isActiveOrder = !statusInfo.isCancelled && statusInfo.status !== 'COMPLETED';
            const cardBorderClass = statusInfo.isCancelled
              ? 'bg-rose-950/15 border-rose-500/35'
              : isActiveOrder
                ? 'bg-gradient-to-b from-[#241910] via-[#18120e] to-black/60 border-amber-400 ring-1 ring-amber-400/50 shadow-[0_0_18px_rgba(245,158,11,0.16)]'
                : 'bg-emerald-950/15 border-emerald-500/35';
            return (
              <div
                key={ord.id}
                className={`p-3 rounded-xl border space-y-2 transition-all ${cardBorderClass}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono font-extrabold text-xs text-white">#{ord.id}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${statusInfo.badgeClass}`}>
                        {statusInfo.badgeLabel}
                      </span>
                    </div>
                    <p className="text-[10px] text-stone-400 mt-0.5 flex items-center gap-1">
                      <Clock className="w-2.5 h-2.5 text-amber-400" />
                      <span>
                        {String(ord.timestamp).includes('T')
                          ? new Date(ord.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                          : ord.timestamp}
                      </span>
                      <span>• {items.length} item{items.length === 1 ? '' : 's'}</span>
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <span className="font-mono font-extrabold text-xs text-amber-400">
                      ₹{priceInfo.totalAmount}
                    </span>
                    {priceInfo.discountAmount > 0 && (
                      <p className="text-[9px] text-emerald-400 font-semibold">
                        Saved ₹{priceInfo.discountAmount}
                      </p>
                    )}
                  </div>
                </div>

                {/* Compact Live Step Bar */}
                {statusInfo.isCancelled ? (
                  <div className="h-1.5 w-full rounded-full bg-rose-500/40" />
                ) : (
                  <div className="grid grid-cols-5 gap-1">
                    {ORDER_TRACK_STEPS.map((st, idx) => {
                      const active = idx <= statusInfo.stepIndex;
                      return (
                        <div
                          key={st.key}
                          className={`h-1.5 rounded-full transition-colors ${statusInfo.status === 'COMPLETED' || idx < statusInfo.stepIndex
                            ? 'bg-emerald-400'
                            : active
                              ? 'bg-amber-400 animate-pulse'
                              : 'bg-white/10'
                            }`}
                        />
                      );
                    })}
                  </div>
                )}

                {items.length > 0 && (
                  <p className="text-[11px] text-stone-300 line-clamp-2 leading-snug">
                    {items.map((it) => `${it.qty}x ${it.name}`).join(', ')}
                  </p>
                )}

                <div className="flex items-center gap-1.5 pt-0.5">
                  <div
                    className={`flex-1 py-1.5 px-2.5 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 min-w-0 ${statusInfo.isCancelled
                      ? 'bg-rose-500/15 border-rose-500/35 text-rose-300'
                      : statusInfo.status === 'COMPLETED'
                        ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                        : statusInfo.status === 'READY'
                          ? 'bg-blue-500/15 border-blue-500/35 text-blue-300'
                          : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                      }`}
                  >
                    <PackageCheck className="w-3.5 h-3.5 flex-shrink-0" />
                    <span className="truncate">
                      {statusInfo.isCancelled
                        ? 'Rejected • Payment not received'
                        : statusInfo.status === 'COMPLETED'
                          ? 'Completed • Served & done'
                          : statusInfo.status === 'READY'
                            ? 'Ready • Pick up / serve'
                            : statusInfo.status === 'PREPARING'
                              ? 'Preparing • Cooking now'
                              : statusInfo.status === 'ACCEPTED'
                                ? 'Accepted • In kitchen queue'
                                : 'Order Sent • Awaiting confirm'}
                    </span>
                  </div>
                  {Array.isArray(ord.items) && ord.items.length > 0 && (
                    <button
                      type="button"
                      onClick={() => restoreOrderToCart(ord)}
                      className="py-1.5 px-2.5 rounded-lg bg-white/5 hover:bg-white/10 text-stone-200 border border-white/10 text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors flex-shrink-0"
                      title="Restore these items to cart"
                    >
                      <RotateCcw className="w-3 h-3 text-amber-400" />
                      <span>Reorder</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <div
      className={`fixed inset-0 z-50 flex justify-end overflow-hidden overscroll-none ${isDrawerVisible ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
    >
      {/* Backdrop */}
      <div
        className={`fixed inset-0 bg-black/80 backdrop-blur-sm transition-opacity duration-300 overscroll-none touch-none ${isDrawerVisible ? 'opacity-100' : 'opacity-0'
          }`}
        onClick={onClose}
      />

      {/* Slide-out Drawer */}
      <div
        className={`relative w-full max-w-md bg-[#0e0e14] border-l border-amber-900/20 h-full flex flex-col justify-between shadow-2xl z-10 overflow-hidden overscroll-none transform transition-transform duration-300 ease-out will-change-transform ${isDrawerVisible ? 'translate-x-0' : 'translate-x-full'
          }`}
      >
        {/* Drawer Header */}
        <div className="p-4 border-b border-amber-900/20 flex items-center justify-between bg-[#14110f] touch-none">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-amber-500" />
            <h2 className="font-display font-extrabold text-lg text-white">Your Order Cart</h2>
            <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 font-bold border border-amber-500/20">
              {cart.reduce((s, i) => s + i.quantity, 0)}
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Content Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-4">
          {cart.length === 0 ? (
            <div className="space-y-5">
              <div className="py-10 text-center text-stone-500">
                <ShoppingBag className="w-12 h-12 mx-auto mb-3 text-stone-600 stroke-[1.5]" />
                <p className="text-base font-bold text-stone-300">Your cart is empty</p>
                <p className="text-xs text-stone-500 mt-1">
                  Artisan burgers, stone pizzas &amp; signature coffees await!
                </p>
              </div>

              {renderTrackAndRecentOrders()}
            </div>
          ) : (
            <>
              {/* Order Mode & Context Section */}
              <div className="bg-[#14110f] rounded-2xl p-3.5 border border-amber-900/20 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-stone-300 font-bold">Order Type:</span>
                  <div className="flex items-center gap-1 bg-black/60 p-1 rounded-xl border border-amber-900/30">
                    {(tableNumber ? ['DINE_IN', 'TAKEAWAY', 'DELIVERY'] : ['TAKEAWAY', 'DELIVERY']).map((mode) => (
                      <button
                        key={mode}
                        onClick={() => handleOrderModeChange(mode)}
                        className={`px-3 py-1 rounded-lg text-[11px] font-bold uppercase transition-all ${orderMode === mode
                          ? 'bg-gradient-to-r from-amber-500 to-rose-600 text-white shadow-warm-amber'
                          : 'text-stone-400 hover:text-white'
                          }`}
                      >
                        {mode.replace('_', ' ')}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Locked QR Table Info (Read-Only, only when scanned from Table QR) */}
                {orderMode === 'DINE_IN' && tableNumber && (
                  <div className="pt-2 border-t border-amber-900/20 flex items-center justify-between">
                    <span className="text-xs text-stone-300 flex items-center gap-1.5 font-medium">
                      <QrCode className="w-4 h-4 text-amber-500" />
                      QR Verified Table:
                    </span>
                    <span className="px-3 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-xs font-extrabold text-amber-300">
                      Table #{tableNumber} (Locked)
                    </span>
                  </div>
                )}

                {/* Delivery Address & Geocheck */}
                {orderMode === 'DELIVERY' && (
                  <div className="pt-2 border-t border-amber-900/20 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-stone-300 flex items-center gap-1.5 font-medium">
                        <MapPin className="w-4 h-4 text-amber-500" />
                        Amb Delivery Location <span className="text-rose-400">*</span>
                      </span>
                      <button
                        type="button"
                        onClick={handleDetectLocation}
                        disabled={geoChecking}
                        className="text-[10px] text-amber-400 hover:text-amber-300 hover:underline flex items-center gap-1 font-bold transition-colors"
                      >
                        <Navigation className="w-3 h-3" />
                        {geoChecking ? 'Checking...' : 'Detect GPS (5km max)'}
                      </button>
                    </div>

                    <div>
                      <input
                        type="text"
                        placeholder="Ward / Street / Landmark in Amb..."
                        value={deliveryAddress}
                        onChange={(e) => {
                          setDeliveryAddress(e.target.value);
                          clearFieldError('address');
                        }}
                        className={`w-full bg-black/60 border rounded-lg px-3 py-2 text-xs text-white placeholder-stone-500 focus:outline-none transition-colors ${formErrors.address
                          ? 'border-rose-500 ring-1 ring-rose-500/50 bg-rose-500/10'
                          : 'border-amber-900/40 focus:border-amber-500'
                          }`}
                      />
                      {formErrors.address && (
                        <p className="text-[11px] text-rose-400 flex items-center gap-1 font-medium mt-1">
                          <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                          {formErrors.address}
                        </p>
                      )}
                    </div>

                    {/* Geofence result feedback */}
                    {customerLocation && (
                      <div
                        className={`text-[11px] p-2 rounded-lg flex items-center gap-1.5 ${customerLocation.distanceKm <= settings.maxDeliveryRadiusKm
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                          : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                          }`}
                      >
                        {customerLocation.distanceKm <= settings.maxDeliveryRadiusKm ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
                            <span>Great! You are within delivery range ({customerLocation.distanceKm} km from cafe).</span>
                          </>
                        ) : (
                          <>
                            <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                            <span>Too far: {customerLocation.distanceKm} km. Limit is {settings.maxDeliveryRadiusKm} km.</span>
                          </>
                        )}
                      </div>
                    )}

                    {geoError && (
                      <p className="text-[11px] text-rose-400">{geoError}</p>
                    )}
                  </div>
                )}

                {/* Customer Contact */}
                <div className="pt-2 border-t border-amber-900/20 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-stone-400">
                    <span className="font-medium">
                      Customer Info {orderMode === 'DINE_IN' ? <span className="text-stone-500 font-normal">(Optional)</span> : <span className="text-rose-400 font-bold">*</span>}
                    </span>
                    {orderMode === 'DELIVERY' && <span className="text-[10px] text-amber-500/90 font-medium">For delivery driver</span>}
                    {orderMode === 'TAKEAWAY' && <span className="text-[10px] text-amber-500/90 font-medium">For pickup call</span>}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <input
                        type="text"
                        placeholder={orderMode === 'DINE_IN' ? 'Your Name (Optional)' : 'Your Name *'}
                        value={customerInfo.name}
                        onChange={(e) => {
                          setCustomerInfo({ ...customerInfo, name: e.target.value });
                          clearFieldError('name');
                        }}
                        className={`w-full bg-black/60 border rounded-lg px-3 py-1.5 text-xs text-white placeholder-stone-500 focus:outline-none transition-colors ${formErrors.name
                          ? 'border-rose-500 ring-1 ring-rose-500/50 bg-rose-500/10'
                          : 'border-amber-900/40 focus:border-amber-500'
                          }`}
                      />
                      {formErrors.name && (
                        <p className="text-[10px] text-rose-400 flex items-center gap-1 font-medium mt-1">
                          <AlertCircle className="w-3 h-3 flex-shrink-0" />
                          {formErrors.name}
                        </p>
                      )}
                    </div>

                    <div>
                      <input
                        type="tel"
                        maxLength={10}
                        placeholder={orderMode === 'DINE_IN' ? '10-digit Phone (Opt)' : '10-digit Phone *'}
                        value={customerInfo.phone}
                        onChange={(e) => {
                          const val = e.target.value.replace(/\D/g, '');
                          setCustomerInfo({ ...customerInfo, phone: val });
                          clearFieldError('phone');
                        }}
                        className={`w-full bg-black/60 border rounded-lg px-3 py-1.5 text-xs text-white placeholder-stone-500 focus:outline-none transition-colors ${formErrors.phone
                          ? 'border-rose-500 ring-1 ring-rose-500/50 bg-rose-500/10'
                          : 'border-amber-900/40 focus:border-amber-500'
                          }`}
                      />
                      {formErrors.phone && (
                        <p className="text-[10px] text-rose-400 flex items-center gap-1 font-medium mt-1">
                          <AlertCircle className="w-3 h-3 flex-shrink-0" />
                          {formErrors.phone}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Items List */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs text-stone-400">
                  <span className="font-bold text-stone-300">Selected Items</span>
                  <button
                    onClick={clearCart}
                    className="text-stone-500 hover:text-rose-400 flex items-center gap-1 text-[11px] transition-colors"
                  >
                    <Trash2 className="w-3 h-3" /> Clear
                  </button>
                </div>

                {cart.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-[#14110f] border border-amber-900/20"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={item.image}
                        alt={item.name}
                        className="w-11 h-11 rounded-lg object-cover flex-shrink-0 border border-amber-900/20"
                      />
                      <div className="min-w-0">
                        <h4 className="text-xs font-bold text-stone-200 truncate">
                          {item.name}
                        </h4>
                        <p className="text-xs text-amber-400 font-bold">
                          ₹{item.price * item.quantity}
                        </p>
                      </div>
                    </div>

                    {/* Stepper */}
                    <div className="flex items-center gap-1.5 bg-black/60 border border-amber-900/30 rounded-lg p-0.5">
                      <button
                        onClick={() => updateQuantity(item.id, -1)}
                        className="w-6 h-6 rounded bg-white/10 hover:bg-amber-500/20 text-white flex items-center justify-center transition-colors"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-4 text-center text-xs font-bold text-white">
                        {item.quantity}
                      </span>
                      <button
                        onClick={() => updateQuantity(item.id, 1)}
                        className="w-6 h-6 rounded bg-white/10 hover:bg-amber-500/20 text-white flex items-center justify-center transition-colors"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Promo / Auto-Offer Section (Respects Google Sheet offer_mode: AUTO vs MANUAL) */}
              {(offerApplyMode === 'MANUAL' || (appliedCoupon && discountAmount > 0) || nextOfferHint) && (
                <div className="bg-[#14110f] p-3 rounded-2xl border border-amber-900/20">
                  {offerApplyMode === 'MANUAL' && (
                    <form onSubmit={handleApplyPromo} className="flex gap-2">
                      <div className="relative flex-grow">
                        <Tag className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                        <input
                          type="text"
                          placeholder="Enter Promo Code"
                          value={inputCoupon}
                          onChange={(e) => setInputCoupon(e.target.value.toUpperCase())}
                          className="w-full bg-black/60 border border-amber-900/30 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white uppercase placeholder-stone-500 focus:outline-none focus:border-amber-500"
                        />
                      </div>
                      <button
                        type="submit"
                        className="px-4 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500 text-xs font-bold text-amber-300 hover:text-white transition-colors"
                      >
                        Apply
                      </button>
                    </form>
                  )}

                  {couponError && offerApplyMode === 'MANUAL' && (
                    <p className="text-[11px] text-rose-400 mt-1.5">{couponError}</p>
                  )}

                  {!appliedCoupon && nextOfferHint && (
                    <p className="text-[11px] text-amber-300/90">
                      {nextOfferHint}
                    </p>
                  )}

                  {appliedCoupon && discountAmount > 0 && (
                    <div className={`${offerApplyMode === 'MANUAL' ? 'mt-2 ' : ''}p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between text-xs text-emerald-400`}>
                      <span>
                        {isAutoAppliedOffer ? 'Auto-Applied: ' : 'Code '}
                        <strong>{appliedCoupon.code}</strong> (-₹{discountAmount})
                      </span>
                      {offerApplyMode === 'MANUAL' && (
                        <button
                          onClick={removeCoupon}
                          className="text-stone-400 hover:text-white"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {renderTrackAndRecentOrders()}
            </>
          )}
        </div>

        {/* Drawer Footer (Bill Breakdown & Action) */}
        {cart.length > 0 && (
          <div className="p-4 bg-[#14110f] border-t border-amber-900/20 space-y-3">
            {/* Bill Rows */}
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-stone-400">
                <span>Subtotal</span>
                <span>₹{subtotal}</span>
              </div>

              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-400">
                  <span>Offer Discount</span>
                  <span>-₹{discountAmount}</span>
                </div>
              )}

              {orderMode === 'DELIVERY' && (
                <div className="flex justify-between text-stone-400">
                  <span>Delivery Charge</span>
                  <span>{deliveryCharge === 0 ? 'FREE' : `₹${deliveryCharge}`}</span>
                </div>
              )}

              <div className="flex justify-between text-base font-extrabold text-white pt-2 border-t border-amber-900/20">
                <span>Total Payable</span>
                <span className="text-amber-400">₹{totalAmount}</span>
              </div>
            </div>

            {/* Validation Alert Summary */}
            {Object.keys(formErrors).length > 0 && (
              <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2 font-semibold">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>Please fill in {Object.values(formErrors)[0]}</span>
              </div>
            )}

            {/* Store Closed Warning */}
            {!isStoreOpen && (
              <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-center gap-2 font-semibold">
                <AlertCircle className="w-4 h-4 flex-shrink-0 text-amber-400" />
                <span>Cafe Seven is currently resting ({formatCafeTimeDisplay(settings.openTime, '9:30 AM')} – {formatCafeTimeDisplay(settings.closeTime, '9:30 PM')})</span>
              </div>
            )}

            {isDeliveryBlocked && (
              <p className="text-[11px] text-rose-400 text-center font-medium">
                ⚠️ Address outside 5km delivery radius of Cafe Seven, Amb
              </p>
            )}

            {/* Proceed to Payment or Direct Counter Order Button */}
            <button
              onClick={handleProceedToPayment}
              disabled={!isStoreOpen || isDeliveryBlocked || isPlacingDirectOrder}
              className={`w-full py-3.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2 shadow-warm-amber transition-all active:scale-[0.98] ${isStoreOpen && !isDeliveryBlocked && !isPlacingDirectOrder
                ? 'bg-gradient-to-r from-amber-500 to-rose-600 text-white hover:brightness-110'
                : 'bg-white/10 text-gray-500 cursor-not-allowed'
                }`}
            >
              <span>
                {isUpiEnabled
                  ? `Pay ₹${totalAmount} & Place Order`
                  : isPlacingDirectOrder
                    ? 'Sending Order to Kitchen...'
                    : `Place Order • ₹${totalAmount} (${orderMode === 'DELIVERY' ? 'Payment at Delivery' : 'Payment at Counter'})`}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Developer Attribution Footer inside Cart */}
        <div className="px-4 py-2.5 bg-[#0b0908] border-t border-white/5 text-center text-[11px] text-stone-400">
          Developed by{' '}
          <a
            href={DEVELOPER_WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-amber-400 hover:text-amber-300 hover:underline transition-colors"
          >
            Ankit Thakur
          </a>
        </div>
      </div>
    </div>
  );
}
