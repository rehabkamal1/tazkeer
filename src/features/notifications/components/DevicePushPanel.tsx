import { useEffect, useState } from 'react';
import {
  BellOff,
  BellRing,
  CheckCircle2,
  Laptop,
  Send,
  ShieldAlert,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import {
  usePushSubscriptionsQuery,
  useRemoveDeviceMutation,
  useSendTestNotificationMutation,
  useSubscribeCurrentDeviceMutation,
  useUnsubscribeCurrentDeviceMutation,
} from '@/features/notifications/hooks/useNotifications';
import {
  getActiveBrowserPushSubscription,
  getPushCapabilities,
  type PushCapabilities,
} from '@/features/notifications/utils/pushBrowser';
import { useToast } from '@/hooks/useToast';
import { formatArabicDate } from '@/utils/timezones';

export function DevicePushPanel() {
  const toast = useToast();
  const { data: subscriptions = [], isLoading } = usePushSubscriptionsQuery();
  const subscribeMutation = useSubscribeCurrentDeviceMutation();
  const unsubscribeMutation = useUnsubscribeCurrentDeviceMutation();
  const removeDeviceMutation = useRemoveDeviceMutation();
  const testPushMutation = useSendTestNotificationMutation();

  const [capabilities, setCapabilities] = useState<PushCapabilities>(() =>
    getPushCapabilities(),
  );
  const [currentEndpoint, setCurrentEndpoint] = useState<string | null>(null);

  useEffect(() => {
    setCapabilities(getPushCapabilities());
    void getActiveBrowserPushSubscription().then((sub) => {
      setCurrentEndpoint(sub?.endpoint ?? null);
    });
  }, [subscriptions.length]);

  const isCurrentDeviceSubscribed = Boolean(
    currentEndpoint && subscriptions.some((s) => s.endpoint === currentEndpoint),
  );

  const handleEnableDevicePush = async () => {
    try {
      const saved = await subscribeMutation.mutateAsync();
      setCurrentEndpoint(saved.endpoint);
      setCapabilities(getPushCapabilities());
      toast.success(
        'تم تفعيل إشعارات هذا الجهاز بنجاح',
        'ستصلك تنبيهات محاضراتك حتى عند إغلاق التطبيق على الأجهزة المدعومة.',
      );
    } catch (err) {
      setCapabilities(getPushCapabilities());
      toast.error(
        'تعذّر تفعيل إشعارات الجهاز',
        err instanceof Error ? err.message : 'تحقّق من إذن الإشعارات في المتصفح.',
      );
    }
  };

  const handleDisableCurrentDevice = async () => {
    try {
      await unsubscribeMutation.mutateAsync();
      setCurrentEndpoint(null);
      toast.info('تم إيقاف إشعارات الويب على هذا الجهاز');
    } catch {
      toast.error('تعذّر إيقاف الاشتراك على هذا الجهاز');
    }
  };

  const handleRemoveDevice = async (id: string, endpoint: string) => {
    try {
      if (endpoint === currentEndpoint) {
        await unsubscribeMutation.mutateAsync();
        setCurrentEndpoint(null);
      } else {
        await removeDeviceMutation.mutateAsync(id);
      }
      toast.success('تمت إزالة الجهاز من قائمة الإشعارات');
    } catch {
      toast.error('تعذّر إزالة الجهاز');
    }
  };

  const handleSendTest = async () => {
    try {
      const res = await testPushMutation.mutateAsync();
      if (res.sentCount > 0) {
        toast.success(
          'تم إرسال الإشعار التجريبي بنجاح',
          `تم التسليم إلى ${res.sentCount} جهاز وسُجّل في مركز الإشعارات.`,
        );
      } else {
        toast.info(
          'تم تسجيل الإشعار في مركز الإشعارات',
          'فعّل اشتراك جهاز واحد على الأقل لاستلام إشعارات Web Push الفورية.',
        );
      }
    } catch (err) {
      toast.error(
        'تعذّر إرسال الإشعار التجريبي',
        err instanceof Error ? err.message : undefined,
      );
    }
  };

  return (
    <Card padding="lg" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-primary/10 pb-4 dark:border-white/[0.07]">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-soft text-dark dark:bg-accent/15 dark:text-accent">
            <Smartphone className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-lg font-extrabold text-dark dark:text-white">
              إشعارات الويب والأجهزة النشطة
            </h3>
            <p className="text-xs text-dark/60 dark:text-white/60">
              استقبل تنبيهات المحاضرات على أكثر من جهاز (هاتفك وحاسوبك)
            </p>
          </div>
        </div>

        <Badge variant={isCurrentDeviceSubscribed ? 'success' : 'neutral'}>
          {isCurrentDeviceSubscribed ? 'هذا الجهاز مفعّل' : 'غير مشترك حالياً'}
        </Badge>
      </div>

      {/* Capability & Permission Guidance */}
      {capabilities.requiresIosHomeScreenInstall && (
        <Alert variant="info" title="متطلب أجهزة iPhone و iPad (iOS 16.4+)">
          لتشغيل إشعارات الخلفية على نظام iOS، افتح التطبيق في Safari واضغط على زر
          <strong> المشاركة (Share) </strong> ثم اختر{' '}
          <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>، ثم افتح «تذكير»
          من أيقونته المثبّتة وفعّل الإشعارات من هنا.
        </Alert>
      )}

      {!capabilities.requiresIosHomeScreenInstall &&
        (!capabilities.supportsNotifications ||
          !capabilities.supportsServiceWorker ||
          !capabilities.supportsPushManager) && (
          <Alert variant="warning" title="المتصفح الحالي لا يدعم Web Push">
            هذا المتصفح لا يدعم إشعارات الويب في الخلفية. يمكنك استخدام Chrome أو Edge أو
            Firefox أو Safari المثبّت على الشاشة الرئيسية، وستظل جميع الإشعارات تظهر داخل
            مركز الإشعارات بالتطبيق.
          </Alert>
        )}

      {capabilities.permission === 'denied' && (
        <Alert variant="error" title="تم حظر إذن الإشعارات في المتصفح">
          <p className="mt-1 text-xs leading-relaxed">
            لإعادة تفعيل الإشعارات: اضغط على أيقونة القفل/الإعدادات بجانب عنوان الموقع في
            شريط المتصفح، غيّر خيار <strong>الإشعارات (Notifications)</strong> إلى{' '}
            <strong>سماح (Allow)</strong>، ثم أعد تحميل الصفحة.
          </p>
        </Alert>
      )}

      {!capabilities.hasVapidKey && (
        <Alert variant="warning" title="تهيئة مفاتيح VAPID مطلوبة">
          أضف المفتاح العام <code>VITE_VAPID_PUBLIC_KEY</code> في ملف <code>.env</code>{' '}
          لتفعيل اشتراك الأجهزة بـ Web Push. (شغّل <code>npm run vapid:generate</code>{' '}
          لتوليد زوج المفاتيح).
        </Alert>
      )}

      {/* Primary Device Actions (explicit user click only) */}
      <div className="flex flex-wrap items-center gap-2.5">
        {isCurrentDeviceSubscribed ? (
          <>
            <Button
              type="button"
              variant="primary"
              size="sm"
              isLoading={testPushMutation.isPending}
              onClick={() => void handleSendTest()}
              leftIcon={<Send className="h-4 w-4" />}
            >
              إرسال إشعار تجريبي
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              isLoading={unsubscribeMutation.isPending}
              onClick={() => void handleDisableCurrentDevice()}
              leftIcon={<BellOff className="h-4 w-4" />}
            >
              إيقاف على هذا الجهاز
            </Button>
          </>
        ) : (
          <Button
            type="button"
            variant="primary"
            size="md"
            disabled={
              capabilities.requiresIosHomeScreenInstall ||
              capabilities.permission === 'denied' ||
              !capabilities.supportsPushManager
            }
            isLoading={subscribeMutation.isPending}
            loadingText="جاري تفعيل الإشعارات..."
            onClick={() => void handleEnableDevicePush()}
            leftIcon={<BellRing className="h-4 w-4" />}
          >
            تفعيل إشعارات هذا الجهاز
          </Button>
        )}
      </div>

      {/* Registered Devices List */}
      <div className="space-y-3 border-t border-primary/10 pt-4 dark:border-white/[0.07]">
        <h4 className="text-sm font-extrabold text-dark dark:text-white">
          الأجهزة المرتبطة بحسابك ({subscriptions.length})
        </h4>

        {isLoading ? (
          <p className="text-xs text-dark/55 dark:text-white/55">جاري تحميل الأجهزة...</p>
        ) : subscriptions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-primary/20 bg-background/60 p-5 text-center dark:border-white/10 dark:bg-dark-bg/50">
            <ShieldAlert className="mx-auto mb-2 h-6 w-6 text-primary/60 dark:text-lavender/70" />
            <p className="text-xs font-semibold text-dark/65 dark:text-white/65">
              لا توجد أجهزة مشتركة في إشعارات الويب حتى الآن.
            </p>
          </div>
        ) : (
          <ul className="space-y-2.5">
            {subscriptions.map((sub) => {
              const isThisDevice = sub.endpoint === currentEndpoint;
              const isMobile = /Android|iPhone|iPad/i.test(sub.device_name || '');

              return (
                <li
                  key={sub.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-primary/10 bg-background/70 px-4 py-3 dark:border-white/[0.07] dark:bg-dark-elevated/50"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary dark:bg-primary/20 dark:text-lavender">
                      {isMobile ? (
                        <Smartphone className="h-4 w-4" />
                      ) : (
                        <Laptop className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-bold text-dark dark:text-white">
                          {sub.device_name || 'جهاز مسجل'}
                        </p>
                        {isThisDevice && (
                          <Badge variant="success" className="px-2 py-0 text-[10px]">
                            <CheckCircle2 className="h-3 w-3" />
                            هذا الجهاز
                          </Badge>
                        )}
                      </div>
                      <p className="text-[11px] text-dark/55 dark:text-white/55">
                        آخر نشاط: {formatArabicDate(sub.last_used_at || sub.created_at)}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    aria-label={`إزالة ${sub.device_name || 'الجهاز'}`}
                    disabled={
                      removeDeviceMutation.isPending || unsubscribeMutation.isPending
                    }
                    onClick={() => void handleRemoveDevice(sub.id, sub.endpoint)}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-rose-500 transition-colors hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Card>
  );
}
