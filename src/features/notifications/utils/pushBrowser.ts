export interface PushCapabilities {
  isSecureContext: boolean;
  supportsNotifications: boolean;
  supportsServiceWorker: boolean;
  supportsPushManager: boolean;
  isIos: boolean;
  isStandalonePwa: boolean;
  requiresIosHomeScreenInstall: boolean;
  permission: NotificationPermission | 'unsupported';
  hasVapidKey: boolean;
  canSubscribe: boolean;
}

export interface BrowserPushKeys {
  endpoint: string;
  p256dh: string;
  auth: string;
  deviceName: string;
  userAgent: string;
}

export function getVapidPublicKey(): string {
  const raw = import.meta.env.VITE_VAPID_PUBLIC_KEY?.trim() ?? '';
  if (!raw || raw.includes('your-vapid-public-key')) {
    return '';
  }
  return raw;
}

export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function detectDeviceName(userAgent = navigator.userAgent): string {
  const ua = userAgent || '';

  let browser = 'متصفح الويب';
  if (/Edg\//i.test(ua)) browser = 'Microsoft Edge';
  else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = 'Chrome';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';

  let os = 'جهازك';
  if (/Android/i.test(ua)) os = 'Android';
  else if (/iPhone/i.test(ua)) os = 'iPhone';
  else if (/iPad/i.test(ua)) os = 'iPad';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Mac OS X/i.test(ua)) os = 'macOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  return `${browser} — ${os}`;
}

export function getPushCapabilities(): PushCapabilities {
  if (typeof window === 'undefined') {
    return {
      isSecureContext: false,
      supportsNotifications: false,
      supportsServiceWorker: false,
      supportsPushManager: false,
      isIos: false,
      isStandalonePwa: false,
      requiresIosHomeScreenInstall: false,
      permission: 'unsupported',
      hasVapidKey: false,
      canSubscribe: false,
    };
  }

  const ua = navigator.userAgent || '';
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  const isStandalonePwa =
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true;

  const isSecureContext = Boolean(window.isSecureContext);
  const supportsNotifications = 'Notification' in window;
  const supportsServiceWorker = 'serviceWorker' in navigator;
  const supportsPushManager = 'PushManager' in window;
  const requiresIosHomeScreenInstall = isIos && !isStandalonePwa;
  const permission = supportsNotifications ? Notification.permission : 'unsupported';
  const hasVapidKey = Boolean(getVapidPublicKey());

  const canSubscribe =
    isSecureContext &&
    supportsNotifications &&
    supportsServiceWorker &&
    supportsPushManager &&
    !requiresIosHomeScreenInstall &&
    hasVapidKey;

  return {
    isSecureContext,
    supportsNotifications,
    supportsServiceWorker,
    supportsPushManager,
    isIos,
    isStandalonePwa,
    requiresIosHomeScreenInstall,
    permission,
    hasVapidKey,
    canSubscribe,
  };
}

function arrayBufferToBase64Url(buffer: ArrayBuffer | null): string {
  if (!buffer) return '';
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window
    .btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

export async function getActiveBrowserPushSubscription(): Promise<PushSubscription | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    const registration = await navigator.serviceWorker.ready;
    if (!registration.pushManager) return null;
    return await registration.pushManager.getSubscription();
  } catch {
    return null;
  }
}

/**
 * Explicitly triggered by user click. Never call automatically on page load.
 */
export async function subscribeBrowserToWebPush(): Promise<BrowserPushKeys> {
  const capabilities = getPushCapabilities();

  if (capabilities.requiresIosHomeScreenInstall) {
    throw new Error(
      'على أجهزة iPhone و iPad، يجب إضافة تطبيق «تذكير» إلى الشاشة الرئيسية أولاً لتفعيل إشعارات الويب.',
    );
  }

  if (
    !capabilities.supportsNotifications ||
    !capabilities.supportsServiceWorker ||
    !capabilities.supportsPushManager
  ) {
    throw new Error('متصفحك الحالي لا يدعم إشعارات الويب (Web Push).');
  }

  const vapidPublicKey = getVapidPublicKey();
  if (!vapidPublicKey) {
    throw new Error(
      'مفتاح VITE_VAPID_PUBLIC_KEY غير مضبوط بعد في ملف .env. يرجى تهيئة مفاتيح VAPID أولاً.',
    );
  }

  const permission = await Notification.requestPermission();
  if (permission === 'denied') {
    throw new Error(
      'تم رفض إذن الإشعارات من المتصفح. يرجى السماح بالإشعارات من إعدادات الموقع في المتصفح ثم المحاولة مجدداً.',
    );
  }
  if (permission !== 'granted') {
    throw new Error('لم يتم منح إذن الإشعارات.');
  }

  const registration = await navigator.serviceWorker.ready;
  let subscription = await registration.pushManager.getSubscription();

  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
    });
  }

  const json = subscription.toJSON();
  const p256dh = json.keys?.p256dh || arrayBufferToBase64Url(subscription.getKey('p256dh'));
  const auth = json.keys?.auth || arrayBufferToBase64Url(subscription.getKey('auth'));

  if (!subscription.endpoint || !p256dh || !auth) {
    throw new Error('تعذّر استخراج مفاتيح الاشتراك من المتصفح.');
  }

  return {
    endpoint: subscription.endpoint,
    p256dh,
    auth,
    deviceName: detectDeviceName(),
    userAgent: navigator.userAgent,
  };
}

export async function unsubscribeBrowserFromWebPush(): Promise<string | null> {
  const sub = await getActiveBrowserPushSubscription();
  if (!sub) return null;
  const endpoint = sub.endpoint;
  await sub.unsubscribe();
  return endpoint;
}

export function formatReminderTypeLabel(reminderType: string): string {
  switch (reminderType) {
    case 'before_60':
      return 'قبل 60 دقيقة';
    case 'before_30':
      return 'قبل 30 دقيقة';
    case 'before_10':
      return 'قبل 10 دقائق';
    case 'at_start':
      return 'عند بدء المحاضرة';
    case 'after_10':
      return 'متابعة بعد 10 دقائق';
    case 'test':
      return 'إشعار تجريبي';
    default:
      if (reminderType.startsWith('snooze_')) return 'تذكير مؤجّل';
      if (reminderType.startsWith('custom_before_')) {
        return `قبل ${reminderType.replace('custom_before_', '')} دقيقة`;
      }
      if (reminderType.startsWith('custom_after_')) {
        return `بعد ${reminderType.replace('custom_after_', '')} دقيقة`;
      }
      return 'تذكير محاضرة';
  }
}
