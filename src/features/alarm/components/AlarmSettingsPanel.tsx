import { useEffect, useState } from 'react';
import {
  AlarmClock,
  BellRing,
  CheckCircle2,
  Info,
  Play,
  Repeat,
  Save,
  Smartphone,
  Square,
  Vibrate,
  Volume2,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  ALARM_TONE_OPTIONS,
  isAlarmAudioUnlockedOnDevice,
  isVibrationSupported,
  isWebAudioSupported,
  previewAlarmSound,
  stopAlarmPlayback,
  unlockAlarmAudio,
} from '@/features/alarm/utils/alarmAudioEngine';
import { isWakeLockSupported } from '@/features/alarm/utils/wakeLock';
import {
  useNotificationSettingsQuery,
  useUpdateNotificationSettingsMutation,
} from '@/features/notifications/hooks/useNotifications';
import { getPushCapabilities } from '@/features/notifications/utils/pushBrowser';
import { useToast } from '@/hooks/useToast';
import type { AlarmSoundId } from '@/types/database';
import { cn } from '@/utils/cn';

const SNOOZE_CHOICES: Array<5 | 10 | 15> = [5, 10, 15];
const LEAD_CHOICES: Array<{ value: 0 | 5 | 10 | 15 | 30 | 60; label: string }> = [
  { value: 0, label: 'عند بدء المحاضرة' },
  { value: 5, label: 'قبل 5 دقائق' },
  { value: 10, label: 'قبل 10 دقائق' },
  { value: 15, label: 'قبل 15 دقيقة' },
  { value: 30, label: 'قبل 30 دقيقة' },
  { value: 60, label: 'قبل 60 دقيقة' },
];

