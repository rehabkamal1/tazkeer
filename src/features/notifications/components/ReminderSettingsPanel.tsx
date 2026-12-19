import { useState } from 'react';
import { Bell, Clock3, Globe2, Plus, SlidersHorizontal, X } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  useNotificationSettingsQuery,
  useUpdateNotificationSettingsMutation,
} from '@/features/notifications/hooks/useNotifications';
import { useToast } from '@/hooks/useToast';
import { cn } from '@/utils/cn';
import { DEFAULT_TIMEZONE, TIMEZONE_OPTIONS } from '@/utils/timezones';

const STANDARD_TOGGLES = [
  {
    key: 'reminder_60_minutes' as const,
    title: 'قبل المحاضرة بـ 60 دقيقة',
    description: 'تذكير مبكر لتجهيز الملاحظات والأدوات المطلوبة.',
  },
  {
    key: 'reminder_30_minutes' as const,
    title: 'قبل المحاضرة بـ 30 دقيقة',
    description: 'تنبيه للاستعداد وترتيب وقتك قبل البدء بنصف ساعة.',
  },
  {
    key: 'reminder_10_minutes' as const,
    title: 'قبل المحاضرة بـ 10 دقائق',
    description: 'تنبيه سريع قبل فتح رابط المحاضرة مباشرة.',
  },
  {
    key: 'reminder_at_start' as const,
    title: 'عند بدء المحاضرة',
    description: 'إشعار فوري مع زر «انضم إلى المحاضرة» في الموعد تماماً.',
  },
  {
    key: 'reminder_after_start' as const,
    title: 'بعد بدء المحاضرة بـ 10 دقائق (متابعة)',
    description: 'تذكير متابعة في حال فاتك التنبيه الأول.',
  },
];

const QUICK_CUSTOM_PRESETS = [5, 15, 45, 120];

