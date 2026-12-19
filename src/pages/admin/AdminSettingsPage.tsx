import { useEffect, useRef, useState } from 'react';
import { Globe2, Lock, Mail, Save, ShieldCheck, Wrench } from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  useAdminSettingsQuery,
  useAdminUpdateSettingsMutation,
} from '@/features/admin/hooks/useAdmin';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { DEFAULT_TIMEZONE, TIMEZONE_OPTIONS } from '@/utils/timezones';

export function AdminSettingsPage() {
  const { isSuperAdmin } = useAuth();
  const toast = useToast();
  const { data, isLoading, isError, refetch } = useAdminSettingsQuery();
  const updateMutation = useAdminUpdateSettingsMutation();

  const [platformName, setPlatformName] = useState('تذكير');
  const [platformDescription, setPlatformDescription] = useState('');
  const [supportEmail, setSupportEmail] = useState('support@tazkeer.app');
  const [defaultTimezone, setDefaultTimezone] = useState(DEFAULT_TIMEZONE);
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [maintenanceMessage, setMaintenanceMessage] = useState('');
  const [allowNewRegistrations, setAllowNewRegistrations] = useState(true);
  const [defaultNotif, setDefaultNotif] = useState({
    reminder_60_minutes: true,
    reminder_30_minutes: true,
    reminder_10_minutes: true,
    reminder_at_start: true,
    reminder_after_start: false,
  });

  const syncedVersionRef = useRef<string | null>(null);

  useEffect(() => {
    if (!data?.settings) return;
    const versionKey = `${data.settings.id}:${data.settings.updated_at}`;
    if (syncedVersionRef.current === versionKey) return;
    syncedVersionRef.current = versionKey;

    const s = data.settings;
    setPlatformName(s.platform_name);
    setPlatformDescription(s.platform_description);
    setSupportEmail(s.support_email);
    setDefaultTimezone(s.default_timezone || DEFAULT_TIMEZONE);
    setMaintenanceMode(s.maintenance_mode);
    setMaintenanceMessage(s.maintenance_message);
    setAllowNewRegistrations(s.allow_new_registrations);
    if (s.default_notification_settings) {
      setDefaultNotif(s.default_notification_settings);
    }
  }, [data?.settings]);

  const canEdit = Boolean(isSuperAdmin && data?.canEdit);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    try {
      await updateMutation.mutateAsync({
        platform_name: platformName.trim(),
        platform_description: platformDescription.trim(),
        support_email: supportEmail.trim(),
        default_timezone: defaultTimezone,
        maintenance_mode: maintenanceMode,
        maintenance_message: maintenanceMessage.trim(),
        allow_new_registrations: allowNewRegistrations,
        default_notification_settings: defaultNotif,
      });
      toast.success('تم حفظ إعدادات المنصة وتسجيل التغيير في سجل التدقيق');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'تعذّر حفظ إعدادات المنصة');
    }
  };

  if (isLoading) {
    return (
      <Card padding="lg" className="mx-auto max-w-3xl space-y-4">
        <Skeleton className="h-8 w-52" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-28 w-full" />
      </Card>
    );
  }

  if (isError) {
    return (
      <Alert variant="error" title="تعذّر تحميل إعدادات المنصة">
        <Button size="sm" variant="outline" className="mt-2" onClick={() => void refetch()}>
          إعادة المحاولة
        </Button>
      </Alert>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {!canEdit && (
        <Alert variant="info" title="وضع القراءة فقط">
          تعديل إعدادات المنصة الحساسة مقصور على المدير العام (Super Admin) فقط.
        </Alert>
      )}

      <Card padding="lg">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-primary/10 pb-4 dark:border-white/[0.07]">
          <div>
            <h2 className="text-lg font-extrabold text-dark dark:text-white">
              الإعدادات العامة لمنصة تذكير
            </h2>
            <p className="text-xs text-dark/60 dark:text-white/60">
              كل تعديل يُتحقق منه على الخادم ويُسجّل تلقائياً في سجل التدقيق.
            </p>
          </div>
          <Badge variant={canEdit ? 'accent' : 'neutral'}>
            {canEdit ? (
              <>
                <ShieldCheck className="h-3.5 w-3.5" />
                صلاحية المدير العام
              </>
            ) : (
              <>
                <Lock className="h-3.5 w-3.5" />
                للقراءة فقط
              </>
            )}
          </Badge>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="اسم المنصة"
              value={platformName}
              disabled={!canEdit}
              onChange={(e) => setPlatformName(e.target.value)}
            />

            <Input
              label="البريد الإلكتروني للدعم الفني"
              type="email"
              dir="ltr"
              className="text-right"
              startIcon={<Mail className="h-4 w-4" />}
              value={supportEmail}
              disabled={!canEdit}
              onChange={(e) => setSupportEmail(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="platform-desc"
              className="block text-sm font-semibold text-dark dark:text-white/90"
            >
              وصف المنصة
            </label>
            <textarea
              id="platform-desc"
              rows={2}
              disabled={!canEdit}
              value={platformDescription}
              onChange={(e) => setPlatformDescription(e.target.value)}
              className="w-full rounded-xl border border-primary/20 bg-surface p-3 text-sm text-dark focus:border-primary focus:outline-none disabled:opacity-65 dark:border-white/10 dark:bg-dark-bg dark:text-white"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="default-tz"
              className="flex items-center gap-2 text-sm font-semibold text-dark dark:text-white/90"
            >
              <Globe2 className="h-4 w-4 text-primary dark:text-lavender" />
              <span>المنطقة الزمنية الافتراضية</span>
            </label>
            <select
              id="default-tz"
              disabled={!canEdit}
              value={defaultTimezone}
              onChange={(e) => setDefaultTimezone(e.target.value)}
              className="h-11 w-full rounded-xl border border-primary/20 bg-surface px-3.5 text-sm dark:border-white/10 dark:bg-dark-bg dark:text-white"
            >
              {TIMEZONE_OPTIONS.map((tz) => (
                <option key={tz.value} value={tz.value}>
                  {tz.label}
                </option>
              ))}
            </select>
          </div>

          {/* Access & Maintenance Controls */}
          <div className="space-y-3 rounded-2xl border border-primary/15 bg-background/70 p-4 dark:border-white/[0.07] dark:bg-dark-bg/50">
            <label className="flex cursor-pointer items-center justify-between gap-4">
              <div>
                <p className="text-sm font-bold text-dark dark:text-white">
                  السماح بتسجيل مستخدمين جدد
                </p>
                <p className="text-xs text-dark/60 dark:text-white/60">
                  عند إيقافه يتم إغلاق صفحة التسجيل الجديدة مع بقاء تسجيل الدخول للمشتركين الحاليين.
                </p>
              </div>
              <input
                type="checkbox"
                disabled={!canEdit}
                checked={allowNewRegistrations}
                onChange={(e) => setAllowNewRegistrations(e.target.checked)}
                className="h-5 w-5 accent-primary"
              />
            </label>

            <div className="border-t border-primary/10 pt-3 dark:border-white/[0.06]">
              <label className="flex cursor-pointer items-center justify-between gap-4">
                <div>
                  <p className="flex items-center gap-1.5 text-sm font-bold text-dark dark:text-white">
                    <Wrench className="h-4 w-4 text-amber-500" />
                    <span>تفعيل وضع الصيانة (Maintenance Mode)</span>
                  </p>
                  <p className="text-xs text-dark/60 dark:text-white/60">
                    يعرض رسالة الصيانة للمستخدمين العاديين دون منع المشرفين من دخول لوحة الإدارة.
                  </p>
                </div>
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={maintenanceMode}
                  onChange={(e) => setMaintenanceMode(e.target.checked)}
                  className="h-5 w-5 accent-primary"
                />
              </label>

              {maintenanceMode && (
                <textarea
                  rows={2}
                  disabled={!canEdit}
                  value={maintenanceMessage}
                  onChange={(e) => setMaintenanceMessage(e.target.value)}
                  placeholder="رسالة الصيانة للمستخدمين..."
                  className="mt-3 w-full rounded-xl border border-amber-300/60 bg-surface p-3 text-xs dark:border-amber-500/30 dark:bg-dark-surface dark:text-white"
                />
              )}
            </div>
          </div>

          {/* Default Notification Settings */}
          <div className="space-y-3 rounded-2xl border border-primary/15 bg-background/70 p-4 dark:border-white/[0.07] dark:bg-dark-bg/50">
            <h3 className="text-sm font-extrabold text-dark dark:text-white">
              إعدادات التذكيرات الافتراضية للحسابات الجديدة
            </h3>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {[
                { key: 'reminder_60_minutes' as const, label: 'قبل 60 دقيقة' },
                { key: 'reminder_30_minutes' as const, label: 'قبل 30 دقيقة' },
                { key: 'reminder_10_minutes' as const, label: 'قبل 10 دقائق' },
                { key: 'reminder_at_start' as const, label: 'عند بدء المحاضرة' },
                { key: 'reminder_after_start' as const, label: 'متابعة بعد 10 دقائق' },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex cursor-pointer items-center gap-2.5 text-xs font-bold text-dark/80 dark:text-white/80"
                >
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={defaultNotif[item.key]}
                    onChange={(e) =>
                      setDefaultNotif((prev) => ({
                        ...prev,
                        [item.key]: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-primary"
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
          </div>

          {canEdit && (
            <div className="flex justify-end pt-2">
              <Button
                type="submit"
                variant="primary"
                isLoading={updateMutation.isPending}
                loadingText="جاري الحفظ..."
                leftIcon={<Save className="h-4 w-4" />}
              >
                حفظ إعدادات المنصة
              </Button>
            </div>
          )}
        </form>
      </Card>
    </div>
  );
}