export function AlarmSettingsPanel() {
  const navigate = useNavigate();
  const toast = useToast();
  const { data: settings, isLoading, isError } = useNotificationSettingsQuery();
  const updateMutation = useUpdateNotificationSettingsMutation();

  const [alarmModeEnabled, setAlarmModeEnabled] = useState(true);
  const [alarmSound, setAlarmSound] = useState<AlarmSoundId>('classic_bell');
  const [alarmVolume, setAlarmVolume] = useState(0.85);
  const [snoozeMinutes, setSnoozeMinutes] = useState<5 | 10 | 15>(5);
  const [maxRepeats, setMaxRepeats] = useState(3);
  const [vibrationEnabled, setVibrationEnabled] = useState(true);
  const [leadMinutes, setLeadMinutes] = useState<0 | 5 | 10 | 15 | 30 | 60>(10);
  const [recurringEnabled, setRecurringEnabled] = useState(true);

  const [previewingId, setPreviewingId] = useState<AlarmSoundId | null>(null);
  const [audioUnlocked, setAudioUnlocked] = useState<boolean>(() =>
    isAlarmAudioUnlockedOnDevice(),
  );

  const pushCaps = getPushCapabilities();
  const webAudioOk = isWebAudioSupported();
  const vibrationOk = isVibrationSupported();
  const wakeLockOk = isWakeLockSupported();

  useEffect(() => {
    if (!settings) return;
    setAlarmModeEnabled(settings.alarm_mode_enabled ?? true);
    setAlarmSound(settings.alarm_sound ?? 'classic_bell');
    setAlarmVolume(typeof settings.alarm_volume === 'number' ? settings.alarm_volume : 0.85);
    setSnoozeMinutes(settings.alarm_snooze_minutes ?? 5);
    setMaxRepeats(settings.alarm_max_repeats ?? 3);
    setVibrationEnabled(settings.alarm_vibration_enabled ?? true);
    setLeadMinutes(settings.alarm_lead_minutes ?? 10);
    setRecurringEnabled(settings.alarm_recurring_enabled ?? true);
  }, [settings]);

  useEffect(() => {
    return () => {
      stopAlarmPlayback();
    };
  }, []);

  const handleUnlockAudio = async () => {
    const res = await unlockAlarmAudio(alarmSound, alarmVolume);
    if (res.ok) {
      setAudioUnlocked(true);
      toast.success(
        'تم تفعيل صوت المنبّه على جهازك',
        'سيعمل الصوت بسلاسة فور فتح شاشة المنبّه على هذا الجهاز.',
      );
    } else {
      toast.error(
        'لم يسمح المتصفح بتشغيل الصوت',
        'تأكد من رفع مستوى صوت الجهاز وإلغاء الوضع الصامت ثم أعد المحاولة.',
      );
    }
  };

  const handlePreviewTone = async (soundId: AlarmSoundId) => {
    if (previewingId === soundId) {
      stopAlarmPlayback();
      setPreviewingId(null);
      return;
    }

    setPreviewingId(soundId);
    const res = await previewAlarmSound(soundId, alarmVolume);
    if (res.ok) {
      setAudioUnlocked(true);
      window.setTimeout(() => {
        setPreviewingId((prev) => (prev === soundId ? null : prev));
      }, 2500);
    } else {
      setPreviewingId(null);
      toast.error('تعذّر تشغيل معاينة النغمة في هذا المتصفح.');
    }
  };

  const handleSave = async () => {
    stopAlarmPlayback();
    setPreviewingId(null);
    try {
      await updateMutation.mutateAsync({
        alarm_mode_enabled: alarmModeEnabled,
        alarm_sound: alarmSound,
        alarm_volume: Number(alarmVolume.toFixed(2)),
        alarm_snooze_minutes: snoozeMinutes,
        alarm_max_repeats: maxRepeats,
        alarm_vibration_enabled: vibrationEnabled,
        alarm_lead_minutes: leadMinutes,
        alarm_recurring_enabled: recurringEnabled,
      });
      toast.success(
        'تم حفظ إعدادات المنبّه الذكي',
        'ستُطبّق التحديثات على جميع محاضراتك القادمة والسلاسل المتكررة.',
      );
    } catch {
      toast.error(
        'تعذّر حفظ إعدادات المنبّه',
        'تأكد من تشغيل ترحيل قاعدة البيانات رقم 7 في Supabase SQL Editor.',
      );
    }
  };

  const handleTestFullAlarm = async () => {
    stopAlarmPlayback();
    // Unlock audio inside explicit user click gesture so the test screen rings cleanly
    const res = await unlockAlarmAudio(alarmSound, Math.min(0.3, alarmVolume));
    if (res.ok) {
      setAudioUnlocked(true);
    }
    stopAlarmPlayback();
    navigate('/alarm/preview');
  };

  if (isLoading) {
    return (
      <Card padding="lg" className="space-y-4">
        <Skeleton className="h-6 w-56" />
        <Skeleton className="h-24 w-full rounded-2xl" />
        <Skeleton className="h-44 w-full rounded-2xl" />
      </Card>
    );
  }

  if (isError) {
    return (
      <Alert variant="error" title="تعذّر تحميل إعدادات المنبّه">
        تحقّق من اتصالك بالإنترنت ثم أعد المحاولة.
      </Alert>
    );
  }

  return (
    <div className="space-y-5">
      {/* First-Time Audio Setup & Device Readiness Status Card */}
      <Card
        padding="lg"
        className="relative overflow-hidden border-primary/20 bg-gradient-to-br from-[#171329] via-[#25203B] to-[#32245C] text-white shadow-glow"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F5C76A]/20 px-3 py-1 text-xs font-extrabold text-[#F5C76A]">
                <BellRing className="h-3.5 w-3.5" />
                <span>تجربة المنبّه الكامل</span>
              </span>
              <Badge variant={audioUnlocked ? 'success' : 'accent'}>
                {audioUnlocked
                  ? 'الجهاز مهيّأ لصوت المنبّه'
                  : 'بحاجة لتفعيل الصوت بلمسة واحدة'}
              </Badge>
            </div>

            <h3 className="text-lg font-extrabold text-white">
              فعّل صوت المنبّه على جهازك
            </h3>
            <p className="max-w-xl text-xs leading-relaxed text-white/75">
              تمنع المتصفحات الحديثة تشغيل الصوت تلقائياً قبل تفاعل المستخدم. اضغط زر التفعيل
              أدناه لتهيئة محرّك الصوت وتجربة شاشة المنبّه الكاملة.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => void handleUnlockAudio()}
              leftIcon={<Volume2 className="h-4 w-4" />}
              className="bg-white/15 text-white hover:bg-white/25 dark:bg-white/15 dark:text-white"
            >
              {audioUnlocked ? 'إعادة اختبار الصوت' : 'تفعيل الصوت الآن'}
            </Button>

            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => void handleTestFullAlarm()}
              leftIcon={<AlarmClock className="h-4 w-4" />}
              className="bg-[#F5C76A] text-[#171329] hover:bg-[#f2be52]"
            >
              اختبار المنبّه
            </Button>
          </div>
        </div>

        {/* Device Capabilities Bar (Honest Feature Detection) */}
        <div className="mt-4 flex flex-wrap gap-2 border-t border-white/10 pt-3.5 text-[11px] font-bold">
          <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-white/85">
            <CheckCircle2
              className={cn('h-3.5 w-3.5', webAudioOk ? 'text-emerald-400' : 'text-rose-400')}
            />
            <span>صوت Web Audio: {webAudioOk ? 'مدعوم' : 'غير مدعوم'}</span>
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-white/85">
            <Vibrate
              className={cn('h-3.5 w-3.5', vibrationOk ? 'text-emerald-400' : 'text-white/50')}
            />
            <span>الاهتزاز: {vibrationOk ? 'مدعوم' : 'غير مدعوم على هذا الجهاز'}</span>
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-white/85">
            <Smartphone
              className={cn('h-3.5 w-3.5', wakeLockOk ? 'text-emerald-400' : 'text-white/50')}
            />
            <span>إبقاء الشاشة مضاءة: {wakeLockOk ? 'مدعوم' : 'تلقائي حسب النظام'}</span>
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-white/85">
            <BellRing
              className={cn(
                'h-3.5 w-3.5',
                pushCaps.permission === 'granted' ? 'text-emerald-400' : 'text-[#F5C76A]',
              )}
            />
            <span>
              إشعارات الخلفية:{' '}
              {pushCaps.permission === 'granted' ? 'مسموح بها' : 'تحتاج تفعيل من تبويب الأجهزة'}
            </span>
          </span>
        </div>
      </Card>

      {/* Main Alarm Preferences Card */}
      <Card padding="lg" className="space-y-6">
        {/* Master Alarm Mode Switch */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-primary/10 pb-5 dark:border-white/[0.06]">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-gradient text-white shadow-soft">
              <AlarmClock className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-dark dark:text-white">
                تفعيل وضع المنبّه الكامل (شاشة اتصال وارد)
              </h3>
              <p className="text-xs text-dark/60 dark:text-white/60">
                عند حلول موعد التذكير أو الضغط على الإشعار، تُفتح شاشة المنبّه الكاملة مع الصوت
                والاهتزاز.
              </p>
            </div>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2.5">
            <input
              type="checkbox"
              checked={alarmModeEnabled}
              onChange={(e) => setAlarmModeEnabled(e.target.checked)}
              className="h-5 w-5 rounded accent-primary"
            />
            <span className="text-xs font-extrabold text-dark dark:text-white">
              {alarmModeEnabled ? 'مفعّل' : 'متوقف'}
            </span>
          </label>
        </div>

        {/* Built-in Alarm Sound Selector with Live Preview */}
        <div className={cn('space-y-3', !alarmModeEnabled && 'pointer-events-none opacity-55')}>
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-extrabold text-dark dark:text-white">
              نغمة المنبّه المدمجة
            </h4>
            <span className="text-[11px] font-semibold text-dark/55 dark:text-white/55">
              تعمل حتى بدون إنترنت (Web Audio)
            </span>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {ALARM_TONE_OPTIONS.map((tone) => {
              const selected = alarmSound === tone.id;
              const isPlaying = previewingId === tone.id;
              return (
                <div
                  key={tone.id}
                  className={cn(
                    'flex items-center justify-between gap-3 rounded-2xl border p-3.5 transition-all',
                    selected
                      ? 'border-primary bg-primary-50/75 dark:border-lavender/50 dark:bg-primary/20'
                      : 'border-primary/10 bg-background/70 dark:border-white/[0.06] dark:bg-dark-bg/50',
                  )}
                >
                  <button
                    type="button"
                    onClick={() => setAlarmSound(tone.id)}
                    className="min-w-0 flex-1 text-right focus:outline-none"
                  >
                    <p className="truncate text-xs font-extrabold text-dark dark:text-white">
                      {tone.name}
                    </p>
                    <p className="mt-0.5 line-clamp-1 text-[11px] text-dark/60 dark:text-white/60">
                      {tone.description}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handlePreviewTone(tone.id)}
                    aria-label={isPlaying ? `إيقاف معاينة ${tone.name}` : `معاينة ${tone.name}`}
                    className={cn(
                      'inline-flex shrink-0 items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-extrabold transition-colors',
                      isPlaying
                        ? 'bg-rose-500 text-white'
                        : 'bg-surface text-primary shadow-sm hover:bg-primary hover:text-white dark:bg-dark-elevated dark:text-lavender',
                    )}
                  >
                    {isPlaying ? (
                      <>
                        <Square className="h-3 w-3" />
                        <span>إيقاف</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-3 w-3" />
                        <span>معاينة</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Volume & Repeats Grid */}
        <div
          className={cn(
            'grid gap-4 sm:grid-cols-2',
            !alarmModeEnabled && 'pointer-events-none opacity-55',
          )}
        >
          {/* Volume Slider */}
          <div className="space-y-2 rounded-2xl border border-primary/10 bg-background/70 p-4 dark:border-white/[0.06] dark:bg-dark-bg/50">
            <div className="flex items-center justify-between text-xs font-extrabold text-dark dark:text-white">
              <span className="inline-flex items-center gap-1.5">
                <Volume2 className="h-4 w-4 text-primary dark:text-lavender" />
                <span>مستوى صوت المنبّه</span>
              </span>
              <span className="text-primary dark:text-lavender">
                {Math.round(alarmVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              aria-label="مستوى صوت المنبّه"
              min={0.1}
              max={1}
              step={0.05}
              value={alarmVolume}
              onChange={(e) => setAlarmVolume(Number(e.target.value))}
              className="w-full accent-primary"
            />
          </div>

          {/* Repeat Attempts */}
          <div className="space-y-2 rounded-2xl border border-primary/10 bg-background/70 p-4 dark:border-white/[0.06] dark:bg-dark-bg/50">
            <div className="flex items-center justify-between text-xs font-extrabold text-dark dark:text-white">
              <span className="inline-flex items-center gap-1.5">
                <Repeat className="h-4 w-4 text-primary dark:text-lavender" />
                <span>عدد محاولات تكرار الرنين</span>
              </span>
              <span className="text-primary dark:text-lavender">{maxRepeats} مرات</span>
            </div>
            <input
              type="range"
              aria-label="عدد محاولات تكرار الرنين"
              min={1}
              max={10}
              step={1}
              value={maxRepeats}
              onChange={(e) => setMaxRepeats(Number(e.target.value))}
              className="w-full accent-primary"
            />
          </div>
        </div>

        {/* Snooze Duration & Lead Time */}
        <div
          className={cn(
            'grid gap-4 sm:grid-cols-2',
            !alarmModeEnabled && 'pointer-events-none opacity-55',
          )}
        >
          {/* Snooze Duration */}
          <div className="space-y-2.5 rounded-2xl border border-primary/10 bg-background/70 p-4 dark:border-white/[0.06] dark:bg-dark-bg/50">
            <p className="text-xs font-extrabold text-dark dark:text-white">
              مدة الغفوة الافتراضية
            </p>
            <div className="grid grid-cols-3 gap-2">
              {SNOOZE_CHOICES.map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => setSnoozeMinutes(mins)}
                  className={cn(
                    'rounded-xl py-2 text-xs font-extrabold transition-all',
                    snoozeMinutes === mins
                      ? 'bg-brand-gradient text-white shadow-soft'
                      : 'border border-primary/15 bg-surface text-dark/75 dark:border-white/10 dark:bg-dark-elevated dark:text-white/80',
                  )}
                >
                  {mins} دقائق
                </button>
              ))}
            </div>
          </div>

          {/* Alarm Lead Time */}
          <div className="space-y-2.5 rounded-2xl border border-primary/10 bg-background/70 p-4 dark:border-white/[0.06] dark:bg-dark-bg/50">
            <label
              htmlFor="alarm-lead-minutes"
              className="block text-xs font-extrabold text-dark dark:text-white"
            >
              موعد رنين المنبّه قبل المحاضرة
            </label>
            <select
              id="alarm-lead-minutes"
              value={leadMinutes}
              onChange={(e) =>
                setLeadMinutes(Number(e.target.value) as 0 | 5 | 10 | 15 | 30 | 60)
              }
              className="h-10 w-full rounded-xl border border-primary/20 bg-surface px-3 text-xs font-bold text-dark focus:border-primary focus:outline-none dark:border-white/10 dark:bg-dark-elevated dark:text-white"
            >
              {LEAD_CHOICES.map((choice) => (
                <option key={choice.value} value={choice.value}>
                  {choice.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Vibration + Recurring Alarms Toggles */}
        <div
          className={cn(
            'grid gap-3 sm:grid-cols-2',
            !alarmModeEnabled && 'pointer-events-none opacity-55',
          )}
        >
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-primary/10 bg-background/70 p-4 dark:border-white/[0.06] dark:bg-dark-bg/50">
            <div>
              <p className="text-xs font-extrabold text-dark dark:text-white">
                تفعيل الاهتزاز عند الرنين
              </p>
              <p className="mt-0.5 text-[11px] text-dark/55 dark:text-white/55">
                {vibrationOk
                  ? 'يعمل عند دعم المتصفح والهاتف للاهتزاز.'
                  : 'غير متاح في هذا المتصفح (يعمل على أندرويد Chrome).'}
              </p>
            </div>
            <input
              type="checkbox"
              checked={vibrationEnabled}
              onChange={(e) => setVibrationEnabled(e.target.checked)}
              className="h-4 w-4 rounded accent-primary"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-primary/10 bg-background/70 p-4 dark:border-white/[0.06] dark:bg-dark-bg/50">
            <div>
              <p className="text-xs font-extrabold text-dark dark:text-white">
                تفعيل المنبّه للمحاضرات المتكررة
              </p>
              <p className="mt-0.5 text-[11px] text-dark/55 dark:text-white/55">
                جدولة منبّه منفصل لكل موعد في السلاسل الأسبوعية واليومية.
              </p>
            </div>
            <input
              type="checkbox"
              checked={recurringEnabled}
              onChange={(e) => setRecurringEnabled(e.target.checked)}
              className="h-4 w-4 rounded accent-primary"
            />
          </label>
        </div>

        {/* Honest Platform Limitations Note */}
        <div className="flex items-start gap-2.5 rounded-2xl border border-primary/15 bg-primary-50/50 p-3.5 text-xs leading-relaxed text-dark/75 dark:border-white/[0.08] dark:bg-primary/10 dark:text-white/75">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary dark:text-lavender" />
          <p>
            <strong>ملاحظة تقنية هامة لتطبيقات الويب (PWA):</strong> عند إغلاق التطبيق تماماً،
            يصلك إشعار نظام عالي الأولوية (Web Push) يحتوي على أزرار «فتح المنبّه» و«غفوة»
            و«دخول المحاضرة»، وتُفتح شاشة المنبّه الكاملة بالصوت فور الضغط على الإشعار أو أثناء
            وجود التطبيق مفتوحاً.
          </p>
        </div>

        {/* Save Button */}
        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-primary/10 pt-4 dark:border-white/[0.06]">
          <Button
            type="button"
            variant="outline"
            onClick={() => void handleTestFullAlarm()}
            leftIcon={<AlarmClock className="h-4 w-4" />}
          >
            اختبار شاشة المنبّه
          </Button>
          <Button
            type="button"
            variant="primary"
            isLoading={updateMutation.isPending}
            loadingText="جاري الحفظ..."
            onClick={() => void handleSave()}
            leftIcon={<Save className="h-4 w-4" />}
          >
            حفظ إعدادات المنبّه
          </Button>
        </div>
      </Card>
    </div>
  );
}
