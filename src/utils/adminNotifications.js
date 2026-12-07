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

let unsubscribeFcmOnMessage = null;

/**
 * Subscribe this device's Chrome PWA service worker to Firebase Cloud Messaging
 * so new order alerts arrive even when the admin app and Chrome are closed.
 * Dynamically imports firebase so the customer storefront bundle adds 0 KB.
 */
export async function subscribeAdminFcmPush(fcmConfig, onForegroundMessage) {
  if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) {
    return { success: false, error: 'Push notifications are not supported on this browser.' };
  }
  if (Notification.permission !== 'granted') {
    return { success: false, error: 'Notification permission not granted yet.' };
  }
  if (
    !fcmConfig ||
    !fcmConfig.apiKey ||
    !fcmConfig.projectId ||
    !fcmConfig.messagingSenderId ||
    !fcmConfig.appId ||
    !fcmConfig.vapidKey
  ) {
    return { success: false, error: 'Firebase Web Push keys are not configured in Sheet Settings yet.' };
  }

  try {
    const initialReg = await registerAdminServiceWorker();
    if (!initialReg) {
      return { success: false, error: 'Admin Service Worker could not be registered.' };
    }
    const reg = (await navigator.serviceWorker.ready) || initialReg;

    const [{ getApps, initializeApp }, { getMessaging, getToken, onMessage, isSupported }] =
      await Promise.all([import('firebase/app'), import('firebase/messaging')]);

    const supported = await isSupported().catch(() => true);
    if (!supported) {
      return { success: false, error: 'Browser does not support Web Push messaging.' };
    }

    const appName = 'cafe7-admin-push';
    const existingApp = getApps().find((a) => a.name === appName);
    const app =
      existingApp ||
      initializeApp(
        {
          apiKey: fcmConfig.apiKey,
          projectId: fcmConfig.projectId,
          messagingSenderId: fcmConfig.messagingSenderId,
          appId: fcmConfig.appId,
        },
        appName
      );

    const messaging = getMessaging(app);
    const token = await getToken(messaging, {
      vapidKey: fcmConfig.vapidKey,
      serviceWorkerRegistration: reg,
    });

    if (!token) {
      return { success: false, error: 'Browser did not issue a push token.' };
    }

    if (typeof onForegroundMessage === 'function') {
      if (unsubscribeFcmOnMessage) {
        try {
          unsubscribeFcmOnMessage();
        } catch (_) {}
      }
      unsubscribeFcmOnMessage = onMessage(messaging, (payload) => {
        onForegroundMessage(payload);
      });
    }

    return { success: true, token };
  } catch (err) {
    console.warn('FCM push subscription error:', err);
    return { success: false, error: err?.message || 'Could not enable background push.' };
  }
}
