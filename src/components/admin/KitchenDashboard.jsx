import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useCafe } from '../../context/CafeContext';
import { kitchenAlert } from '../../utils/audioAlert';
import {
  registerAdminServiceWorker,
  getNotificationPermissionState,
  requestAdminNotificationPermission,
  isRunningAsInstalledPwa,
  showNewOrderNotification,
  subscribeAdminFcmPush,
} from '../../utils/adminNotifications';
import { parseOrderItems, getOrderPriceBreakdown, getOrderStatusInfo } from '../../utils/orderUtils';
import {
  ChefHat,
  Volume2,
  VolumeX,
  CheckCircle,
  Clock,
  Power,
  Phone,
  RefreshCw,
  X,
  XCircle,
  ShieldAlert,
  Lock,
  Eye,
  EyeOff,
  LogOut,
  ShieldCheck,
  Store,
  Smartphone,
  Tag,
  Bell,
  Download,
  ChevronDown,
  ChevronUp
} from 'lucide-react';

const ADMIN_PASS_STORAGE_KEY = 'cafe7_admin_pass';

function getSavedAdminPass() {
  try {
    const persisted = localStorage.getItem(ADMIN_PASS_STORAGE_KEY);
    if (persisted) return persisted;
    const legacySession = sessionStorage.getItem(ADMIN_PASS_STORAGE_KEY);
    if (legacySession) {
      localStorage.setItem(ADMIN_PASS_STORAGE_KEY, legacySession);
      sessionStorage.removeItem(ADMIN_PASS_STORAGE_KEY);
      return legacySession;
    }
    return '';
  } catch {
    return '';
  }
}

