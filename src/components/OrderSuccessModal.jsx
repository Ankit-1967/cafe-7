import React, { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { useCafe } from '../context/CafeContext';
import { normalizeWhatsAppPhone } from '../utils/geoUtils';
import { parseOrderItems, getOrderPriceBreakdown } from '../utils/orderUtils';
import { CheckCircle2, MessageCircle, ShieldCheck, PackageCheck } from 'lucide-react';

export default function OrderSuccessModal({ order, onClose, onViewOrdersInCart }) {
  const { settings } = useCafe();

  useEffect(() => {
    if (order) {
      // Fire celebratory confetti
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#ff2e55', '#ff7a1a', '#ffffff', '#ffd166'],
      });
    }
  }, [order]);

  if (!order) return null;

  const isUnpaidOrder =
    order.paymentStatus === 'PAYMENT_PENDING_UNPAID' || order.upiUtr === 'PAY_LATER';
  const hasBankUtr = /^\d{12}$/.test(order.upiUtr || '');
  const paymentLabel = hasBankUtr
    ? order.upiUtr
    : isUnpaidOrder
      ? (order.orderType === 'DELIVERY' ? 'Payment at Delivery' : 'Payment at Counter')
      : 'Paid via UPI';

  // Build pre-filled WhatsApp message URL
  const buildWhatsAppUrl = () => {
    const text =
      `🛎️ *CAFE 7 ORDER CONFIRMATION*\n` +
      `━━━━━━━━━━━━━━━━━━━\n` +
      `🆔 *Order ID:* ${order.id}\n` +
      `📍 *Type:* ${order.orderType} (${order.tableOrAddress})\n` +
      `👤 *Customer:* ${order.customerName} (${order.customerPhone})\n` +
      `🛒 *Items:*\n${order.itemsSummary}\n` +
      `━━━━━━━━━━━━━━━━━━━\n` +
      `💵 *${isUnpaidOrder ? 'Total Payable' : 'Total Paid'}:* ₹${order.totalAmount}\n` +
      (hasBankUtr ? `🔑 *Bank UTR:* ${order.upiUtr}\n` : `💳 *Payment:* ${paymentLabel}\n`) +
      `⏱️ *Time:* ${new Date(order.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}\n` +
      `━━━━━━━━━━━━━━━━━━━\n` +
      `_Please prepare my order at Cafe 7, Amb!_`;

    const waPhone = normalizeWhatsAppPhone(settings.whatsappPhone1);
    return `https://wa.me/${waPhone}?text=${encodeURIComponent(text)}`;
  };

  const parsedItems = parseOrderItems(order.items, order.itemsSummary);
  const priceInfo = getOrderPriceBreakdown(order);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/90 backdrop-blur-md"
        onClick={onClose}
      />

      {/* Modal Dialog */}
      <div className="relative w-full max-w-md bg-[#0e0e14] border border-[#ff2e55]/30 rounded-3xl shadow-2xl p-6 z-10 text-center max-h-[90vh] overflow-y-auto">
        {/* Success Icon */}
        <div className="w-16 h-16 rounded-full bg-emerald-500/15 border-2 border-emerald-500 flex items-center justify-center mx-auto mb-4 text-emerald-400 shadow-lg shadow-emerald-500/20">
          <CheckCircle2 className="w-8 h-8" />
        </div>

        <h2 className="font-display font-extrabold text-2xl text-white">
          Order Placed Successfully!
        </h2>
        <p className="text-xs text-gray-400 mt-1 mb-5">
          Sent directly to the kitchen counter at Cafe 7, Amb.
        </p>

        {/* Order Receipt Card */}
        <div className="bg-[#14141d] rounded-2xl p-4 border border-white/5 text-left text-xs space-y-2 mb-5">
          <div className="flex justify-between border-b border-white/10 pb-2">
            <span className="text-gray-400">Order ID</span>
            <span className="font-mono font-bold text-white">{order.id}</span>
          </div>

          <div className="flex justify-between">
            <span className="text-gray-400">Mode</span>
            <span className="font-bold text-[#ff2e55]">{order.orderType} ({order.tableOrAddress})</span>
          </div>

          {/* Itemized List */}
          <div className="pt-2 border-t border-white/10">
            <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1.5">
              Items ({parsedItems.length})
            </p>
            {parsedItems.length > 0 ? (
              <ul className="space-y-1">
                {parsedItems.map((item, idx) => (
                  <li key={idx} className="flex justify-between gap-2 text-[11px] text-gray-200">
                    <span>
                      <strong className="text-amber-400">{item.qty}x</strong> {item.name}
                    </span>
                    {item.lineTotal !== null && (
                      <span className="font-mono text-gray-300 flex-shrink-0">₹{item.lineTotal}</span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[11px] text-gray-400">{order.itemsSummary}</p>
            )}
          </div>

          {/* Discount & Total Breakdown */}
          <div className="pt-2 border-t border-white/10 space-y-1 text-[11px]">
            {(priceInfo.discountAmount > 0 || priceInfo.deliveryCharge > 0) && (
              <div className="flex justify-between text-gray-400">
                <span>Subtotal</span>
                <span className="font-mono">₹{priceInfo.subtotal}</span>
              </div>
            )}
            {priceInfo.discountAmount > 0 && (
              <div className="flex justify-between text-emerald-400 font-semibold">
                <span>Discount{priceInfo.couponCode ? ` (${priceInfo.couponCode})` : ''}</span>
                <span className="font-mono">-₹{priceInfo.discountAmount}</span>
              </div>
            )}
            {priceInfo.deliveryCharge > 0 && (
              <div className="flex justify-between text-gray-400">
                <span>Delivery Fee</span>
                <span className="font-mono">+₹{priceInfo.deliveryCharge}</span>
              </div>
            )}
            <div className="flex justify-between pt-1 border-t border-white/5 text-xs">
              <span className="text-gray-300 font-bold">
                {isUnpaidOrder ? 'Total Payable' : 'Total Paid'}
              </span>
              <span className="font-mono font-bold text-amber-400">₹{order.totalAmount}</span>
            </div>
          </div>

          <div className="flex justify-between pt-1">
            <span className="text-gray-400">
              {hasBankUtr ? 'Payment Ref (UTR)' : 'Payment'}
            </span>
            <span className={`font-mono ${isUnpaidOrder ? 'text-amber-400' : 'text-emerald-400'}`}>
              {paymentLabel}
            </span>
          </div>
        </div>

        {/* Payment at Counter / Live Kitchen Alert Badge */}
        {isUnpaidOrder && (
          <div className="bg-amber-500/15 border border-amber-500/40 rounded-xl p-3 mb-3 text-xs text-amber-200 font-bold">
            💵 {order.orderType === 'DELIVERY'
              ? `Payment at Delivery: Please pay ₹${order.totalAmount} when your order arrives.`
              : `Payment at Counter: Please pay ₹${order.totalAmount} at the Cafe 7 counter.`}
          </div>
        )}

        <div className="bg-[#ff2e55]/10 border border-[#ff2e55]/20 rounded-xl p-2.5 mb-5 flex items-center justify-center gap-2 text-xs text-rose-300">
          <ShieldCheck className="w-4 h-4 text-[#ff2e55]" />
          <span>Order sent live to Cafe 7 Kitchen &amp; Admin alerts.</span>
        </div>

        {/* Actions */}
        <div className="space-y-2.5">
          {onViewOrdersInCart && (
            <button
              type="button"
              onClick={onViewOrdersInCart}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-rose-600 hover:brightness-110 text-white font-extrabold text-xs flex items-center justify-center gap-2 transition-all shadow-warm-amber"
            >
              <PackageCheck className="w-4 h-4" />
              <span>Track Status in Cart</span>
            </button>
          )}

          <a
            href={buildWhatsAppUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors shadow-lg shadow-emerald-900/30"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Open Cafe 7 WhatsApp Receipt</span>
          </a>

          <button
            onClick={onClose}
            className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-gray-300 text-xs font-semibold transition-colors"
          >
            Back to Menu
          </button>
        </div>
      </div>
    </div>
  );
}
