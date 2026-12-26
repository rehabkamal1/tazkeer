import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlarmClock,
  AlarmClockOff,
  ArrowRight,
  BellRing,
  BookOpen,
  Clock3,
  ExternalLink,
  FileText,
  Loader2,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import logoImg from '@/assets/tazkeer-logo.png';
import { Button } from '@/components/ui/Button';
import {
  useAcknowledgeAlarmMutation,
  useSnoozeAlarmMutation,
} from '@/features/alarm/hooks/useAlarms';
import {
  startAlarmLoop,
  stopAlarmPlayback,
} from '@/features/alarm/utils/alarmAudioEngine';
import { resolveEffectiveAlarmConfig } from '@/features/alarm/utils/alarmLifecycle';
import { acquireAlarmWakeLock } from '@/features/alarm/utils/wakeLock';
import { useAuth } from '@/features/auth/hooks/useAuth';
import {
  useDashboardLecturesQuery,
  useLectureByIdQuery,
} from '@/features/lectures/hooks/useLectures';
import { useNotificationSettingsQuery } from '@/features/notifications/hooks/useNotifications';
import { useToast } from '@/hooks/useToast';
import type { LectureWithSubject } from '@/types/database';
import { cn } from '@/utils/cn';
import { resolveLectureColor } from '@/utils/colors';
import {
  formatArabicCountdown,
  formatArabicShortDate,
  formatArabicTime,
} from '@/utils/dateTime';
import { DEFAULT_TIMEZONE } from '@/utils/timezones';

const SNOOZE_OPTIONS: Array<5 | 10 | 15> = [5, 10, 15];

function formatElapsedOrCountdown(startAtIso: string, endAtIso: string, nowMs: number): {
  label: string;
  isLive: boolean;
} {
  const startMs = new Date(startAtIso).getTime();
  const endMs = new Date(endAtIso).getTime();
  if (nowMs < startMs) {
    return {
      label: formatArabicCountdown(startAtIso, nowMs),
      isLive: false,
    };
  }
  if (nowMs <= endMs) {
    const elapsedMin = Math.max(0, Math.floor((nowMs - startMs) / 60_000));
    return {
      label:
        elapsedMin === 0
          ? 'بدأت المحاضرة الآن!'
          : elapsedMin === 1
            ? 'بدأت منذ دقيقة واحدة'
            : elapsedMin === 2
              ? 'بدأت منذ دقيقتين'
              : `بدأت منذ ${elapsedMin} دقائق`,
      isLive: true,
    };
  }
  return { label: 'انتهى وقت المحاضرة', isLive: false };
}