export function ReminderSettingsPanel() {
  const toast = useToast();
  const { data: settings, isLoading } = useNotificationSettingsQuery();
  const updateMutation = useUpdateNotificationSettingsMutation();

  const [customMinutesInput, setCustomMinutesInput] = useState('');

  if (isLoading || !settings) {
    return (
      <Card padding="lg" className="space-y-4">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-14 w-full rounded-2xl" />
        <Skeleton className="h-14 w-full rounded-2xl" />
        <Skeleton className="h-14 w-full rounded-2xl" />
      </Card>
    );
  }

  const handleToggle = async (
    field:
      | 'notifications_enabled'
      | 'reminder_60_minutes'
      | 'reminder_30_minutes'
      | 'reminder_10_minutes'
      | 'reminder_at_start'
      | 'reminder_after_start',
    nextValue: boolean,
  ) => {
    try {
      await updateMutation.mutateAsync({ [field]: nextValue });
      toast.success('تم تحديث إعدادات التذكير وإعادة جدولة محاضراتك القادمة');
    } catch {
      toast.error('تعذّر حفظ الإعداد. يرجى المحاولة مجدداً.');
    }
  };

  const handleAddCustomInterval = async (minutesValue: number) => {
    const mins = Math.round(minutesValue);
    if (!Number.isFinite(mins) || mins < 1 || mins > 1440) {
      toast.error('يرجى إدخال عدد دقائق صحيح بين 1 و 1440 دقيقة');
      return;
    }
    const existing = settings.custom_reminder_minutes ?? [];
    if (existing.includes(mins) || [10, 30, 60].includes(mins)) {
      toast.info('هذه الفترة موجودة بالفعل ضمن تذكيراتك');
      return;
    }
    const next = [...existing, mins].sort((a, b) => a - b);
    try {
      await updateMutation.mutateAsync({ custom_reminder_minutes: next });
      setCustomMinutesInput('');
      toast.success(`تمت إضافة تذكير مخصص قبل ${mins} دقيقة`);
    } catch {
      toast.error('تعذّر إضافة التذكير المخصص');
    }
  };

  const handleRemoveCustomInterval = async (mins: number) => {
    const next = (settings.custom_reminder_minutes ?? []).filter((v) => v !== mins);
    try {
      await updateMutation.mutateAsync({ custom_reminder_minutes: next });
      toast.success('تم إزالة الفترة المخصصة');
    } catch {
      toast.error('تعذّر إزالة الفترة المخصصة');
    }
  };

  const handleTimezoneChange = async (timezone: string) => {
    try {
      await updateMutation.mutateAsync({ timezone });
      toast.success('تم تحديث المنطقة الزمنية للإشعارات');
    } catch {
      toast.error('تعذّر تحديث المنطقة الزمنية');
    }
  };

  return (
    <Card padding="lg" className="space-y-6">
      {/* Header & Master Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-primary/10 pb-5 dark:border-white/[0.07]">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary-50 text-primary dark:bg-primary/20 dark:text-lavender">
            <SlidersHorizontal className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-lg font-extrabold text-dark dark:text-white">
              تفضيلات التذكيرات الذكية
            </h3>
            <p className="text-xs text-dark/60 dark:text-white/60">
              تحكّم في أوقات التذكير الافتراضية لكل محاضراتك القادمة
            </p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={settings.notifications_enabled}
          disabled={updateMutation.isPending}
          onClick={() =>
            void handleToggle('notifications_enabled', !settings.notifications_enabled)
          }
          className={cn(
            'inline-flex items-center gap-2.5 rounded-full border px-4 py-2 text-xs font-extrabold transition-all',
            settings.notifications_enabled
              ? 'border-primary bg-primary text-white shadow-soft'
              : 'border-primary/20 bg-background text-dark/65 dark:border-white/10 dark:bg-dark-elevated dark:text-white/65',
          )}
        >
          <Bell className="h-3.5 w-3.5" />
          <span>{settings.notifications_enabled ? 'التذكيرات مفعّلة' : 'التذكيرات متوقفة'}</span>
        </button>
      </div>

      {/* Independent Reminder Toggles */}
      <div
        className={cn(
          'space-y-3 transition-opacity',
          !settings.notifications_enabled && 'pointer-events-none opacity-50',
        )}
      >
        {STANDARD_TOGGLES.map((item) => {
          const checked = settings[item.key];
          return (
            <div
              key={item.key}
              className="flex items-center justify-between gap-4 rounded-2xl border border-primary/[0.09] bg-background/60 p-4 transition-colors hover:border-primary/25 dark:border-white/[0.06] dark:bg-dark-bg/50"
            >
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-dark dark:text-white">{item.title}</p>
                <p className="text-xs text-dark/60 dark:text-white/60">{item.description}</p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={checked}
                aria-label={item.title}
                disabled={updateMutation.isPending}
                onClick={() => void handleToggle(item.key, !checked)}
                className={cn(
                  'relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full p-1 transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50',
                  checked ? 'bg-primary' : 'bg-dark/20 dark:bg-white/20',
                )}
              >
                <span
                  className={cn(
                    'h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200',
                    checked ? '-translate-x-5' : 'translate-x-0',
                  )}
                />
              </button>
            </div>
          );
        })}
      </div>

      {/* Custom Reminder Intervals */}
      <div
        className={cn(
          'space-y-3 rounded-2xl border border-primary/10 bg-background/60 p-4 dark:border-white/[0.06] dark:bg-dark-bg/50',
          !settings.notifications_enabled && 'pointer-events-none opacity-50',
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-extrabold text-dark dark:text-white">
            <Clock3 className="h-4 w-4 text-primary dark:text-lavender" />
            <span>فترات تذكير مخصصة (قبل المحاضرة)</span>
          </div>
          <Badge variant="neutral">اختياري</Badge>
        </div>

        <div className="flex flex-wrap gap-2">
          {(settings.custom_reminder_minutes ?? []).map((mins) => (
            <span
              key={mins}
              className="inline-flex items-center gap-1.5 rounded-full bg-primary-50 px-3 py-1 text-xs font-bold text-primary dark:bg-primary/20 dark:text-lavender"
            >
              <span>قبل {mins} دقيقة</span>
              <button
                type="button"
                aria-label={`إزالة تذكير ${mins} دقيقة`}
                onClick={() => void handleRemoveCustomInterval(mins)}
                className="rounded-full p-0.5 hover:bg-primary/15"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {QUICK_CUSTOM_PRESETS.filter(
            (m) => !(settings.custom_reminder_minutes ?? []).includes(m),
          ).map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => void handleAddCustomInterval(preset)}
              className="rounded-xl border border-dashed border-primary/30 px-2.5 py-1 text-xs font-bold text-primary transition-colors hover:bg-primary-50 dark:border-lavender/35 dark:text-lavender dark:hover:bg-primary/15"
            >
              + {preset} د
            </button>
          ))}
        </div>

        <div className="flex gap-2 pt-1">
          <input
            type="number"
            min={1}
            max={1440}
            value={customMinutesInput}
            onChange={(e) => setCustomMinutesInput(e.target.value)}
            placeholder="عدد الدقائق (مثال: 20)"
            className="h-10 flex-1 rounded-xl border border-primary/20 bg-surface px-3 text-xs text-dark focus:border-primary focus:outline-none dark:border-white/10 dark:bg-dark-surface dark:text-white"
          />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={!customMinutesInput || updateMutation.isPending}
            onClick={() => void handleAddCustomInterval(Number(customMinutesInput))}
            leftIcon={<Plus className="h-3.5 w-3.5" />}
          >
            إضافة
          </Button>
        </div>
      </div>

      {/* Timezone Sync */}
      <div className="space-y-1.5">
        <label
          htmlFor="notifications-timezone"
          className="flex items-center gap-2 text-sm font-bold text-dark dark:text-white"
        >
          <Globe2 className="h-4 w-4 text-primary dark:text-lavender" />
          <span>المنطقة الزمنية للتذكيرات</span>
        </label>
        <select
          id="notifications-timezone"
          value={settings.timezone || DEFAULT_TIMEZONE}
          disabled={updateMutation.isPending}
          onChange={(e) => void handleTimezoneChange(e.target.value)}
          className="h-11 w-full rounded-xl border border-primary/20 bg-surface px-3.5 text-sm text-dark focus:border-primary focus:outline-none dark:border-white/10 dark:bg-dark-bg dark:text-white"
        >
          {TIMEZONE_OPTIONS.map((tz) => (
            <option key={tz.value} value={tz.value}>
              {tz.label}
            </option>
          ))}
        </select>
      </div>
    </Card>
  );
}
