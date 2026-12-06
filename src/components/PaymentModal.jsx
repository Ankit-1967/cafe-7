import React, { useState, useEffect } from 'react';
import { useCafe } from '../context/CafeContext';
import { buildDynamicUpiUrl, generateQrDataUrl } from '../utils/upiUtils';
import {
  X,
  ShieldCheck,
  ExternalLink,
  Lock,
  ArrowRight,
  Clock
} from 'lucide-react';

const PAYMENT_VERIFY_DELAY_MS = 10000;

export default function PaymentModal({ isOpen, onClose, onPaymentConfirmed }) {
  const {
    settings,
    totalAmount,
    cart,
    orderMode,
    tableNumber,
    deliveryAddress,
    customerInfo,
    appliedCoupon,
    subtotal,
    discountAmount,
    deliveryCharge,
    recordOrder,
    clearCart,
    submitOrderToSheet
  } = useCafe();

  const [orderId] = useState(() => `C7-${Math.floor(1000 + Math.random() * 9000)}`);
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState('');
  const [upiUrl, setUpiUrl] = useState('');
  const [timerSeconds, setTimerSeconds] = useState(300); // 5 minutes countdown
  const [hasInitiatedPayment, setHasInitiatedPayment] = useState(false);
  const [qrPaidChecked, setQrPaidChecked] = useState(false);
  const [verifyStartedAt, setVerifyStartedAt] = useState(null);
  const [verifySecondsLeft, setVerifySecondsLeft] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Reset payment confirmation lock & timer each time modal opens
  useEffect(() => {
    if (isOpen) {
      setHasInitiatedPayment(false);
      setQrPaidChecked(false);
      setVerifyStartedAt(null);
      setVerifySecondsLeft(0);
      setTimerSeconds(300);
    }
  }, [isOpen]);

  // Real-clock 10s verification countdown (continues accurately while user is in UPI app)
  useEffect(() => {
    if (!isOpen || !verifyStartedAt) {
      setVerifySecondsLeft(0);
      return;
    }

    const updateRemaining = () => {
      const elapsed = Date.now() - verifyStartedAt;
      const secs = Math.max(0, Math.ceil((PAYMENT_VERIFY_DELAY_MS - elapsed) / 1000));
      setVerifySecondsLeft(secs);
    };

    updateRemaining();
    const id = setInterval(updateRemaining, 250);
    const onVisible = () => updateRemaining();
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [isOpen, verifyStartedAt]);

  // Generate dynamic QR code on modal open
  useEffect(() => {
    if (isOpen && totalAmount > 0) {
      const url = buildDynamicUpiUrl({
        upiId: settings.upiId,
        upiName: settings.upiName,
        amount: totalAmount,
        orderId,
      });
      setUpiUrl(url);

      generateQrDataUrl(url).then((dataUrl) => {
        setQrCodeDataUrl(dataUrl);
      });
    }
  }, [isOpen, totalAmount, settings, orderId]);

  // Countdown timer
  useEffect(() => {
    if (!isOpen) return;
    const interval = setInterval(() => {
      setTimerSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [isOpen]);

  if (!isOpen) return null;

  const formatTimer = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const hasStartedPayAction = hasInitiatedPayment || qrPaidChecked;
  const canConfirmOrder = hasStartedPayAction && verifyStartedAt !== null && verifySecondsLeft === 0;

  const handlePayAppClick = () => {
    setHasInitiatedPayment(true);
    setVerifyStartedAt((prev) => prev || Date.now());
  };

  const handleQrCheckboxChange = (checked) => {
    setQrPaidChecked(checked);
    if (checked) {
      setVerifyStartedAt((prev) => prev || Date.now());
    } else if (!hasInitiatedPayment) {
      setVerifyStartedAt(null);
    }
  };

  const handleConfirmOrder = async () => {
    if (!canConfirmOrder || isSubmitting) return;
    setIsSubmitting(true);

    // Build itemized string
    const itemsSummary = cart
      .map((i) => `${i.quantity}x ${i.name} (₹${i.price * i.quantity})`)
      .join(', ');

    const newOrder = {
      id: orderId,
      timestamp: new Date().toISOString(),
      orderType: orderMode,
      tableOrAddress:
        orderMode === 'DINE_IN'
          ? `Table ${tableNumber || 'Dine-In'}`
          : orderMode === 'DELIVERY'
            ? (deliveryAddress || 'Amb Local Delivery')
            : 'Counter Takeaway',
      customerName: customerInfo.name || 'Cafe Customer',
      customerPhone: customerInfo.phone || 'N/A',
      items: cart,
      itemsSummary,
      subtotal,
      discountAmount,
      deliveryCharge,
      totalAmount,
      couponApplied: appliedCoupon?.code || 'NONE',
      upiUtr: 'UPI_DIRECT',
      paymentStatus: 'PAID_VERIFY_COUNTER',
      orderStatus: 'NEW', // Kitchen status
    };

    // 1. Preserve order locally before sheet dispatch (keep cart intact so amount never drops to ₹0 while open)
    recordOrder(newOrder);

    // 2. Dispatch to live Google Sheet (appends order row & triggers Admin Chrome push)
    try {
      await submitOrderToSheet(newOrder);
    } catch (err) {
      console.warn('Google Sheet live dispatch error, order preserved locally:', err);
    }

    // 3. Clear cart & open success modal together so PaymentModal never flashes ₹0.00
    clearCart();
    setIsSubmitting(false);
    onPaymentConfirmed(newOrder);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/85 backdrop-blur-md"
        onClick={onClose}
      />

      {/* Modal Dialog */}
      <div className="relative w-full max-w-lg bg-[#0e0e14] border border-white/10 rounded-3xl shadow-2xl p-6 z-10 max-h-[90vh] overflow-y-auto">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-1.5 rounded-full bg-white/10 text-gray-400 hover:text-white transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="text-center mb-5">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 text-xs font-bold mb-2">
            <Lock className="w-3.5 h-3.5 text-amber-500" />
            Locked Amount Payment • {orderId}
          </div>
          <h2 className="font-display font-extrabold text-2xl text-white">
            Scan & Pay via UPI
          </h2>
          <div className="mt-1 flex items-center justify-center gap-2 text-xs text-stone-400">
            <span>QR expires in:</span>
            <span className="font-mono font-bold text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded border border-amber-400/20">
              {formatTimer(timerSeconds)}
            </span>
          </div>
        </div>

        {/* Dynamic Amount Box */}
        <div className="bg-gradient-to-r from-[#1c120c] via-[#14110f] to-[#1c120c] p-4 rounded-2xl border border-amber-500/30 text-center mb-5 shadow-warm-amber">
          <p className="text-xs text-stone-400 uppercase tracking-wider font-semibold">
            Exact Bill Amount
          </p>
          <div className="font-display font-black text-4xl text-amber-400 tracking-tight mt-0.5">
            ₹{totalAmount}.00
          </div>
          <p className="text-[11px] text-stone-400 mt-1">
            Pay directly to: <strong className="text-stone-200">{settings.upiName}</strong>
          </p>
        </div>

        {/* QR Code Container */}
        <div className="flex flex-col items-center justify-center mb-5">
          <div className="p-3 bg-white rounded-2xl shadow-xl border-4 border-amber-500/30 relative group">
            {qrCodeDataUrl ? (
              <img
                src={qrCodeDataUrl}
                alt="UPI Payment QR"
                className="w-52 h-52 object-contain"
              />
            ) : (
              <div className="w-52 h-52 flex items-center justify-center text-stone-500 text-xs">
                Generating QR...
              </div>
            )}
            <div className="absolute inset-0 bg-black/80 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs font-bold p-4 text-center">
              Scan with any UPI App (GPay, PhonePe, Paytm, BHIM)
            </div>
          </div>

          {/* Mobile Direct UPI Intent Link */}
          <div className="w-full mt-3 space-y-2.5">
            <a
              href={upiUrl}
              onClick={handlePayAppClick}
              className={`w-full py-3 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all border ${hasInitiatedPayment
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                  : 'bg-gradient-to-r from-amber-500/25 to-orange-500/20 hover:from-amber-500/35 hover:to-orange-500/30 text-amber-300 border-amber-500/50 shadow-warm-amber'
                }`}
            >
              <ExternalLink className="w-3.5 h-3.5 text-amber-400" />
              <span>{hasInitiatedPayment ? 'UPI App Opened ✓ — Tap Again to Retry' : 'Tap to Pay in UPI App'}</span>
            </a>

            {/* Fallback confirmation for customers who scanned QR from a second device */}
            <label className="flex items-center justify-center gap-2 text-[11px] text-stone-400 cursor-pointer select-none pt-0.5">
              <input
                type="checkbox"
                checked={qrPaidChecked}
                onChange={(e) => handleQrCheckboxChange(e.target.checked)}
                className="w-3.5 h-3.5 rounded accent-amber-500"
              />
              <span>Scanned QR &amp; paid from another phone</span>
            </label>

            <p className="text-[11px] text-amber-300/90 text-center leading-relaxed px-1 pt-1">
              After paying in GPay / PhonePe / Paytm, return to this screen and tap{' '}
              <strong className="text-white">Confirm Payment &amp; Place Order</strong> to send your order.
            </p>
          </div>
        </div>

        {/* Confirm & Place Order (Disabled until payment initiated + 10s verification wait) */}
        <div className="space-y-3">
          <button
            type="button"
            onClick={handleConfirmOrder}
            disabled={isSubmitting || !canConfirmOrder}
            className={`w-full py-3.5 rounded-xl font-extrabold text-sm flex items-center justify-center gap-2 transition-all ${!isSubmitting && canConfirmOrder
                ? 'bg-gradient-to-r from-amber-500 to-rose-600 text-white hover:brightness-110 active:scale-[0.98] shadow-warm-amber'
                : 'bg-white/10 text-stone-500 border border-white/10 cursor-not-allowed opacity-75'
              }`}
          >
            {isSubmitting ? (
              <span>Sending Order to Kitchen...</span>
            ) : !hasStartedPayAction ? (
              <>
                <Lock className="w-4 h-4 text-stone-400" />
                <span>Complete UPI Payment Above</span>
              </>
            ) : verifySecondsLeft > 0 ? (
              <>
                <Clock className="w-4 h-4 text-amber-400 animate-pulse" />
                <span>Verifying Payment ({verifySecondsLeft}s)...</span>
              </>
            ) : (
              <>
                <ShieldCheck className="w-4 h-4 text-emerald-300" />
                <span>Confirm Payment &amp; Place Order</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