function saveAdminPass(pass) {
  try {
    localStorage.setItem(ADMIN_PASS_STORAGE_KEY, pass);
    sessionStorage.removeItem(ADMIN_PASS_STORAGE_KEY);
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function clearSavedAdminPass() {
  try {
    localStorage.removeItem(ADMIN_PASS_STORAGE_KEY);
    sessionStorage.removeItem(ADMIN_PASS_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

function extractFirebaseWebConfig(rawText) {
  const text = String(rawText || '');
  const pick = (key) => {
    const match = text.match(new RegExp(`["']?${key}["']?\\s*:\\s*["']([^"']+)["']`));
    return match ? match[1].trim() : '';
  };
  const senderMatch = text.match(/["']?messagingSenderId["']?\s*:\s*["']?(\d+)["']?/);
  return {
    apiKey: pick('apiKey'),
    projectId: pick('projectId'),
    messagingSenderId: senderMatch ? senderMatch[1].trim() : '',
    appId: pick('appId'),
  };
}

export default function KitchenDashboard({ onClose, isStandalonePage = false }) {
  const {
    orders,
    updateOrderStatus,
    updatePaymentStatus,
    toggleStoreOpenRemote,
    fetchAdminOrders,
    fcmConfig,
    fcmServerReady,
    saveAdminPushToken,
    saveFcmConfig,
    settings
  } = useCafe();

  const [adminPass, setAdminPass] = useState(() => getSavedAdminPass());
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [passInput, setPassInput] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [authError, setAuthError] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);

  const [filter, setFilter] = useState('ACTIVE'); // 'ACTIVE' | 'ALL'
  const [isAlertRinging, setIsAlertRinging] = useState(false);
  const [lastPolledTime, setLastPolledTime] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [needsRedeployNotice, setNeedsRedeployNotice] = useState(false);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [notifPerm, setNotifPerm] = useState(getNotificationPermissionState);
  const [installPromptEvent, setInstallPromptEvent] = useState(null);
  const [isInstalledPwa, setIsInstalledPwa] = useState(isRunningAsInstalledPwa);
  const [pushStatus, setPushStatus] = useState('idle'); // 'idle' | 'registering' | 'active' | 'needs_config' | 'error'
  const [pushError, setPushError] = useState('');
  const [showPushGuide, setShowPushGuide] = useState(false);
  const [webConfigText, setWebConfigText] = useState('');
  const [vapidInput, setVapidInput] = useState('');
  const [serviceAcct, setServiceAcct] = useState(null);
  const [fcmSaveMsg, setFcmSaveMsg] = useState('');
  const [isSavingFcm, setIsSavingFcm] = useState(false);
  const [pushRetryTick, setPushRetryTick] = useState(0);
  const isPollingRef = useRef(false);
  const notifiedOrderIdsRef = useRef(new Set());
  const lastSavedPushTokenRef = useRef('');

  // Register Admin PWA service worker & capture mobile install prompt
  useEffect(() => {
    registerAdminServiceWorker();
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPromptEvent(e);
    };
    const onAppInstalled = () => {
      setIsInstalledPwa(true);
      setInstallPromptEvent(null);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const runPoll = useCallback(async (passToUse) => {
    if (isPollingRef.current) return { skipped: true };
    isPollingRef.current = true;
    setIsRefreshing(true);
    try {
      const res = await fetchAdminOrders(passToUse);
      if (res.unauthorized) {
        clearSavedAdminPass();
        setIsAuthenticated(false);
        setAuthError('Password changed in Google Sheet Settings. Please enter the updated password.');
        return res;
      }
      if (res.success) {
        setNeedsRedeployNotice(Boolean(res.needsRedeploy));
        setLastPolledTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      }
      return res;
    } finally {
      isPollingRef.current = false;
      setIsRefreshing(false);
    }
  }, [fetchAdminOrders]);

  // Auto-verify saved persistent admin login on mount
  useEffect(() => {
    const saved = getSavedAdminPass();
    if (saved) {
      setIsVerifying(true);
      runPoll(saved).then((res) => {
        setIsVerifying(false);
        if (res.success) {
          setAdminPass(saved);
          setIsAuthenticated(true);
        }
      });
    }
  }, [runPoll]);

  // Ensure Web Audio unlocks on first touch when auto-logged in without pressing Unlock
  useEffect(() => {
    if (!isAuthenticated) return;
    const unlockOnGesture = () => {
      kitchenAlert.init();
      window.removeEventListener('pointerdown', unlockOnGesture);
    };
    window.addEventListener('pointerdown', unlockOnGesture, { passive: true });
    return () => window.removeEventListener('pointerdown', unlockOnGesture);
  }, [isAuthenticated]);

  // Register closed-app Chrome Web Push (FCM) token once unlocked & notifications granted
  useEffect(() => {
    if (!isAuthenticated || !adminPass || notifPerm !== 'granted') return;

    if (!fcmConfig || !fcmConfig.vapidKey) {
      setPushStatus('needs_config');
      setPushError('');
      return;
    }

    let cancelled = false;
    setPushStatus((prev) => (prev === 'active' ? prev : 'registering'));

    subscribeAdminFcmPush(fcmConfig, () => runPoll(adminPass)).then(async (res) => {
      if (cancelled) return;
      if (!res.success || !res.token) {
        setPushStatus('error');
        setPushError(res.error || 'Could not enable background push.');
        return;
      }

      if (lastSavedPushTokenRef.current !== res.token) {
        const savedRes = await saveAdminPushToken(res.token, adminPass);
        if (cancelled) return;
        if (savedRes && savedRes.success) {
          lastSavedPushTokenRef.current = res.token;
        }
      }

      setPushError('');
      setPushStatus(fcmServerReady ? 'active' : 'needs_config');
    });

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, adminPass, notifPerm, fcmConfig, fcmServerReady, runPoll, saveAdminPushToken, pushRetryTick]);

  // Continuous 15-second live polling while Admin Panel is open & unlocked
  useEffect(() => {
    if (!isAuthenticated || !adminPass) return;

    kitchenAlert.requestWakeLock().then((ok) => setWakeLockActive(ok));

    const pollTimer = setInterval(() => {
      runPoll(adminPass);
    }, 15000);

    return () => {
      clearInterval(pollTimer);
      kitchenAlert.releaseWakeLock();
      setWakeLockActive(false);
    };
  }, [isAuthenticated, adminPass, runPoll]);

  // Ensure alert stops cleanly when leaving /admin
  useEffect(() => {
    return () => {
      kitchenAlert.stopAlert();
    };
  }, []);

  // Continuous Phone Ring + Vibration + Mobile OS Notification whenever NEW unaccepted orders arrive
  useEffect(() => {
    if (!isAuthenticated) {
      kitchenAlert.stopAlert();
      setIsAlertRinging(false);
      return;
    }

    const newOrders = orders.filter((ord) => ord.orderStatus === 'NEW');
    if (newOrders.length > 0) {
      kitchenAlert.startContinuousAlert();
      setIsAlertRinging(true);

      // Fire native mobile notification once per newly detected NEW order
      newOrders.forEach((ord) => {
        if (!notifiedOrderIdsRef.current.has(ord.id)) {
          notifiedOrderIdsRef.current.add(ord.id);
          showNewOrderNotification(ord);
        }
      });
    } else {
      kitchenAlert.stopAlert();
      setIsAlertRinging(false);
    }
  }, [orders, isAuthenticated]);

  const handleEnableNotifications = async () => {
    const res = await requestAdminNotificationPermission();
    setNotifPerm(res);
    return res;
  };

  const handleServiceJsonFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFcmSaveMsg('');
    try {
      const parsed = JSON.parse(await file.text());
      if (!parsed.client_email || !parsed.private_key) {
        setFcmSaveMsg('Wrong JSON file — download it from Firebase Service Accounts -> Generate new private key.');
        return;
      }
      setServiceAcct({
        clientEmail: String(parsed.client_email).trim(),
        privateKey: String(parsed.private_key).trim(),
        projectId: String(parsed.project_id || '').trim(),
        fileName: file.name,
      });
    } catch {
      setFcmSaveMsg('Could not read JSON file. Please pick the .json file downloaded from Firebase.');
    }
  };

  const handleSaveFcmSetup = async () => {
    setFcmSaveMsg('');
    const web = extractFirebaseWebConfig(webConfigText);
    const projectId = web.projectId || serviceAcct?.projectId || '';

    if (!web.apiKey || !projectId || !web.messagingSenderId || !web.appId) {
      setFcmSaveMsg('Paste the full firebaseConfig { ... } block from Firebase Web App.');
      return;
    }
    if (!vapidInput.trim()) {
      setFcmSaveMsg('Paste the Web Push certificate (VAPID) key.');
      return;
    }
    if (!serviceAcct?.clientEmail || !serviceAcct?.privateKey) {
      setFcmSaveMsg('Select the downloaded Firebase Service Account .json file.');
      return;
    }

    setIsSavingFcm(true);
    const res = await saveFcmConfig(
      {
        apiKey: web.apiKey,
        projectId,
        messagingSenderId: web.messagingSenderId,
        appId: web.appId,
        vapidKey: vapidInput.trim(),
        clientEmail: serviceAcct.clientEmail,
        privateKey: serviceAcct.privateKey,
      },
      adminPass
    );
    setIsSavingFcm(false);

    if (res && res.success) {
      setFcmSaveMsg('');
      setShowPushGuide(false);
      await runPoll(adminPass);
      setPushRetryTick((t) => t + 1);
    } else {
      setFcmSaveMsg(
        res?.message || 'Could not save to Google Sheet. Deploy the new GoogleAppsScript.js version first.'
      );
    }
  };

  const handleInstallApp = async () => {
    if (!installPromptEvent) return;
    installPromptEvent.prompt();
    const choice = await installPromptEvent.userChoice.catch(() => null);
    if (choice && choice.outcome === 'accepted') {
      setIsInstalledPwa(true);
    }
    setInstallPromptEvent(null);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthError('');
    if (!passInput.trim()) {
      setAuthError('Please enter admin password');
      return;
    }

    // Unlock browser AudioContext & request mobile notifications inside user gesture
    kitchenAlert.init();
    if (getNotificationPermissionState() === 'default') {
      requestAdminNotificationPermission().then((perm) => setNotifPerm(perm));
    }
    setIsVerifying(true);

    const res = await runPoll(passInput.trim());
    setIsVerifying(false);

    if (res.unauthorized) {
      setAuthError('Incorrect password. Check admin_password in Google Sheet Settings.');
      return;
    }

    if (res.success) {
      saveAdminPass(passInput.trim());
      setAdminPass(passInput.trim());
      setIsAuthenticated(true);
      setPassInput('');
      kitchenAlert.playChime();
    } else {
      setAuthError(res.error || 'Could not verify with server. Try again.');
    }
  };

  const handleLogout = () => {
    kitchenAlert.stopAlert();
    kitchenAlert.releaseWakeLock();
    clearSavedAdminPass();
    lastSavedPushTokenRef.current = '';
    setPushStatus('idle');
    setAdminPass('');
    setIsAuthenticated(false);
  };

  const handleTestAudio = async () => {
    kitchenAlert.playChime();
    const perm = notifPerm === 'default' ? await handleEnableNotifications() : notifPerm;
    if (perm === 'granted') {
      showNewOrderNotification({
        id: 'TEST-1',
        orderType: 'TAKEAWAY',
        customerName: 'Test Alert',
        totalAmount: 199,
        itemsSummary: 'Notification & Phone Ring Test',
      });
    }
  };

  const handleMute = () => {
    kitchenAlert.stopAlert();
    setIsAlertRinging(false);
  };

  const toggleStoreOverride = () => {
    toggleStoreOpenRemote(!settings.isStoreOpen, adminPass);
  };

  // ==================== PASSWORD GATE SCREEN (/admin) ====================
  if (!isAuthenticated) {
    return (
      <div className="fixed inset-0 z-50 bg-[#0d0b0a] flex items-center justify-center p-4 overflow-y-auto">
        <div className="absolute w-80 h-80 rounded-full bg-amber-500/15 blur-[130px] pointer-events-none" />
        <div className="absolute w-72 h-72 rounded-full bg-rose-600/15 blur-[120px] translate-x-12 translate-y-12 pointer-events-none" />

        <div className="relative w-full max-w-md rounded-3xl bg-[#14110f] border border-amber-900/30 p-6 sm:p-8 shadow-2xl">
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Back to Storefront"
              className="absolute top-4 right-4 p-2 rounded-xl bg-white/5 hover:bg-white/10 text-stone-400 hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          <div className="flex flex-col items-center text-center mb-6">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-500 to-rose-600 flex items-center justify-center text-white shadow-warm-amber mb-3">
              <Lock className="w-7 h-7" />
            </div>
            <h1 className="font-display font-black text-2xl text-white">
              Cafe 7 Admin Terminal
            </h1>
            <p className="text-xs text-stone-400 mt-1">
              Password protected • Live order queue &amp; counter phone ring
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="admin-password-input" className="block text-xs font-bold text-stone-300 mb-1.5">
                Staff / Owner Password
              </label>
              <div className="relative">
                <input
                  id="admin-password-input"
                  type={showPass ? 'text' : 'password'}
                  autoFocus
                  placeholder="Enter admin password..."
                  value={passInput}
                  onChange={(e) => {
                    setPassInput(e.target.value);
                    setAuthError('');
                  }}
                  className="w-full bg-black/60 border border-amber-900/40 focus:border-amber-500 rounded-xl pl-4 pr-11 py-3 text-sm text-white placeholder-stone-500 focus:outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-white p-1"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {authError && (
                <p className="text-xs text-rose-400 font-semibold mt-1.5">{authError}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={isVerifying}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-amber-500 via-amber-600 to-rose-600 hover:brightness-110 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-warm-amber transition-all active:scale-[0.98] disabled:opacity-60"
            >
              <Volume2 className="w-4 h-4" />
              <span>{isVerifying ? 'Checking Password...' : 'Unlock & Enable Phone Ring'}</span>
            </button>
          </form>

          <p className="text-[11px] text-stone-400 text-center mt-5 leading-relaxed">
            Unlocking arms live sound &amp; keeps your counter screen awake. Change password via <code className="text-amber-300">admin_password</code> in Google Sheet Settings.
          </p>
        </div>
      </div>
    );
  }

  // ==================== AUTHENTICATED ADMIN DASHBOARD ====================
  const isClosedStatus = (st) => st === 'COMPLETED' || st === 'CANCELLED' || st === 'REJECTED';
  const activeOrders = orders.filter((o) => !isClosedStatus(o.orderStatus));
  const pendingNewCount = orders.filter((o) => o.orderStatus === 'NEW').length;
  const totalRevenue = orders
    .filter((o) => o.orderStatus !== 'CANCELLED' && o.orderStatus !== 'REJECTED')
    .reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);
  const displayOrders = filter === 'ACTIVE' ? activeOrders : orders;

  return (
    <div className="fixed inset-0 z-50 bg-[#0a0908] overflow-y-auto">
      {/* Dashboard Top Header */}
      <div className="sticky top-0 z-20 bg-[#14110f]/95 backdrop-blur-md border-b border-amber-900/25 px-3.5 py-3 sm:px-6 sm:py-4 shadow-xl">
        <div className="max-w-7xl mx-auto space-y-3">
          {/* Row 1: Brand, Live Sync Status, Lock & Storefront */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div className="p-2 sm:p-2.5 rounded-xl bg-gradient-to-br from-amber-500 to-rose-600 text-white shadow-warm-amber flex-shrink-0">
                <ChefHat className="w-5 h-5 sm:w-6 sm:h-6" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="font-display font-extrabold text-base sm:text-xl text-white truncate">
                    Cafe 7 Admin
                  </h1>
                  <span className="inline-flex items-center gap-1 text-[10px] font-mono bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                    LIVE 15s
                  </span>
                </div>
                <p className="text-[11px] text-stone-400 flex items-center gap-2 truncate">
                  <span>{lastPolledTime ? `Synced ${lastPolledTime}` : 'Connecting...'}</span>
                  <span>• 7-Day Sheet Window</span>
                  {wakeLockActive && (
                    <span className="inline-flex items-center gap-1 text-amber-400">
                      <Smartphone className="w-3 h-3" /> Awake
                    </span>
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
              <button
                type="button"
                onClick={handleLogout}
                className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/5 hover:bg-rose-500/20 text-stone-300 hover:text-rose-300 border border-white/10 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                title="Lock Admin Panel"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Lock</span>
              </button>

              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-stone-200 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <Store className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Storefront</span>
                </button>
              )}
            </div>
          </div>

          {/* Row 2: Clean 3-Action Counter Control Bar (No Sheet Sync) */}
          <div className="grid grid-cols-3 sm:flex sm:items-center gap-2">
            {isAlertRinging ? (
              <button
                type="button"
                onClick={handleMute}
                className="px-2.5 sm:px-4 py-2 rounded-xl bg-rose-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 animate-pulse shadow-lg shadow-rose-900/50"
              >
                <VolumeX className="w-4 h-4 flex-shrink-0" />
                <span>Mute Ring</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleTestAudio}
                className="px-2.5 sm:px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-stone-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
              >
                <Volume2 className="w-4 h-4 text-amber-400 flex-shrink-0" />
                <span>Test Ring</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => runPoll(adminPass)}
              disabled={isRefreshing}
              className="px-2.5 sm:px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-stone-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-amber-400 flex-shrink-0 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={toggleStoreOverride}
              className={`px-2.5 sm:px-4 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${settings.isStoreOpen
                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                : 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                }`}
            >
              <Power className="w-3.5 h-3.5 flex-shrink-0" />
              <span>{settings.isStoreOpen ? 'Store: OPEN' : 'Store: CLOSED'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Terminal View */}
      <div className="max-w-7xl mx-auto p-3.5 sm:p-6 space-y-4">
        {/* Mobile App Install, Closed-App Chrome Push & OS Notification Quick Setup */}
        {(!isInstalledPwa || notifPerm !== 'granted' || pushStatus !== 'active') && (
          <div className="p-3 rounded-2xl bg-[#14110f] border border-amber-500/30 space-y-2.5 text-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-start gap-2.5 min-w-0">
                <Smartphone className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="font-bold text-white">
                    {!isInstalledPwa
                      ? 'Install Cafe 7 Admin on Phone'
                      : notifPerm !== 'granted'
                        ? 'Enable Chrome Order Notifications'
                        : pushStatus === 'needs_config'
                          ? 'Finish Closed-App Chrome Push Setup (1-Time)'
                          : pushStatus === 'error'
                            ? 'Background Push Needs Attention'
                            : 'Activating Closed-App Chrome Push...'}
                  </p>
                  <p className="text-[11px] text-stone-400">
                    {installPromptEvent && !isInstalledPwa
                      ? 'Add app icon to home screen & get instant order alerts.'
                      : !isInstalledPwa
                        ? 'In Chrome tap ⋮ → "Install app" (iOS Safari: Share → Add to Home Screen).'
                        : notifPerm !== 'granted'
                          ? 'Tap Enable Alerts so orders pop up on your phone even when screen is off.'
                          : pushStatus === 'needs_config'
                            ? 'Add free Firebase Cloud Messaging keys in Google Sheet Settings to wake Chrome when app is closed.'
                            : pushStatus === 'error'
                              ? pushError || 'Tap Enable Alerts or refresh to retry closed-app push.'
                              : 'Linking this phone to Google Sheet closed-app notifications...'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0 flex-wrap">
                {notifPerm !== 'granted' && notifPerm !== 'unsupported' && (
                  <button
                    type="button"
                    onClick={handleEnableNotifications}
                    className="px-3 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 font-bold text-xs flex items-center gap-1.5"
                  >
                    <Bell className="w-3.5 h-3.5" />
                    <span>{notifPerm === 'denied' ? 'Alerts Blocked' : 'Enable Alerts'}</span>
                  </button>
                )}
                {notifPerm === 'granted' && (pushStatus === 'needs_config' || pushStatus === 'error') && (
                  <button
                    type="button"
                    onClick={() => setShowPushGuide((v) => !v)}
                    className="px-3 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 font-bold text-xs flex items-center gap-1.5"
                  >
                    <span>{showPushGuide ? 'Hide Setup' : '1-Click Setup'}</span>
                    {showPushGuide ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>
                )}
                {notifPerm === 'granted' && pushStatus === 'error' && (
                  <button
                    type="button"
                    onClick={() => setPushRetryTick((t) => t + 1)}
                    className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs"
                  >
                    Retry Push
                  </button>
                )}
                {!isInstalledPwa && installPromptEvent && (
                  <button
                    type="button"
                    onClick={handleInstallApp}
                    className="px-3 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-rose-600 text-white font-bold text-xs flex items-center gap-1.5 shadow-warm-amber"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Install App</span>
                  </button>
                )}
              </div>
            </div>

            {showPushGuide && (pushStatus === 'needs_config' || pushStatus === 'error') && (
              <div className="pt-2.5 border-t border-amber-500/20 text-[11px] text-stone-300 space-y-2.5">
                <p className="text-stone-400">
                  No need to edit Google Sheet rows manually — paste your Firebase details below once and tap <strong className="text-white">Save to Sheet</strong>:
                </p>

                <div className="space-y-1">
                  <label className="text-[10px] font-semibold uppercase tracking-wider text-amber-300 block">
                    1. Paste Firebase Web App Config (const firebaseConfig = &#123; ... &#125;)
                  </label>
                  <textarea
                    rows={3}
                    value={webConfigText}
                    onChange={(e) => setWebConfigText(e.target.value)}
                    placeholder={'Paste full firebaseConfig { apiKey: "...", projectId: "...", messagingSenderId: "...", appId: "..." }'}
                    className="w-full rounded-xl bg-black/50 border border-white/10 px-3 py-2 text-[11px] font-mono text-white placeholder-stone-500 focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-[10px] font-semibold uppercase tracking-wider text-amber-300 block">
                      2. Paste VAPID Key (Cloud Messaging → Web Push certificates)
                    </label>
                    <input
                      type="text"
                      value={vapidInput}
                      onChange={(e) => setVapidInput(e.target.value)}
                      placeholder="B..."
                      className="w-full rounded-xl bg-black/50 border border-white/10 px-3 py-2 text-[11px] font-mono text-white placeholder-stone-500 focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-semibold uppercase tracking-wider text-amber-300 block">
                      3. Pick Service Account .json File
                    </label>
                    <label className="flex items-center justify-between w-full rounded-xl bg-black/50 border border-dashed border-amber-500/40 px-3 py-2 text-[11px] text-stone-200 cursor-pointer hover:border-amber-400">
                      <span className="truncate">
                        {serviceAcct ? `✓ ${serviceAcct.fileName}` : 'Choose downloaded .json file...'}
                      </span>
                      <input
                        type="file"
                        accept=".json,application/json"
                        onChange={handleServiceJsonFile}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                {fcmSaveMsg && (
                  <p className="text-[11px] text-rose-400 font-semibold">{fcmSaveMsg}</p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[10px] text-stone-400">
                    Make sure <code>GoogleAppsScript.js</code> is deployed as a New version first.
                  </span>
                  <button
                    type="button"
                    onClick={handleSaveFcmSetup}
                    disabled={isSavingFcm}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-rose-600 text-white font-bold text-xs disabled:opacity-60"
                  >
                    {isSavingFcm ? 'Saving to Google Sheet...' : 'Save Push Setup to Sheet'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Summary Stats Row */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
          <div className={`p-3 sm:p-4 rounded-2xl border ${pendingNewCount > 0 ? 'bg-rose-500/15 border-rose-500/50' : 'bg-[#14110f] border-amber-900/25'}`}>
            <span className="text-[10px] sm:text-xs text-stone-400 block font-medium">New Ringing</span>
            <span className={`font-display font-black text-xl sm:text-2xl ${pendingNewCount > 0 ? 'text-rose-400' : 'text-white'}`}>
              {pendingNewCount}
            </span>
          </div>

          <div className="p-3 sm:p-4 rounded-2xl bg-[#14110f] border border-amber-900/25">
            <span className="text-[10px] sm:text-xs text-stone-400 block font-medium">Active Queue</span>
            <span className="font-display font-black text-xl sm:text-2xl text-amber-400">
              {activeOrders.length}
            </span>
          </div>

          <div className="p-3 sm:p-4 rounded-2xl bg-[#14110f] border border-amber-900/25">
            <span className="text-[10px] sm:text-xs text-stone-400 block font-medium">Orders Total</span>
            <span className="font-display font-black text-xl sm:text-2xl text-emerald-400">
              ₹{totalRevenue}
            </span>
          </div>
        </div>

        {needsRedeployNotice && (
          <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
            <span>
              <strong>Cross-device live orders notice:</strong> Paste the updated <code>GoogleAppsScript.js</code> and create a <strong>New version</strong> deployment in Apps Script so orders placed on customers&apos; phones appear here every 15 seconds.
            </span>
          </div>
        )}

        {/* Ringing Alert Banner if Active New Orders */}
        {isAlertRinging && (
          <div className="bg-rose-500/15 border-2 border-rose-500 rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-pulse text-rose-200">
            <div className="flex items-center gap-3">
              <ShieldAlert className="w-7 h-7 sm:w-8 sm:h-8 text-rose-400 flex-shrink-0" />
              <div>
                <h2 className="font-display font-extrabold text-sm sm:text-base text-white">
                  🔔 NEW INCOMING ORDER — PHONE RINGING!
                </h2>
                <p className="text-xs text-rose-300">
                  Verify payment in PhonePe/GPay, then tap &quot;Accept Order&quot; to silence the alarm.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleMute}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs uppercase shadow-lg self-start sm:self-auto"
            >
              Stop Ring
            </button>
          </div>
        )}

        {/* Clean Filter Tabs */}
        <div className="grid grid-cols-2 sm:inline-flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFilter('ACTIVE')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all text-center ${filter === 'ACTIVE'
              ? 'bg-gradient-to-r from-amber-500 to-rose-600 text-white shadow-warm-amber'
              : 'bg-[#14110f] text-stone-400 hover:text-white border border-white/10'
              }`}
          >
            Active Queue ({activeOrders.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('ALL')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all text-center ${filter === 'ALL'
              ? 'bg-gradient-to-r from-amber-500 to-rose-600 text-white shadow-warm-amber'
              : 'bg-[#14110f] text-stone-400 hover:text-white border border-white/10'
              }`}
          >
            All History ({orders.length})
          </button>
        </div>

        {/* Orders Cards Grid */}
        {displayOrders.length === 0 ? (
          <div className="py-20 text-center text-stone-400 border border-dashed border-amber-900/30 rounded-3xl bg-[#14110f]/50 px-4">
            <ChefHat className="w-12 h-12 mx-auto mb-2 text-stone-500" />
            <p className="text-base font-bold text-stone-200">No Orders in Queue</p>
            <p className="text-xs text-stone-400 mt-1 max-w-md mx-auto">
              Leave this `/admin` screen open — incoming customer orders will load automatically and ring this device.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {displayOrders.map((ord) => {
              const isNew = ord.orderStatus === 'NEW';
              const statusInfo = getOrderStatusInfo(ord.orderStatus);
              const isPayVerified = ord.paymentStatus === 'PAYMENT_VERIFIED';
              const isPayFailed = ord.paymentStatus === 'PAYMENT_FAILED' || statusInfo.isCancelled;
              const parsedItems = parseOrderItems(ord.items, ord.itemsSummary);
              const priceInfo = getOrderPriceBreakdown(ord);
              const hasBreakdown = priceInfo.discountAmount > 0 || priceInfo.deliveryCharge > 0;

              return (
                <div
                  key={ord.id}
                  className={`rounded-2xl border p-4 sm:p-5 flex flex-col justify-between transition-all ${isNew
                    ? 'bg-[#1c1012] border-rose-500 shadow-xl shadow-rose-950/40'
                    : statusInfo.isCancelled
                      ? 'bg-[#150d0e] border-rose-900/40 opacity-85'
                      : 'bg-[#14110f] border-amber-900/25'
                    }`}
                >
                  <div>
                    {/* Header Row */}
                    <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-3 mb-3">
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono font-black text-sm text-white">
                            #{ord.id}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${ord.orderType === 'DINE_IN'
                              ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                              : ord.orderType === 'DELIVERY'
                                ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                                : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                              }`}
                          >
                            {ord.orderType.replace('_', ' ')}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusInfo.badgeClass}`}>
                            {statusInfo.badgeLabel}
                          </span>
                        </div>
                        <p className="text-xs text-stone-300 font-semibold mt-1">
                          📍 {ord.tableOrAddress}
                        </p>
                      </div>

                      <div className="text-right flex-shrink-0">
                        <span className={`font-display font-black text-lg ${statusInfo.isCancelled ? 'text-stone-400 line-through' : 'text-amber-400'}`}>
                          ₹{ord.totalAmount}
                        </span>
                        <div className="text-[10px] text-stone-400 flex items-center gap-1 justify-end">
                          <Clock className="w-3 h-3" />
                          {String(ord.timestamp).includes('T')
                            ? new Date(ord.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                            : ord.timestamp}
                        </div>
                      </div>
                    </div>

                    {/* Customer Details */}
                    <div className="text-xs text-stone-300 mb-3 flex items-center justify-between gap-2">
                      <span className="truncate font-semibold">👤 {ord.customerName}</span>
                      <a
                        href={`tel:${ord.customerPhone}`}
                        className="text-amber-400 hover:underline flex items-center gap-1 flex-shrink-0 font-semibold"
                      >
                        <Phone className="w-3 h-3" />
                        {ord.customerPhone}
                      </a>
                    </div>

                    {/* Proper Itemized Order List & Discount Breakdown */}
                    <div className="bg-black/50 rounded-xl p-3 border border-white/5 mb-3 text-xs">
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-[10px] font-bold text-stone-400 uppercase tracking-wider">
                          Order Items ({parsedItems.length})
                        </p>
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
                                <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 font-mono font-bold text-[10px] flex-shrink-0 mt-0.5">
                                  {item.qty}x
                                </span>
                                <span className="text-stone-100 font-medium leading-snug">
                                  {item.name}
                                </span>
                              </div>
                              {item.lineTotal !== null && (
                                <span className="font-mono text-stone-300 font-semibold text-[11px] flex-shrink-0 mt-0.5">
                                  ₹{item.lineTotal}
                                </span>
                              )}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-stone-300 leading-relaxed font-mono">{ord.itemsSummary}</p>
                      )}

                      {hasBreakdown && (
                        <div className="mt-2 pt-2 border-t border-white/10 space-y-1 text-[11px]">
                          <div className="flex justify-between text-stone-400">
                            <span>Subtotal</span>
                            <span className="font-mono">₹{priceInfo.subtotal}</span>
                          </div>
                          {priceInfo.discountAmount > 0 && (
                            <div className="flex justify-between text-emerald-400 font-semibold">
                              <span>
                                Discount{priceInfo.couponCode ? ` (${priceInfo.couponCode})` : ''}
                              </span>
                              <span className="font-mono">-₹{priceInfo.discountAmount}</span>
                            </div>
                          )}
                          {priceInfo.deliveryCharge > 0 && (
                            <div className="flex justify-between text-stone-400">
                              <span>Delivery Fee</span>
                              <span className="font-mono">+₹{priceInfo.deliveryCharge}</span>
                            </div>
                          )}
                          <div className="flex justify-between text-white font-bold pt-1 border-t border-white/5">
                            <span>Final Bill</span>
                            <span className="font-mono text-amber-400">₹{priceInfo.totalAmount}</span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Payment Status Box */}
                    <div
                      className={`rounded-xl p-2.5 border text-xs mb-4 ${isPayVerified
                        ? 'bg-emerald-500/10 border-emerald-500/30'
                        : isPayFailed
                          ? 'bg-rose-500/15 border-rose-500/40'
                          : 'bg-black/40 border-white/10'
                        }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-stone-400">
                          {/^\d{12}$/.test(ord.upiUtr || '') ? 'Bank UTR:' : 'Payment Mode:'}
                        </span>
                        <span className="font-mono font-bold text-stone-200 select-all">
                          {/^\d{12}$/.test(ord.upiUtr || '') ? ord.upiUtr : 'UPI Link / QR'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-1.5">
                        <span
                          className={`text-[10px] font-bold ${isPayVerified
                            ? 'text-emerald-400'
                            : isPayFailed
                              ? 'text-rose-400'
                              : 'text-amber-300'
                            }`}
                        >
                          {isPayVerified
                            ? '✅ Payment Verified'
                            : isPayFailed
                              ? '❌ Rejected / Payment Not Received'
                              : `⏳ Verify ₹${ord.totalAmount} in UPI App`}
                        </span>
                        {!isPayVerified && !statusInfo.isCancelled && (
                          <button
                            type="button"
                            onClick={() => updatePaymentStatus(ord.id, 'PAYMENT_VERIFIED', adminPass)}
                            className="px-2 py-0.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 text-[10px] font-bold flex items-center gap-1"
                          >
                            <ShieldCheck className="w-3 h-3" /> Mark Paid
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Order Status Action Buttons: Accept / Reject (Cancel) */}
                  <div className="pt-2 border-t border-white/10 space-y-2">
                    {ord.orderStatus === 'NEW' && (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => updateOrderStatus(ord.id, 'ACCEPTED', adminPass)}
                          className="py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:brightness-110 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-lg transition-all"
                        >
                          <CheckCircle className="w-3.5 h-3.5" />
                          <span>Accept</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => updateOrderStatus(ord.id, 'CANCELLED', adminPass, 'PAYMENT_FAILED')}
                          className="py-2.5 px-3 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/40 font-bold text-xs flex items-center justify-center gap-1.5 transition-all"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      </div>
                    )}

                    {ord.orderStatus === 'ACCEPTED' && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => updateOrderStatus(ord.id, 'PREPARING', adminPass)}
                          className="flex-1 py-2 rounded-xl bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 font-bold text-xs border border-amber-500/40 transition-colors"
                        >
                          🍳 Mark Preparing
                        </button>
                        <button
                          type="button"
                          onClick={() => updateOrderStatus(ord.id, 'CANCELLED', adminPass, 'PAYMENT_FAILED')}
                          className="px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 font-bold text-xs transition-colors"
                          title="Cancel / Reject Order"
                        >
                          Cancel
                        </button>
                      </div>
                    )}

                    {ord.orderStatus === 'PREPARING' && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => updateOrderStatus(ord.id, 'READY', adminPass)}
                          className="flex-1 py-2 rounded-xl bg-blue-500/20 text-blue-300 hover:bg-blue-500/30 font-bold text-xs border border-blue-500/40 transition-colors"
                        >
                          🔔 Mark Ready
                        </button>
                        <button
                          type="button"
                          onClick={() => updateOrderStatus(ord.id, 'CANCELLED', adminPass, 'PAYMENT_FAILED')}
                          className="px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 font-bold text-xs transition-colors"
                          title="Cancel Order"
                        >
                          Cancel
                        </button>
                      </div>
                    )}

                    {ord.orderStatus === 'READY' && (
                      <button
                        type="button"
                        onClick={() => updateOrderStatus(ord.id, 'COMPLETED', adminPass)}
                        className="w-full py-2 rounded-xl bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 font-bold text-xs border border-emerald-500/40 transition-colors"
                      >
                        ✅ Mark Completed
                      </button>
                    )}

                    {ord.orderStatus === 'COMPLETED' && (
                      <div className="text-center py-1 text-xs text-emerald-400 font-bold flex items-center justify-center gap-1">
                        <CheckCircle className="w-3.5 h-3.5" /> Completed
                      </div>
                    )}

                    {statusInfo.isCancelled && (
                      <div className="text-center py-1 text-xs text-rose-400 font-bold flex items-center justify-center gap-1">
                        <XCircle className="w-3.5 h-3.5" /> Cancelled / Unpaid
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
