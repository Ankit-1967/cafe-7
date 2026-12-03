import React, { useState, useEffect, useCallback } from 'react';
import { useCafe } from '../context/CafeContext';
import {
  parseOrderItems,
  getOrderPriceBreakdown,
  ORDER_TRACK_STEPS,
  getOrderStatusInfo,
} from '../utils/orderUtils';
import {
  X,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Clock,
  Phone,
  Tag,
  PackageCheck,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';

export default function OrderTrackerModal({ isOpen, onClose, initialOrderId = '', onOpenCart }) {
  const {
    trackedOrderId,
    setTrackedOrderId,
    fetchTrackOrder,
    clientOrders,
    restoreOrderToCart,
    settings,
  } = useCafe();

  const recentOrders = clientOrders.slice(0, 3);

  const [activeOrderId, setActiveOrderId] = useState(
    () => (initialOrderId || trackedOrderId || recentOrders[0]?.id || '').trim().toUpperCase()
  );
  const [fetchedOrder, setFetchedOrder] = useState(null);
  const [statusError, setStatusError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState('');

  // Only re-seed selected order when the modal opens or initialOrderId changes
  useEffect(() => {
    if (!isOpen) return;
    const seed = (initialOrderId || trackedOrderId || clientOrders[0]?.id || '').trim().toUpperCase();
    if (seed) {
      setActiveOrderId(seed);
      setStatusError('');
    } else {
      setActiveOrderId('');
      setFetchedOrder(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialOrderId]);

  const loadOrder = useCallback(
    async (idToFetch, silent = false) => {
      const clean = String(idToFetch || '').trim().toUpperCase();
      if (!clean) return;
      if (!silent) setIsLoading(true);
      setStatusError('');

      const res = await fetchTrackOrder(clean);
      if (res.found && res.order) {
        setFetchedOrder(res.order);
        setTrackedOrderId(clean);
        try {
          localStorage.setItem('cafe7_last_order_id', clean);
        } catch {
          // ignore
        }
        setLastUpdated(
          new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
        );
      } else {
        setFetchedOrder(null);
        setStatusError(res.error || `Order ${clean} not found.`);
      }
      if (!silent) setIsLoading(false);
    },
    [fetchTrackOrder, setTrackedOrderId]
  );

  const cachedSelectedOrder =
    recentOrders.find((o) => String(o.id || '').trim().toUpperCase() === activeOrderId) ||
    (String(fetchedOrder?.id || '').trim().toUpperCase() === activeOrderId ? fetchedOrder : null);

  const order =
    fetchedOrder && String(fetchedOrder.id || '').trim().toUpperCase() === activeOrderId
      ? { ...(cachedSelectedOrder || {}), ...fetchedOrder }
      : cachedSelectedOrder;

  const activeOrderStatus = String(order?.orderStatus || 'NEW').toUpperCase();

  // Fetch on open / order switch and auto-poll every 5s while order is in progress
  useEffect(() => {
    if (!isOpen || !activeOrderId) return;
    loadOrder(activeOrderId, false);

    const isTerminal =
      activeOrderStatus === 'COMPLETED' ||
      activeOrderStatus === 'CANCELLED' ||
      activeOrderStatus === 'REJECTED';
    if (isTerminal) return;

    const timer = setInterval(() => {
      loadOrder(activeOrderId, true);
    }, 5000);
    return () => clearInterval(timer);
  }, [isOpen, activeOrderId, activeOrderStatus, loadOrder]);

  if (!isOpen) return null;

  const statusInfo = order ? getOrderStatusInfo(order.orderStatus) : null;
  const parsedItems = order ? parseOrderItems(order.items, order.itemsSummary) : [];
  const priceInfo = order ? getOrderPriceBreakdown(order) : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/85 backdrop-blur-md" onClick={onClose} />

      <div className="relative w-full max-w-md bg-[#0e0e14] border border-amber-500/30 rounded-3xl shadow-2xl p-5 sm:p-6 z-10 max-h-[90vh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Order Tracker"
          className="absolute top-4 right-4 p-1.5 rounded-full bg-white/10 text-stone-400 hover:text-white transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Title */}
        <div className="mb-4 pr-8">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold mb-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
            LIVE 5s ORDER TRACKER
          </div>
          <h2 className="font-display font-extrabold text-xl text-white flex items-center gap-2">
            <PackageCheck className="w-5 h-5 text-amber-400" />
            <span>Track Your Order</span>
          </h2>
        </div>

        {/* Client-Side Safe-Zone Cached Orders Switcher (Last 3 by default) */}
        {recentOrders.length > 0 && (
          <div className="mb-4 bg-[#14110f] border border-white/10 rounded-2xl p-3">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                Recent Orders on This Device ({recentOrders.length})
              </span>
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {recentOrders.map((cOrd) => {
                const cInfo = getOrderStatusInfo(cOrd.orderStatus);
                const isSelected =
                  String(order?.id || activeOrderId).toUpperCase() ===
                  String(cOrd.id || '').toUpperCase();
                return (
                  <button
                    key={cOrd.id}
                    type="button"
                    onClick={() => setActiveOrderId(String(cOrd.id || '').trim().toUpperCase())}
                    className={`flex-shrink-0 text-left px-2.5 py-1.5 rounded-xl border transition-all ${isSelected
                      ? 'bg-amber-500/15 border-amber-400/60 text-white'
                      : 'bg-black/40 border-white/10 text-stone-300 hover:border-amber-500/30'
                      }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-bold text-[11px]">#{cOrd.id}</span>
                      <span className="text-[10px] text-amber-400 font-bold">₹{cOrd.totalAmount}</span>
                    </div>
                    <div className="text-[9px] text-stone-400 mt-0.5 truncate max-w-[110px]">
                      {cInfo.badgeLabel}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {statusError && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 font-semibold mb-4">
            {statusError}
          </div>
        )}

        {!order && !statusError && (
          <div className="p-6 rounded-2xl bg-[#14110f] border border-white/10 text-center space-y-2">
            <PackageCheck className="w-8 h-8 text-stone-500 mx-auto" />
            <p className="text-sm font-bold text-stone-200">
              {isLoading ? 'Loading Live Order Status...' : 'No Recent Orders Yet'}
            </p>
            <p className="text-xs text-stone-400">
              {isLoading
                ? 'Checking kitchen status from Cafe 7...'
                : 'Your placed orders appear here automatically with live kitchen updates.'}
            </p>
          </div>
        )}

        {order && statusInfo && (
          <div className="space-y-4">
            {/* Order Header Banner */}
            <div className="bg-[#14110f] border border-white/10 rounded-2xl p-3.5 flex items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-black text-sm text-white">#{order.id}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusInfo.badgeClass}`}>
                    {statusInfo.badgeLabel}
                  </span>
                </div>
                <p className="text-[11px] text-stone-400 mt-1 flex items-center gap-1.5">
                  <Clock className="w-3 h-3 text-amber-400" />
                  <span>
                    {order.orderType} {lastUpdated ? `• Updated ${lastUpdated}` : ''}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => loadOrder(order.id, false)}
                disabled={isLoading}
                className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-amber-400 border border-white/10"
                title="Refresh Status"
              >
                <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {/* Rejected / Cancelled Notice OR 5-Step Progress Timeline */}
            {statusInfo.isCancelled ? (
              <div className="bg-rose-500/15 border border-rose-500/40 rounded-2xl p-4 text-left space-y-2">
                <div className="flex items-center gap-2 text-rose-300 font-extrabold text-sm">
                  <XCircle className="w-5 h-5 text-rose-400 flex-shrink-0" />
                  <span>Order Rejected / Cancelled</span>
                </div>
                <p className="text-xs text-rose-200/90 leading-relaxed">
                  Payment was not received or this order was cancelled by the Cafe 7 counter. If amount was debited, please call our counter.
                </p>
                {settings?.whatsappPhone1 && (
                  <a
                    href={`tel:${settings.whatsappPhone1}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/20 text-rose-200 border border-rose-500/40 text-xs font-bold mt-1"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    Call Cafe 7 Counter
                  </a>
                )}
              </div>
            ) : (
              <div className="bg-[#14110f] border border-white/10 rounded-2xl p-4 space-y-3">
                {ORDER_TRACK_STEPS.map((step, idx) => {
                  const isDone = idx < statusInfo.stepIndex || statusInfo.status === 'COMPLETED';
                  const isCurrent = idx === statusInfo.stepIndex && statusInfo.status !== 'COMPLETED';
                  return (
                    <div key={step.key} className="flex items-start gap-3">
                      <div className="flex flex-col items-center">
                        <div
                          className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold border transition-all ${isDone
                            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                            : isCurrent
                              ? 'bg-amber-500/25 border-amber-400 text-amber-300 animate-pulse'
                              : 'bg-white/5 border-white/10 text-stone-500'
                            }`}
                        >
                          {isDone ? <CheckCircle2 className="w-3.5 h-3.5" /> : idx + 1}
                        </div>
                        {idx < ORDER_TRACK_STEPS.length - 1 && (
                          <div
                            className={`w-0.5 h-4 mt-1 rounded ${isDone ? 'bg-emerald-500/50' : 'bg-white/10'
                              }`}
                          />
                        )}
                      </div>
                      <div className="pt-0.5">
                        <p
                          className={`text-xs font-bold ${isDone
                            ? 'text-emerald-300'
                            : isCurrent
                              ? 'text-amber-300'
                              : 'text-stone-500'
                            }`}
                        >
                          {step.label}
                        </p>
                        <p className="text-[11px] text-stone-400">{step.desc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Proper Itemized Order List + Discount Breakdown */}
            <div className="bg-[#14110f] border border-white/10 rounded-2xl p-4 text-xs">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                  Your Items ({parsedItems.length})
                </span>
                {priceInfo.discountAmount > 0 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-bold text-emerald-300">
                    <Tag className="w-2.5 h-2.5" />
                    Saved ₹{priceInfo.discountAmount}
                  </span>
                )}
              </div>

              {parsedItems.length > 0 ? (
                <ul className="divide-y divide-white/5">
                  {parsedItems.map((item, idx) => (
                    <li key={idx} className="py-1.5 flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2 min-w-0">
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 font-mono font-bold text-[10px]">
                          {item.qty}x
                        </span>
                        <span className="text-stone-100 leading-snug">{item.name}</span>
                      </div>
                      {item.lineTotal !== null && (
                        <span className="font-mono text-stone-300 font-semibold text-[11px] flex-shrink-0">
                          ₹{item.lineTotal}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-stone-300">{order.itemsSummary}</p>
              )}

              <div className="mt-2 pt-2 border-t border-white/10 space-y-1 text-[11px]">
                {(priceInfo.discountAmount > 0 || priceInfo.deliveryCharge > 0) && (
                  <div className="flex justify-between text-stone-400">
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
                  <div className="flex justify-between text-stone-400">
                    <span>Delivery Fee</span>
                    <span className="font-mono">+₹{priceInfo.deliveryCharge}</span>
                  </div>
                )}
                <div className="flex justify-between text-white font-bold pt-1 border-t border-white/5 text-xs">
                  <span>Total Bill</span>
                  <span className="font-mono text-amber-400">₹{priceInfo.totalAmount}</span>
                </div>
              </div>

              {Array.isArray(order.items) && order.items.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    if (restoreOrderToCart(order)) {
                      onClose();
                      if (onOpenCart) onOpenCart();
                    }
                  }}
                  className="w-full mt-3 py-2 rounded-xl bg-white/5 hover:bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{statusInfo.isCancelled ? 'Restore Items to Cart' : 'Reorder These Items'}</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
