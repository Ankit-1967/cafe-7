/**
 * Shared order item parsing & status metadata helpers for Admin, Receipt & Live Tracker.
 */

export function parseOrderItems(items, itemsSummary) {
  if (Array.isArray(items) && items.length > 0) {
    return items.map((item) => {
      const qty = Number(item.quantity) || 1;
      const unitPrice = Number(item.price) || 0;
      return {
        qty,
        name: String(item.name || 'Menu Item'),
        lineTotal: unitPrice * qty,
      };
    });
  }

  const raw = String(itemsSummary || '').trim();
  if (!raw) return [];

  // Split only at ", <digits>x " boundaries so parentheses/commas inside item names stay intact
  const parts = raw.split(/,\s*(?=\d+x\s+)/i);
  return parts
    .map((part) => {
      const trimmed = part.trim();
      const match = trimmed.match(/^(\d+)x\s+(.+?)(?:\s*\((?:₹|Rs\.?\s*)?([\d,.]+)\))?$/i);
      if (match) {
        const qty = Number(match[1]) || 1;
        const name = match[2].trim();
        const lineTotal = match[3] ? Number(match[3].replace(/,/g, '')) : null;
        return { qty, name, lineTotal };
      }
      return { qty: 1, name: trimmed, lineTotal: null };
    })
    .filter((entry) => entry.name);
}

export function getOrderPriceBreakdown(order) {
  if (!order) {
    return { subtotal: 0, discountAmount: 0, deliveryCharge: 0, totalAmount: 0, couponCode: '' };
  }
  const totalAmount = Number(order.totalAmount ?? order.total_amount) || 0;
  const discountAmount = Number(order.discountAmount ?? order.discount_amount) || 0;
  const deliveryCharge = Number(order.deliveryCharge ?? order.delivery_fee) || 0;
  const rawSubtotal = Number(order.subtotal) || 0;
  const subtotal =
    rawSubtotal > 0 ? rawSubtotal : Math.max(0, totalAmount + discountAmount - deliveryCharge);
  const couponRaw = String(order.couponApplied ?? order.coupon_applied ?? '').trim();
  const couponCode = couponRaw && couponRaw !== 'NONE' ? couponRaw : '';

  return { subtotal, discountAmount, deliveryCharge, totalAmount, couponCode };
}

export const ORDER_TRACK_STEPS = [
  { key: 'NEW', label: 'Order Sent', desc: 'Awaiting counter confirmation & UPI check' },
  { key: 'ACCEPTED', label: 'Order Accepted', desc: 'Confirmed by Cafe 7 counter' },
  { key: 'PREPARING', label: 'Preparing', desc: 'Your food is being freshly cooked' },
  { key: 'READY', label: 'Ready', desc: 'Ready for pickup / table / dispatch' },
  { key: 'COMPLETED', label: 'Completed', desc: 'Order served & completed' },
];

export function getOrderStatusInfo(orderStatus) {
  const status = String(orderStatus || 'NEW').trim().toUpperCase();
  if (status === 'CANCELLED' || status === 'REJECTED') {
    return {
      status,
      isCancelled: true,
      stepIndex: -1,
      badgeLabel: 'Rejected / Cancelled',
      badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    };
  }
  const idx = ORDER_TRACK_STEPS.findIndex((s) => s.key === status);
  const resolvedIdx = idx >= 0 ? idx : 0;
  const step = ORDER_TRACK_STEPS[resolvedIdx];

  const badgeClasses = {
    NEW: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    ACCEPTED: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    PREPARING: 'bg-orange-500/20 text-orange-300 border-orange-500/40',
    READY: 'bg-blue-500/20 text-blue-300 border-blue-500/40',
    COMPLETED: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  };

  return {
    status,
    isCancelled: false,
    stepIndex: resolvedIdx,
    badgeLabel: step.label,
    badgeClass: badgeClasses[status] || badgeClasses.NEW,
  };
}
