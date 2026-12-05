/**
 * Cafe 7 Admin PWA Notification & Service Worker Helper (Mobile-First)
 */

let adminSwReg = null;

export async function registerAdminServiceWorker() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    adminSwReg = await navigator.serviceWorker.register('./sw-admin.js', { scope: './' });
    return adminSwReg;
  } catch (err) {
    console.warn('Admin SW registration failed:', err);
    return null;
  }
}

export function getNotificationPermissionState() {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission; // 'default' | 'granted' | 'denied'
}

export async function requestAdminNotificationPermission() {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission || 'denied';
  }
}

export function isRunningAsInstalledPwa() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  );
}

/**
 * Fires a mobile/OS notification for an incoming NEW order using ServiceWorkerRegistration
 * (required on Android Chrome) with Notification fallback.
 */
export async function showNewOrderNotification(order) {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  const title = `🔔 New Order #${order.id} • ₹${order.totalAmount}`;
  const body = `${order.orderType?.replace('_', ' ') || 'Order'} • ${order.customerName || 'Customer'}\n${order.itemsSummary || ''}`.slice(0, 180);

  const options = {
    body,
    icon: './icons/admin-192.png',
    badge: './icons/admin-192.png',
    tag: `cafe7-order-${order.id}`,
    renotify: true,
    requireInteraction: true,
    vibrate: [400, 150, 400, 150, 500],
    data: { orderId: order.id },
  };

  try {
    const reg = adminSwReg || (await navigator.serviceWorker?.getRegistration?.('./'));
    if (reg && typeof reg.showNotification === 'function') {
      await reg.showNotification(title, options);
      return true;
    }
    new Notification(title, options);
    return true;
  } catch (err) {
    console.warn('Notification dispatch failed:', err);
    return false;
  }
}