export function AlarmPage() {
  const { lectureId } = useParams<{ lectureId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { profile } = useAuth();
  const toast = useToast();

  const isPreviewMode = lectureId === 'preview';
  const timezone = profile?.timezone || DEFAULT_TIMEZONE;

  const {
    data: fetchedLecture,
    isLoading: isLectureLoading,
    isError: isLectureError,
  } = useLectureByIdQuery(isPreviewMode ? undefined : lectureId);

  const { data: allLectures = [] } = useDashboardLecturesQuery();
  const { data: settings } = useNotificationSettingsQuery();

  const acknowledgeMutation = useAcknowledgeAlarmMutation();
  const snoozeMutation = useSnoozeAlarmMutation();

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [isRinging, setIsRinging] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [selectedSnooze, setSelectedSnooze] = useState<5 | 10 | 15>(() => {
    const paramMin = Number(searchParams.get('minutes'));
    if (paramMin === 5 || paramMin === 10 || paramMin === 15) return paramMin;
    return settings?.alarm_snooze_minutes ?? 5;
  });

  const handledPushSnoozeRef = useRef(false);
  const recordedRingingRef = useRef(false);
  const audioStartedRef = useRef(false);

  // Sync default snooze duration once settings load
  useEffect(() => {
    const paramMin = Number(searchParams.get('minutes'));
    if (paramMin === 5 || paramMin === 10 || paramMin === 15) {
      setSelectedSnooze(paramMin);
    } else if (settings?.alarm_snooze_minutes) {
      setSelectedSnooze(settings.alarm_snooze_minutes);
    }
  }, [settings?.alarm_snooze_minutes, searchParams]);

  // Build preview lecture using user's next real lecture if available, otherwise clean demo sample
  const activeLecture = useMemo<LectureWithSubject | null>(() => {
    if (!isPreviewMode) return fetchedLecture ?? null;

    const upcomingReal = allLectures
      .filter((l) => l.status === 'upcoming' && new Date(l.end_at).getTime() > Date.now())
      .sort((a, b) => new Date(a.start_at).getTime() - new Date(b.start_at).getTime())[0];

    if (upcomingReal) return upcomingReal;

    const start = new Date(Date.now() + 5 * 60 * 1000);
    const end = new Date(start.getTime() + 90 * 60 * 1000);
    return {
      id: 'preview',
      user_id: 'preview',
      subject_id: null,
      title: 'محاضرة تجريبية — اختبار شاشة المنبّه',
      instructor: 'فريق تذكير',
      description: 'هذه معاينة حيّة لشاشة المنبّه بملء الشاشة مع الصوت والاهتزاز وأزرار التحكم.',
      meeting_url: null,
      start_at: start.toISOString(),
      end_at: end.toISOString(),
      color: '#7251E8',
      status: 'upcoming',
      recurrence_rule: null,
      recurrence_group_id: null,
      is_recurrence_exception: false,
      reminder_overrides: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      subject: {
        id: 'preview-subject',
        name: 'اختبار المنبّه الذكي',
        color: '#7251E8',
        instructor: 'فريق تذكير',
        is_active: true,
      },
    };
  }, [isPreviewMode, fetchedLecture, allLectures]);

  const alarmConfig = useMemo(
    () => resolveEffectiveAlarmConfig(settings, isPreviewMode ? null : activeLecture),
    [settings, isPreviewMode, activeLecture],
  );

  // Live 1-second timer for countdown / elapsed time
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Acquire Screen Wake Lock while the Alarm Screen is visible
  useEffect(() => {
    const release = acquireAlarmWakeLock();
    return () => {
      release();
      stopAlarmPlayback();
    };
  }, []);

  const triggerAudioStart = useCallback(async () => {
    if (!alarmConfig.soundEnabled || isMuted) {
      setIsRinging(false);
      return;
    }

    const result = await startAlarmLoop({
      soundId: alarmConfig.soundId,
      volume: alarmConfig.volume,
      maxRepeats: alarmConfig.maxRepeats,
      vibrate: alarmConfig.vibrationEnabled,
      onAutoplayBlocked: () => {
        setAutoplayBlocked(true);
        setIsRinging(false);
      },
      onCompleted: () => {
        setIsRinging(false);
      },
    });

    if (result.started) {
      setAutoplayBlocked(false);
      setIsRinging(true);
    }
  }, [
    alarmConfig.soundEnabled,
    alarmConfig.soundId,
    alarmConfig.volume,
    alarmConfig.maxRepeats,
    alarmConfig.vibrationEnabled,
    isMuted,
  ]);

  // Start alarm audio & record ringing state once lecture is ready
  useEffect(() => {
    if (!activeLecture) return;

    if (!isPreviewMode && !recordedRingingRef.current) {
      recordedRingingRef.current = true;
      void acknowledgeMutation.mutateAsync({
        lectureId: activeLecture.id,
        action: 'ringing',
      }).catch(() => {});
    }

    if (!audioStartedRef.current && searchParams.get('action') !== 'snooze') {
      audioStartedRef.current = true;
      void triggerAudioStart();
    }
  }, [activeLecture, isPreviewMode, searchParams, triggerAudioStart, acknowledgeMutation]);

  const handleDismiss = useCallback(async () => {
    stopAlarmPlayback();
    setIsRinging(false);

    if (!isPreviewMode && activeLecture) {
      try {
        await acknowledgeMutation.mutateAsync({
          lectureId: activeLecture.id,
          action: 'dismissed',
        });
      } catch {
        // Still allow user to close alarm screen safely
      }
      toast.info('تم إيقاف المنبّه', `بقيت محاضرة «${activeLecture.title}» مجدولة في موعدها.`);
    } else {
      toast.info('تم إيقاف اختبار المنبّه');
    }

    navigate('/dashboard', { replace: true });
  }, [isPreviewMode, activeLecture, acknowledgeMutation, toast, navigate]);

  const handleSnooze = useCallback(
    async (minutes: 5 | 10 | 15 = selectedSnooze) => {
      stopAlarmPlayback();
      setIsRinging(false);

      if (isPreviewMode || !activeLecture) {
        toast.success(
          `تم اختبار الغفوة لمدة ${minutes} دقائق`,
          'في المنبّه الحقيقي يتم جدولة تذكير جديد واحد فقط تلقائياً.',
        );
        navigate('/notifications', { replace: true });
        return;
      }

      try {
        await snoozeMutation.mutateAsync({
          lectureId: activeLecture.id,
          minutes,
        });
        toast.success(
          `تم تفعيل الغفوة لمدة ${minutes} دقائق`,
          `سيعاود المنبّه تذكيرك بمحاضرة «${activeLecture.title}» بعد ${minutes} دقائق.`,
        );
        navigate('/dashboard', { replace: true });
      } catch {
        toast.error('تعذّر جدولة الغفوة حالياً، حاول مرة أخرى.');
      }
    },
    [selectedSnooze, isPreviewMode, activeLecture, snoozeMutation, toast, navigate],
  );

  const handleJoinLecture = useCallback(async () => {
    stopAlarmPlayback();
    setIsRinging(false);

    if (!activeLecture) {
      navigate('/dashboard', { replace: true });
      return;
    }

    if (!isPreviewMode) {
      try {
        await acknowledgeMutation.mutateAsync({
          lectureId: activeLecture.id,
          action: 'opened',
        });
      } catch {
        // do not block user from joining their lecture
      }
    }

    if (activeLecture.meeting_url) {
      window.open(activeLecture.meeting_url, '_blank', 'noopener,noreferrer');
      navigate(isPreviewMode ? '/dashboard' : `/lectures/${activeLecture.id}`, {
        replace: true,
      });
      return;
    }

    navigate(isPreviewMode ? '/dashboard' : `/lectures/${activeLecture.id}`, {
      replace: true,
    });
  }, [activeLecture, isPreviewMode, acknowledgeMutation, navigate]);

  // Handle direct push snooze action (`/alarm/:id?action=snooze&minutes=5&from=push`)
  useEffect(() => {
    if (
      !activeLecture ||
      isPreviewMode ||
      handledPushSnoozeRef.current ||
      searchParams.get('action') !== 'snooze'
    ) {
      return;
    }
    handledPushSnoozeRef.current = true;
    void handleSnooze(selectedSnooze);
  }, [activeLecture, isPreviewMode, searchParams, selectedSnooze, handleSnooze]);

  // Desktop keyboard accessibility (Escape = Dismiss, S = Snooze)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        void handleDismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDismiss]);

  const handleToggleMute = () => {
    if (isMuted) {
      setIsMuted(false);
      void startAlarmLoop({
        soundId: alarmConfig.soundId,
        volume: alarmConfig.volume,
        maxRepeats: alarmConfig.maxRepeats,
        vibrate: alarmConfig.vibrationEnabled,
        onAutoplayBlocked: () => setAutoplayBlocked(true),
        onCompleted: () => setIsRinging(false),
      }).then((res) => {
        if (res.started) {
          setAutoplayBlocked(false);
          setIsRinging(true);
        }
      });
    } else {
      setIsMuted(true);
      stopAlarmPlayback();
      setIsRinging(false);
    }
  };

  // Loading state
  if (!isPreviewMode && isLectureLoading) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-[#171329] p-6 text-white">
        <Loader2 className="h-10 w-10 animate-spin text-[#B9A5FF]" />
        <p className="text-sm font-bold text-[#B9A5FF]">جاري تجهيز شاشة المنبّه...</p>
      </div>
    );
  }

  // Missing or unauthorized lecture
  if (!activeLecture || (!isPreviewMode && isLectureError)) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-[#171329] p-6 text-center text-white">
        <div className="max-w-md space-y-5 rounded-3xl border border-white/10 bg-[#25203B] p-8 shadow-2xl">
          <AlarmClockOff className="mx-auto h-12 w-12 text-accent" />
          <h1 className="text-xl font-extrabold">تعذّر العثور على المحاضرة</h1>
          <p className="text-sm text-white/70">
            قد تكون هذه المحاضرة قد حُذفت أو أُلغيت، أو لا تملك صلاحية الوصول إليها.
          </p>
          <Link to="/dashboard" className="block">
            <Button variant="primary" fullWidth leftIcon={<ArrowRight className="h-4 w-4" />}>
              العودة إلى لوحة التحكم
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const accentColor = resolveLectureColor(activeLecture.color, activeLecture.subject?.color);
  const timing = formatElapsedOrCountdown(activeLecture.start_at, activeLecture.end_at, nowMs);

  return (
    <div className="relative flex min-h-dvh flex-col justify-between overflow-hidden bg-[#171329] text-white">
      {/* Ambient Glowing Background Orbs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 right-1/2 h-96 w-96 translate-x-1/2 rounded-full bg-[#7251E8]/30 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 -left-24 h-80 w-80 rounded-full bg-[#4930A8]/35 blur-[110px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-1/3 -right-24 h-64 w-64 rounded-full bg-[#F5C76A]/15 blur-[100px]"
      />

      {/* Top Bar: Logo + Status + Mute Toggle */}
      <header className="relative z-10 mx-auto flex w-full max-w-2xl items-center justify-between px-5 pt-5 sm:pt-7">
        <div className="flex items-center gap-2.5">
          <img
            src={logoImg}
            alt="شعار تذكير"
            className="h-9 w-9 rounded-2xl object-contain shadow-soft"
          />
          <div>
            <p className="text-sm font-extrabold leading-none text-white">تذكير</p>
            <p className="mt-0.5 text-[11px] font-medium text-[#B9A5FF]">
              {isPreviewMode ? 'وضع اختبار المنبّه' : 'جدولك.. في موعده'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold',
              isRinging
                ? 'bg-[#F5C76A]/20 text-[#F5C76A]'
                : 'bg-white/10 text-white/75',
            )}
          >
            <span
              className={cn(
                'h-2 w-2 rounded-full',
                isRinging ? 'animate-pulse bg-[#F5C76A]' : 'bg-white/50',
              )}
            />
            <span>{isRinging ? 'يرنّ الآن' : isMuted ? 'صامت' : 'جاهز'}</span>
          </span>

          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={isMuted ? 'تشغيل الصوت' : 'كتم الصوت'}
            className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-white transition-colors hover:bg-white/20"
          >
            {isMuted || !alarmConfig.soundEnabled ? (
              <VolumeX className="h-5 w-5 text-white/70" />
            ) : (
              <Volume2 className="h-5 w-5 text-[#F5C76A]" />
            )}
          </button>
        </div>
      </header>

      {/* Main Incoming-Call Center Stage */}
      <main className="relative z-10 mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-5 py-6 text-center">
        {/* Animated Alarm Bell with Concentric Sound Waves */}
        <div className="relative mb-6 flex h-32 w-32 items-center justify-center sm:h-36 sm:w-36">
          {isRinging && (
            <>
              <span
                aria-hidden="true"
                className="animate-alarm-wave absolute inset-0 rounded-full border-2 border-[#B9A5FF]/60"
              />
              <span
                aria-hidden="true"
                className="animate-alarm-wave-delay-1 absolute inset-0 rounded-full border-2 border-[#7251E8]/60"
              />
              <span
                aria-hidden="true"
                className="animate-alarm-wave-delay-2 absolute inset-0 rounded-full border-2 border-[#F5C76A]/50"
              />
            </>
          )}

          <div
            className="relative flex h-24 w-24 items-center justify-center rounded-full shadow-[0_0_50px_rgba(114,81,232,0.65)] sm:h-28 sm:w-28"
            style={{
              background: `linear-gradient(135deg, ${accentColor} 0%, #4930A8 100%)`,
            }}
          >
            <BellRing
              className={cn(
                'h-11 w-11 text-white sm:h-12 sm:w-12',
                isRinging && 'animate-alarm-bell',
              )}
              aria-hidden="true"
            />
          </div>
        </div>

        {/* Incoming Call Main Arabic Title */}
        <p className="text-sm font-extrabold tracking-wide text-[#F5C76A] sm:text-base">
          حان موعد محاضرتك!
        </p>

        {/* Lecture Title */}
        <h1 className="mt-2 max-w-xl text-2xl font-extrabold leading-snug text-white sm:text-4xl">
          {activeLecture.title}
        </h1>

        {/* Autoplay Blocked Interactive Unlock CTA */}
        {autoplayBlocked && alarmConfig.soundEnabled && !isMuted && (
          <button
            type="button"
            onClick={() => void triggerAudioStart()}
            className="mt-4 inline-flex items-center gap-2 rounded-2xl border border-[#F5C76A]/50 bg-[#F5C76A]/20 px-5 py-2.5 text-xs font-extrabold text-[#F5C76A] transition-transform hover:scale-[1.02]"
          >
            <Volume2 className="h-4 w-4" />
            <span>اضغط هنا لتشغيل صوت المنبّه (المتصفح يتطلب لمسة)</span>
          </button>
        )}

        {/* Lecture Info Card */}
        <div className="mt-6 w-full max-w-lg rounded-3xl border border-white/10 bg-[#25203B]/90 p-5 text-right shadow-2xl backdrop-blur-xl">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3.5">
            {activeLecture.subject ? (
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold text-white"
                style={{ backgroundColor: activeLecture.subject.color }}
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>{activeLecture.subject.name}</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-white/80">
                <BookOpen className="h-3.5 w-3.5" />
                <span>محاضرة مجدولة</span>
              </span>
            )}

            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold',
                timing.isLive
                  ? 'bg-[#F5C76A] text-[#171329]'
                  : 'bg-[#7251E8]/30 text-[#B9A5FF]',
              )}
            >
              <AlarmClock className="h-3.5 w-3.5" />
              <span>{timing.label}</span>
            </span>
          </div>

          <div className="mt-4 grid gap-3 text-xs sm:grid-cols-2 sm:text-sm">
            <div className="flex items-center gap-2.5 text-white/90">
              <Clock3 className="h-4 w-4 shrink-0 text-[#B9A5FF]" />
              <div>
                <p className="text-[11px] text-white/55">الموعد</p>
                <p className="font-bold">
                  {formatArabicShortDate(activeLecture.start_at, timezone)} •{' '}
                  {formatArabicTime(activeLecture.start_at, timezone)} –{' '}
                  {formatArabicTime(activeLecture.end_at, timezone)}
                </p>
              </div>
            </div>

            {activeLecture.instructor && (
              <div className="flex items-center gap-2.5 text-white/90">
                <User className="h-4 w-4 shrink-0 text-[#B9A5FF]" />
                <div>
                  <p className="text-[11px] text-white/55">المحاضر</p>
                  <p className="font-bold">{activeLecture.instructor}</p>
                </div>
              </div>
            )}
          </div>

          {activeLecture.description && (
            <div className="mt-3.5 flex items-start gap-2 rounded-2xl bg-white/[0.04] p-3 text-xs leading-relaxed text-white/80">
              <FileText className="mt-0.5 h-4 w-4 shrink-0 text-[#B9A5FF]" />
              <p className="line-clamp-3">{activeLecture.description}</p>
            </div>
          )}
        </div>
      </main>

      {/* Bottom Incoming-Call Action Dock (3 Large Accessible Buttons) */}
      <footer className="relative z-10 mx-auto w-full max-w-2xl space-y-4 px-5 pb-7 pt-2 sm:pb-10">
        {/* Quick Snooze Duration Selector (5 / 10 / 15 min) */}
        <div className="flex items-center justify-center gap-2">
          <span className="text-xs font-bold text-white/65">مدة الغفوة:</span>
          {SNOOZE_OPTIONS.map((mins) => (
            <button
              key={mins}
              type="button"
              onClick={() => setSelectedSnooze(mins)}
              className={cn(
                'rounded-full px-3 py-1 text-xs font-extrabold transition-all',
                selectedSnooze === mins
                  ? 'bg-[#F5C76A] text-[#171329] shadow-soft'
                  : 'bg-white/10 text-white/80 hover:bg-white/20',
              )}
            >
              {mins} دقائق
            </button>
          ))}
        </div>

        {/* 3 Large Incoming-Call Buttons */}
        <div className="grid gap-3 sm:grid-cols-3">
          {/* 1. Enter Lecture */}
          <button
            type="button"
            onClick={() => void handleJoinLecture()}
            disabled={acknowledgeMutation.isPending}
            className="flex min-h-[60px] items-center justify-center gap-2.5 rounded-3xl bg-gradient-to-l from-emerald-500 to-teal-500 px-5 py-4 text-base font-extrabold text-white shadow-[0_12px_30px_rgba(16,185,129,0.35)] transition-transform hover:-translate-y-0.5 active:scale-[0.98] disabled:opacity-60"
          >
            <ExternalLink className="h-5 w-5" />
            <span>دخول المحاضرة</span>
          </button>

          {/* 2. Snooze 5/10/15 minutes */}
          <button
            type="button"
            onClick={() => void handleSnooze(selectedSnooze)}
            disabled={snoozeMutation.isPending}
            className="flex min-h-[60px] items-center justify-center gap-2.5 rounded-3xl bg-gradient-to-l from-[#7251E8] to-[#4930A8] px-5 py-4 text-base font-extrabold text-white shadow-[0_12px_30px_rgba(114,81,232,0.4)] transition-transform hover:-translate-y-0.5 active:scale-[0.98] disabled:opacity-60"
          >
            <AlarmClock className="h-5 w-5 text-[#F5C76A]" />
            <span>
              {snoozeMutation.isPending
                ? 'جاري التأجيل...'
                : `غفوة ${selectedSnooze} دقائق`}
            </span>
          </button>

          {/* 3. Dismiss Alarm */}
          <button
            type="button"
            onClick={() => void handleDismiss()}
            disabled={acknowledgeMutation.isPending}
            className="flex min-h-[60px] items-center justify-center gap-2.5 rounded-3xl border border-rose-400/35 bg-rose-600/90 px-5 py-4 text-base font-extrabold text-white shadow-[0_12px_30px_rgba(225,29,72,0.35)] transition-transform hover:-translate-y-0.5 active:scale-[0.98] disabled:opacity-60"
          >
            <AlarmClockOff className="h-5 w-5" />
            <span>إيقاف المنبّه</span>
          </button>
        </div>

        <p className="text-center text-[11px] text-white/45">
          إيقاف المنبّه يُبقي المحاضرة مجدولة في موعدها • يمكنك الضغط على Esc للإيقاف السريع
        </p>
      </footer>
    </div>
  );
}
