import { useEffect, useMemo, useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertTriangle,
  Bell,
  BookOpen,
  Calendar,
  Check,
  Clock,
  Link2,
  Plus,
  Repeat,
  SlidersHorizontal,
  Sparkles,
  User,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { useAuth } from '@/features/auth/hooks/useAuth';
import {
  useCreateLectureMutation,
  useDashboardLecturesQuery,
  useUpdateLectureMutation,
} from '@/features/lectures/hooks/useLectures';
import {
  lectureFormSchema,
  type LectureFormValues,
} from '@/features/lectures/schemas/lectureSchema';
import type { RecurrenceMutationScope } from '@/features/lectures/services/lectureService';
import {
  detectScheduleConflicts,
  type ConflictCheckResult,
} from '@/features/lectures/utils/conflictDetection';
import {
  MAX_RECURRENCE_OCCURRENCES,
  buildRecurrencePreviewText,
  generateRecurrenceOccurrences,
} from '@/features/lectures/utils/recurrence';
import {
  useCreateSubjectMutation,
  useSubjectsQuery,
} from '@/features/subjects/hooks/useSubjects';
import { useToast } from '@/hooks/useToast';
import type {
  LectureWithSubject,
  RecurrenceEndType,
  RecurrenceFrequency,
  WeekdayTimeSlot,
} from '@/types/database';
import { DEFAULT_LECTURE_COLOR, LECTURE_COLOR_OPTIONS } from '@/utils/colors';
import { cn } from '@/utils/cn';
import {
  ARABIC_WEEKDAYS_FULL,
  ARABIC_WEEKDAYS_SHORT,
  CALENDAR_WEEKDAY_ORDER,
  addDaysToDateStr,
  getDayOfWeekFromDateStr,
  getTodayDateStr,
  utcIsoToZonedParts,
  zonedDateTimeToUtcIso,
} from '@/utils/dateTime';
import { DEFAULT_TIMEZONE, getTimezoneLabel } from '@/utils/timezones';

export interface LecturePrefill {
  date?: string;
  startTime?: string;
  endTime?: string;
  subjectId?: string;
}

interface LectureFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingLecture?: LectureWithSubject | null;
  prefill?: LecturePrefill | null;
}

const RECURRING_FREQUENCIES: { value: Exclude<RecurrenceFrequency, 'none'>; label: string }[] = [
  { value: 'daily', label: 'يومياً' },
  { value: 'weekly', label: 'أسبوعياً' },
  { value: 'biweekly', label: 'كل أسبوعين' },
  { value: 'custom_weekdays', label: 'أيام محددة' },
  { value: 'monthly', label: 'شهرياً' },
];

const END_TYPES: { value: RecurrenceEndType; label: string }[] = [
  { value: 'until_date', label: 'ينتهي في تاريخ' },
  { value: 'after_count', label: 'بعد عدد محاضرات' },
  { value: 'never', label: 'مستمر (بدون نهاية)' },
];

const EDIT_SCOPES: { value: RecurrenceMutationScope; title: string; desc: string }[] = [
  {
    value: 'single',
    title: 'هذه المحاضرة فقط',
    desc: 'يُطبّق كاستثناء دون التأثير على باقي المواعيد',
  },
  {
    value: 'following',
    title: 'هذه المحاضرة والتالية لها',
    desc: 'يُحدّث المواعيد القادمة فقط ويحافظ على السابقة',
  },
  {
    value: 'all',
    title: 'السلسلة بالكامل',
    desc: 'يُحدّث جميع المواعيد غير المكتملة في السلسلة',
  },
];

export function LectureFormModal({
  isOpen,
  onClose,
  editingLecture = null,
  prefill = null,
}: LectureFormModalProps) {
  const { profile } = useAuth();
  const toast = useToast();
  const timezone = profile?.timezone || DEFAULT_TIMEZONE;

  const { data: subjects = [] } = useSubjectsQuery();
  const { data: existingLectures = [] } = useDashboardLecturesQuery();
  const createSubjectMutation = useCreateSubjectMutation();
  const createLectureMutation = useCreateLectureMutation();
  const updateLectureMutation = useUpdateLectureMutation();

  const [serverError, setServerError] = useState<string | null>(null);
  const [showQuickSubject, setShowQuickSubject] = useState(false);
  const [newSubjectName, setNewSubjectName] = useState('');
  const [quickSubjectError, setQuickSubjectError] = useState<string | null>(null);
  const [usePerDayTimes, setUsePerDayTimes] = useState(false);
  const [editScope, setEditScope] = useState<RecurrenceMutationScope>('single');
  const [pendingConflictValues, setPendingConflictValues] =
    useState<LectureFormValues | null>(null);
  const [conflictResult, setConflictResult] = useState<ConflictCheckResult | null>(null);

  const isEditMode = Boolean(editingLecture);
  const activeSubjects = useMemo(
    () => subjects.filter((s) => s.is_active !== false),
    [subjects],
  );

  const defaultValues = useMemo<LectureFormValues>(() => {
    if (editingLecture) {
      const startParts = utcIsoToZonedParts(editingLecture.start_at, timezone);
      const endParts = utcIsoToZonedParts(editingLecture.end_at, timezone);
      return {
        title: editingLecture.title,
        subjectId: editingLecture.subject_id ?? '',
        instructor: editingLecture.instructor ?? '',
        date: startParts.dateStr,
        startTime: startParts.timeStr,
        endTime: endParts.timeStr,
        meetingUrl: editingLecture.meeting_url ?? '',
        description: editingLecture.description ?? '',
        color:
          editingLecture.color || editingLecture.subject?.color || DEFAULT_LECTURE_COLOR,
        status: editingLecture.status,
        recurrenceFrequency: 'none',
        recurrenceWeekdays: [],
        weekdaySlots: {},
        recurrenceEndType: 'until_date',
        recurrenceUntil: '',
        recurrenceCount: 12,
        reminderUseDefaults: editingLecture.reminder_overrides
          ? editingLecture.reminder_overrides.use_defaults
          : true,
        reminderEnabled: editingLecture.reminder_overrides
          ? editingLecture.reminder_overrides.enabled
          : true,
        reminderOffsets: editingLecture.reminder_overrides?.offsets_minutes ?? [
          -60, -30, -10, 0,
        ],
        alarmEnabled: editingLecture.reminder_overrides?.alarm_enabled ?? true,
        alarmSoundEnabled: editingLecture.reminder_overrides?.alarm_sound_enabled ?? true,
      };
    }

    const baseDate = prefill?.date || getTodayDateStr(timezone);
    const prefilledSubject = prefill?.subjectId
      ? subjects.find((s) => s.id === prefill.subjectId)
      : undefined;

    return {
      title: '',
      subjectId: prefill?.subjectId || '',
      instructor: prefilledSubject?.instructor ?? '',
      date: baseDate,
      startTime: prefill?.startTime || '10:00',
      endTime: prefill?.endTime || '11:30',
      meetingUrl: '',
      description: '',
      color: prefilledSubject?.color || DEFAULT_LECTURE_COLOR,
      status: 'upcoming',
      recurrenceFrequency: 'none',
      recurrenceWeekdays: [getDayOfWeekFromDateStr(baseDate)],
      weekdaySlots: {},
      recurrenceEndType: 'until_date',
      recurrenceUntil: addDaysToDateStr(baseDate, 42),
      recurrenceCount: 12,
      reminderUseDefaults: true,
      reminderEnabled: true,
      reminderOffsets: [-60, -30, -10, 0],
      alarmEnabled: true,
      alarmSoundEnabled: true,
    };
  }, [editingLecture, prefill, subjects, timezone]);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<LectureFormValues>({
    resolver: zodResolver(lectureFormSchema),
    defaultValues,
  });

  const initKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      initKeyRef.current = null;
      return;
    }

    const nextKey = `${editingLecture?.id ?? 'new'}:${prefill?.date ?? ''}:${
      prefill?.startTime ?? ''
    }:${prefill?.endTime ?? ''}:${prefill?.subjectId ?? ''}`;

    if (initKeyRef.current === nextKey) return;
    initKeyRef.current = nextKey;

    reset(defaultValues);
    setServerError(null);
    setShowQuickSubject(false);
    setNewSubjectName('');
    setQuickSubjectError(null);
    setUsePerDayTimes(false);
    setEditScope('single');
    setPendingConflictValues(null);
    setConflictResult(null);
  }, [isOpen, editingLecture?.id, prefill?.date, prefill?.startTime, prefill?.endTime, prefill?.subjectId, defaultValues, reset]);

  const selectedColor = watch('color');
  const selectedFrequency = watch('recurrenceFrequency');
  const selectedWeekdays = watch('recurrenceWeekdays');
  const watchedWeekdaySlots = watch('weekdaySlots');
  const weekdaySlots = useMemo(
    () => watchedWeekdaySlots ?? {},
    [watchedWeekdaySlots],
  );
  const endType = watch('recurrenceEndType');
  const watchedDate = watch('date');
  const watchedStart = watch('startTime');
  const watchedEnd = watch('endTime');
  const watchedUntil = watch('recurrenceUntil');
  const watchedCount = watch('recurrenceCount');

  const isRecurringCreate = !isEditMode && selectedFrequency !== 'none';
  const supportsMultiWeekdays =
    selectedFrequency === 'weekly' ||
    selectedFrequency === 'biweekly' ||
    selectedFrequency === 'custom_weekdays';

  const numericWeekdaySlots = useMemo(() => {
    if (!usePerDayTimes) return undefined;
    const map: Record<number, WeekdayTimeSlot> = {};
    for (const d of selectedWeekdays) {
      const slot = weekdaySlots[String(d)];
      if (slot && slot.startTime && slot.endTime) {
        map[d] = slot;
      }
    }
    return map;
  }, [usePerDayTimes, selectedWeekdays, weekdaySlots]);

  const recurrencePreview = useMemo(() => {
    if (!isRecurringCreate) return null;
    if (!watchedDate || !watchedStart || !watchedEnd || watchedEnd <= watchedStart) {
      return null;
    }
    if (endType === 'until_date' && (!watchedUntil || watchedUntil < watchedDate)) {
      return null;
    }
    if (selectedFrequency === 'custom_weekdays' && selectedWeekdays.length === 0) {
      return null;
    }

    const input = {
      startDate: watchedDate,
      startTime: watchedStart,
      endTime: watchedEnd,
      timezone,
      frequency: selectedFrequency,
      weekdays: supportsMultiWeekdays ? selectedWeekdays : undefined,
      weekdaySlots: numericWeekdaySlots,
      endType,
      until: watchedUntil,
      count: watchedCount,
    };

    const generated = generateRecurrenceOccurrences(input);
    return {
      ...generated,
      text: buildRecurrencePreviewText(input, generated.occurrences.length),
    };
  }, [
    isRecurringCreate,
    watchedDate,
    watchedStart,
    watchedEnd,
    timezone,
    selectedFrequency,
    supportsMultiWeekdays,
    selectedWeekdays,
    numericWeekdaySlots,
    endType,
    watchedUntil,
    watchedCount,
  ]);

  const toggleWeekday = (day: number) => {
    const exists = selectedWeekdays.includes(day);
    const next = exists
      ? selectedWeekdays.filter((d) => d !== day)
      : [...selectedWeekdays, day].sort((a, b) => a - b);
    setValue('recurrenceWeekdays', next, { shouldValidate: true });

    if (!exists && usePerDayTimes && !weekdaySlots[String(day)]) {
      setValue('weekdaySlots', {
        ...weekdaySlots,
        [String(day)]: { startTime: watchedStart || '10:00', endTime: watchedEnd || '11:30' },
      });
    }
  };

  const updateWeekdaySlot = (
    day: number,
    field: 'startTime' | 'endTime',
    value: string,
  ) => {
    const current = weekdaySlots[String(day)] ?? {
      startTime: watchedStart || '10:00',
      endTime: watchedEnd || '11:30',
    };
    setValue(
      'weekdaySlots',
      {
        ...weekdaySlots,
        [String(day)]: { ...current, [field]: value },
      },
      { shouldValidate: true },
    );
  };

  const handleSubjectChange = (subjectId: string) => {
    setValue('subjectId', subjectId);
    const found = subjects.find((s) => s.id === subjectId);
    if (found) {
      if (found.color) setValue('color', found.color);
      if (found.instructor && !watch('instructor')) {
        setValue('instructor', found.instructor);
      }
    }
  };

  const handleQuickCreateSubject = async () => {
    const trimmed = newSubjectName.trim();
    if (!trimmed) {
      setQuickSubjectError('يرجى كتابة اسم المادة');
      return;
    }
    setQuickSubjectError(null);
    try {
      const created = await createSubjectMutation.mutateAsync({
        name: trimmed,
        color: selectedColor,
        instructor: watch('instructor') || '',
        description: '',
        isActive: true,
      });
      setValue('subjectId', created.id);
      setNewSubjectName('');
      setShowQuickSubject(false);
      toast.success('تم إضافة المادة واختيارها');
    } catch (error) {
      setQuickSubjectError(error instanceof Error ? error.message : 'تعذّر إنشاء المادة.');
    }
  };

  const executeSave = async (values: LectureFormValues) => {
    setServerError(null);
    const payloadToSave: LectureFormValues = {
      ...values,
      weekdaySlots: usePerDayTimes ? values.weekdaySlots : {},
    };

    try {
      if (editingLecture) {
        const res = await updateLectureMutation.mutateAsync({
          originalLecture: editingLecture,
          values: payloadToSave,
          scope: editingLecture.recurrence_group_id ? editScope : 'single',
        });
        toast.success(
          res.updatedCount > 1
            ? `تم تحديث ${res.updatedCount} محاضرات وتحديث تذكيراتها بنجاح`
            : 'تم تحديث المحاضرة وتذكيراتها بنجاح',
        );
      } else {
        const result = await createLectureMutation.mutateAsync(payloadToSave);
        if (result.count > 1) {
          toast.success(
            `تم جدولة ${result.count} محاضرة متكررة مع تذكيراتها`,
            result.truncatedByLimit
              ? `تم تطبيق الحد الأقصى الآمن (${MAX_RECURRENCE_OCCURRENCES} محاضرة).`
              : undefined,
          );
        } else {
          toast.success('تمت إضافة المحاضرة وجدولة تذكيراتها بنجاح');
        }
      }
      setPendingConflictValues(null);
      setConflictResult(null);
      onClose();
    } catch (error) {
      setServerError(
        error instanceof Error
          ? error.message
          : 'حدث خطأ أثناء حفظ المحاضرة. يرجى المحاولة مرة أخرى.',
      );
    }
  };

  const onSubmit = async (values: LectureFormValues) => {
    setServerError(null);

    // Run real-time schedule conflict & duplicate check before writing
    const candidates = isEditMode
      ? [
          {
            dateStr: values.date,
            start_at: zonedDateTimeToUtcIso(values.date, values.startTime, timezone),
            end_at: zonedDateTimeToUtcIso(values.date, values.endTime, timezone),
          },
        ]
      : generateRecurrenceOccurrences({
          startDate: values.date,
          startTime: values.startTime,
          endTime: values.endTime,
          timezone,
          frequency: values.recurrenceFrequency,
          weekdays: supportsMultiWeekdays ? values.recurrenceWeekdays : undefined,
          weekdaySlots: numericWeekdaySlots,
          endType: values.recurrenceEndType,
          until: values.recurrenceUntil,
          count: values.recurrenceCount,
        }).occurrences;

    const check = detectScheduleConflicts({
      candidates,
      existingLectures,
      excludeLectureIds: editingLecture ? [editingLecture.id] : [],
      candidateTitle: values.title,
      candidateSubjectId: values.subjectId || null,
      timezone,
    });

    if (check.hasConflicts) {
      setConflictResult(check);
      setPendingConflictValues(values);
      return;
    }

    await executeSave(values);
  };

  const isSaving =
    isSubmitting || createLectureMutation.isPending || updateLectureMutation.isPending;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditMode ? 'تعديل المحاضرة' : 'جدولة محاضرة جديدة'}
      subtitle={`المنطقة الزمنية المعتمدة: ${getTimezoneLabel(timezone)}`}
      size="lg"
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        {serverError && <Alert variant="error">{serverError}</Alert>}

        {/* Conflict & Duplicate Warning Confirmation Banner */}
        {conflictResult && pendingConflictValues && (
          <div className="space-y-3 rounded-2xl border border-amber-300 bg-amber-50/90 p-4 dark:border-amber-500/40 dark:bg-amber-950/35">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-accent" />
              <div className="space-y-1">
                <p className="text-sm font-extrabold text-amber-950 dark:text-amber-100">
                  {conflictResult.duplicateCount > 0
                    ? 'تنبيه: تعارض وتكرار محتمل في الجدول!'
                    : 'تنبيه: يوجد تعارض في التوقيت مع محاضرات أخرى!'}
                </p>
                <p className="text-xs text-amber-900/80 dark:text-amber-200/80">
                  تم العثور على {conflictResult.conflicts.length} تعارض في جدولك:
                </p>
              </div>
            </div>

            <ul className="max-h-32 space-y-1.5 overflow-y-auto rounded-xl bg-surface/80 p-2.5 text-xs dark:bg-dark-surface/70">
              {conflictResult.conflicts.slice(0, 5).map((c, idx) => (
                <li
                  key={`${c.existingLecture.id}-${idx}`}
                  className="flex flex-wrap items-center justify-between gap-2"
                >
                  <span className="font-bold text-dark dark:text-white">{c.summary}</span>
                  {c.isLikelyDuplicate && (
                    <Badge variant="accent" className="px-2 py-0 text-[10px]">
                      تكرار مطابق
                    </Badge>
                  )}
                </li>
              ))}
              {conflictResult.conflicts.length > 5 && (
                <li className="text-[11px] font-semibold text-dark/60 dark:text-white/60">
                  و {conflictResult.conflicts.length - 5} تعارضات أخرى...
                </li>
              )}
            </ul>

            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setConflictResult(null);
                  setPendingConflictValues(null);
                }}
              >
                العودة وتعديل الوقت
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                isLoading={isSaving}
                onClick={() => void executeSave(pendingConflictValues)}
              >
                تأكيد الحفظ رغم التعارض
              </Button>
            </div>
          </div>
        )}

        {/* One-time vs Recurring Clear Selector (Create Mode) */}
        {!isEditMode && (
          <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-primary/15 bg-background/70 p-1.5 dark:border-white/[0.08] dark:bg-dark-bg/60">
            <button
              type="button"
              onClick={() => setValue('recurrenceFrequency', 'none')}
              className={cn(
                'flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-extrabold transition-all',
                selectedFrequency === 'none'
                  ? 'bg-brand-gradient text-white shadow-soft'
                  : 'text-dark/70 hover:text-primary dark:text-white/75 dark:hover:text-lavender',
              )}
            >
              <Calendar className="h-4 w-4" />
              <span>محاضرة لمرة واحدة</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (selectedFrequency === 'none') {
                  setValue('recurrenceFrequency', 'weekly');
                }
              }}
              className={cn(
                'flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-extrabold transition-all',
                selectedFrequency !== 'none'
                  ? 'bg-brand-gradient text-white shadow-soft'
                  : 'text-dark/70 hover:text-primary dark:text-white/75 dark:hover:text-lavender',
              )}
            >
              <Repeat className="h-4 w-4" />
              <span>جدول متكرر</span>
            </button>
          </div>
        )}

        {/* Scoped Edit Selector when Editing a Recurring Occurrence */}
        {isEditMode && editingLecture?.recurrence_group_id && (
          <div className="space-y-2 rounded-2xl border border-primary/15 bg-primary-50/45 p-4 dark:border-lavender/20 dark:bg-primary/10">
            <p className="flex items-center gap-2 text-xs font-extrabold text-primary dark:text-lavender">
              <Repeat className="h-4 w-4" />
              <span>نطاق التعديل لهذه المحاضرة المتكررة</span>
            </p>
            <div className="grid gap-2 sm:grid-cols-3">
              {EDIT_SCOPES.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setEditScope(opt.value)}
                  className={cn(
                    'rounded-xl border p-2.5 text-right transition-all',
                    editScope === opt.value
                      ? 'border-primary bg-surface shadow-soft dark:border-lavender dark:bg-dark-surface'
                      : 'border-primary/10 bg-surface/50 hover:border-primary/30 dark:border-white/10 dark:bg-dark-bg/40',
                  )}
                >
                  <p className="text-xs font-extrabold text-dark dark:text-white">
                    {opt.title}
                  </p>
                  <p className="mt-0.5 text-[10px] leading-snug text-dark/60 dark:text-white/60">
                    {opt.desc}
                  </p>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Title */}
        <Input
          label="عنوان المحاضرة *"
          placeholder="مثال: المحاضرة الرابعة — تصميم قواعد البيانات"
          startIcon={<BookOpen className="h-4 w-4" />}
          error={errors.title?.message}
          {...register('title')}
        />

        {/* Subject + Instructor */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="lecture-subject"
                className="block text-sm font-semibold text-dark dark:text-white/90"
              >
                المادة الدراسية
              </label>
              <button
                type="button"
                onClick={() => setShowQuickSubject((prev) => !prev)}
                className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline dark:text-lavender"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>مادة جديدة</span>
              </button>
            </div>

            <select
              id="lecture-subject"
              value={watch('subjectId')}
              onChange={(e) => handleSubjectChange(e.target.value)}
              className="h-12 w-full rounded-xl border border-primary/20 bg-surface px-3.5 text-sm text-dark transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 dark:border-white/10 dark:bg-dark-bg/70 dark:text-white"
            >
              <option value="">بدون مادة محددة</option>
              {activeSubjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.name}
                </option>
              ))}
            </select>

            {showQuickSubject && (
              <div className="mt-2 space-y-2 rounded-2xl border border-primary/15 bg-primary-50/50 p-3 dark:border-white/10 dark:bg-dark-elevated/60">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newSubjectName}
                    onChange={(e) => setNewSubjectName(e.target.value)}
                    placeholder="اكتب اسم المادة..."
                    className="h-9 flex-1 rounded-xl border border-primary/20 bg-surface px-3 text-xs text-dark focus:border-primary focus:outline-none dark:border-white/10 dark:bg-dark-bg dark:text-white"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    isLoading={createSubjectMutation.isPending}
                    onClick={() => void handleQuickCreateSubject()}
                  >
                    إضافة
                  </Button>
                </div>
                {quickSubjectError && (
                  <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                    {quickSubjectError}
                  </p>
                )}
              </div>
            )}
          </div>

          <Input
            label="اسم المحاضر"
            placeholder="مثال: د. طارق منصور"
            startIcon={<User className="h-4 w-4" />}
            error={errors.instructor?.message}
            {...register('instructor')}
          />
        </div>

        {/* Date & Default Times */}
        <div className="grid gap-4 sm:grid-cols-3">
          <Input
            label={isRecurringCreate ? 'تاريخ البداية *' : 'التاريخ *'}
            type="date"
            dir="ltr"
            startIcon={<Calendar className="h-4 w-4" />}
            error={errors.date?.message}
            {...register('date')}
          />

          <Input
            label="وقت البداية *"
            type="time"
            dir="ltr"
            startIcon={<Clock className="h-4 w-4" />}
            error={errors.startTime?.message}
            {...register('startTime')}
          />

          <Input
            label="وقت النهاية *"
            type="time"
            dir="ltr"
            startIcon={<Clock className="h-4 w-4" />}
            error={errors.endTime?.message}
            {...register('endTime')}
          />
        </div>

        {/* Advanced Recurrence Panel */}
        {isRecurringCreate && (
          <div className="space-y-4 rounded-2xl border border-primary/15 bg-background/75 p-4 dark:border-white/[0.08] dark:bg-dark-bg/55">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-extrabold text-dark dark:text-white">
                <Repeat className="h-4 w-4 text-primary dark:text-lavender" />
                <span>إعدادات التكرار والجدول الأسبوعي</span>
              </div>
            </div>

            {/* Frequency Pills */}
            <div className="flex flex-wrap gap-1.5">
              {RECURRING_FREQUENCIES.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setValue('recurrenceFrequency', opt.value)}
                  className={cn(
                    'rounded-xl border px-3 py-1.5 text-xs font-bold transition-all',
                    selectedFrequency === opt.value
                      ? 'border-primary bg-primary text-white shadow-soft'
                      : 'border-primary/15 bg-surface text-dark/75 hover:border-primary/40 dark:border-white/10 dark:bg-dark-surface dark:text-white/75',
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Multi-Weekday Selector + Per-Day Different Times */}
            {supportsMultiWeekdays && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-dark/80 dark:text-white/80">
                    أيام الأسبوع ({selectedWeekdays.length} محددة)
                  </span>

                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-primary dark:text-lavender">
                    <input
                      type="checkbox"
                      checked={usePerDayTimes}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setUsePerDayTimes(checked);
                        if (checked) {
                          const init: Record<string, WeekdayTimeSlot> = { ...weekdaySlots };
                          for (const d of selectedWeekdays) {
                            if (!init[String(d)]) {
                              init[String(d)] = {
                                startTime: watchedStart || '10:00',
                                endTime: watchedEnd || '11:30',
                              };
                            }
                          }
                          setValue('weekdaySlots', init);
                        }
                      }}
                      className="h-4 w-4 rounded accent-primary"
                    />
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    <span>تحديد أوقات مختلفة لكل يوم</span>
                  </label>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {CALENDAR_WEEKDAY_ORDER.map((dayIndex) => {
                    const checked = selectedWeekdays.includes(dayIndex);
                    return (
                      <button
                        key={dayIndex}
                        type="button"
                        onClick={() => toggleWeekday(dayIndex)}
                        aria-pressed={checked}
                        className={cn(
                          'rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors',
                          checked
                            ? 'border-primary bg-primary text-white shadow-soft'
                            : 'border-primary/20 bg-surface text-dark/75 hover:border-primary/40 dark:border-white/10 dark:bg-dark-surface dark:text-white/75',
                        )}
                      >
                        {ARABIC_WEEKDAYS_SHORT[dayIndex]}
                      </button>
                    );
                  })}
                </div>

                {usePerDayTimes && selectedWeekdays.length > 0 && (
                  <div className="space-y-2 rounded-2xl border border-primary/10 bg-surface/80 p-3 dark:border-white/[0.06] dark:bg-dark-surface/60">
                    <p className="text-[11px] font-bold text-dark/60 dark:text-white/60">
                      حدّد وقت البداية والنهاية لكل يوم بشكل مستقل:
                    </p>
                    {selectedWeekdays.map((day) => {
                      const slot = weekdaySlots[String(day)] ?? {
                        startTime: watchedStart || '10:00',
                        endTime: watchedEnd || '11:30',
                      };
                      return (
                        <div
                          key={day}
                          className="grid grid-cols-12 items-center gap-2 text-xs"
                        >
                          <span className="col-span-4 font-extrabold text-dark dark:text-white">
                            {ARABIC_WEEKDAYS_FULL[day]}
                          </span>
                          <input
                            type="time"
                            dir="ltr"
                            aria-label={`بداية ${ARABIC_WEEKDAYS_FULL[day]}`}
                            value={slot.startTime}
                            onChange={(e) =>
                              updateWeekdaySlot(day, 'startTime', e.target.value)
                            }
                            className="col-span-4 h-9 rounded-lg border border-primary/20 bg-background px-2 text-xs dark:border-white/10 dark:bg-dark-bg dark:text-white"
                          />
                          <input
                            type="time"
                            dir="ltr"
                            aria-label={`نهاية ${ARABIC_WEEKDAYS_FULL[day]}`}
                            value={slot.endTime}
                            onChange={(e) =>
                              updateWeekdaySlot(day, 'endTime', e.target.value)
                            }
                            className="col-span-4 h-9 rounded-lg border border-primary/20 bg-background px-2 text-xs dark:border-white/10 dark:bg-dark-bg dark:text-white"
                          />
                        </div>
                      );
                    })}
                  </div>
                )}

                {errors.recurrenceWeekdays?.message && (
                  <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                    {errors.recurrenceWeekdays.message}
                  </p>
                )}
              </div>
            )}

            {/* Duration Options: Until Date / After Count / Never */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="recurrence-end-type"
                  className="block text-xs font-bold text-dark/80 dark:text-white/80"
                >
                  مدة التكرار
                </label>
                <select
                  id="recurrence-end-type"
                  className="h-11 w-full rounded-xl border border-primary/20 bg-surface px-3 text-xs font-bold text-dark dark:border-white/10 dark:bg-dark-surface dark:text-white"
                  {...register('recurrenceEndType')}
                >
                  {END_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>

              {endType === 'until_date' && (
                <Input
                  label="تاريخ الانتهاء *"
                  type="date"
                  dir="ltr"
                  min={watchedDate}
                  error={errors.recurrenceUntil?.message}
                  {...register('recurrenceUntil')}
                />
              )}

              {endType === 'after_count' && (
                <Input
                  label="عدد المحاضرات *"
                  type="number"
                  min={1}
                  max={MAX_RECURRENCE_OCCURRENCES}
                  error={errors.recurrenceCount?.message}
                  {...register('recurrenceCount', { valueAsNumber: true })}
                />
              )}
            </div>

            {/* Natural Language Live Preview */}
            {recurrencePreview && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-primary/20 bg-primary-50/80 px-3.5 py-3 text-xs font-bold text-primary dark:border-lavender/25 dark:bg-primary/20 dark:text-lavender">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                <p className="leading-relaxed">{recurrencePreview.text}</p>
              </div>
            )}
          </div>
        )}

        {/* Meeting URL */}
        <Input
          label="رابط المحاضرة (Zoom / Meet / Teams)"
          type="url"
          dir="ltr"
          className="text-right"
          placeholder="https://meet.google.com/xxx-xxxx-xxx"
          startIcon={<Link2 className="h-4 w-4" />}
          error={errors.meetingUrl?.message}
          {...register('meetingUrl')}
        />

        {/* Description */}
        <div className="space-y-1.5">
          <label
            htmlFor="lecture-description"
            className="block text-sm font-semibold text-dark dark:text-white/90"
          >
            الوصف والملاحظات
          </label>
          <textarea
            id="lecture-description"
            rows={2}
            placeholder="أضف تفاصيل المحاضرة أو القاعة أو الملاحظات..."
            className="w-full rounded-xl border border-primary/20 bg-surface p-3 text-sm text-dark placeholder:text-dark/40 focus:border-primary focus:outline-none dark:border-white/10 dark:bg-dark-bg/70 dark:text-white"
            {...register('description')}
          />
        </div>

        {/* Color & Status */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <span className="block text-sm font-semibold text-dark dark:text-white/90">
              اللون في الجدول
            </span>
            <div className="flex flex-wrap gap-2">
              {LECTURE_COLOR_OPTIONS.map((option) => {
                const active = selectedColor.toLowerCase() === option.hex.toLowerCase();
                return (
                  <button
                    key={option.hex}
                    type="button"
                    aria-label={option.label}
                    title={option.label}
                    onClick={() => setValue('color', option.hex)}
                    className={cn(
                      'flex h-8 w-8 items-center justify-center rounded-full border-2 transition-transform hover:scale-105',
                      active
                        ? 'scale-110 border-dark dark:border-white'
                        : 'border-transparent',
                    )}
                    style={{ backgroundColor: option.hex }}
                  >
                    {active && <Check className="h-4 w-4 text-white drop-shadow" />}
                  </button>
                );
              })}
            </div>
          </div>

          {isEditMode && (
            <div className="space-y-1.5">
              <label
                htmlFor="lecture-status"
                className="block text-sm font-semibold text-dark dark:text-white/90"
              >
                حالة المحاضرة
              </label>
              <select
                id="lecture-status"
                className="h-12 w-full rounded-xl border border-primary/20 bg-surface px-3.5 text-sm dark:border-white/10 dark:bg-dark-bg/70 dark:text-white"
                {...register('status')}
              >
                <option value="upcoming">قادمة</option>
                <option value="completed">مكتملة</option>
                <option value="cancelled">ملغاة</option>
              </select>
            </div>
          )}
        </div>

        {/* Per-Lecture Smart Reminder Overrides */}
        <div className="space-y-3 rounded-2xl border border-primary/15 bg-background/70 p-4 dark:border-white/[0.07] dark:bg-dark-bg/50">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-extrabold text-dark dark:text-white">
              <Bell className="h-4 w-4 text-primary dark:text-lavender" />
              <span>تذكيرات هذه المحاضرة</span>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-dark/75 dark:text-white/75">
              <input
                type="checkbox"
                className="h-4 w-4 rounded accent-primary"
                {...register('reminderUseDefaults')}
              />
              <span>استخدام إعداداتي الافتراضية</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-4 border-t border-primary/10 pt-2.5 text-xs font-semibold text-dark/80 dark:border-white/[0.07] dark:text-white/80">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                className="h-4 w-4 rounded accent-primary"
                {...register('alarmEnabled')}
              />
              <span>تفعيل شاشة المنبّه لهذه المحاضرة</span>
            </label>

            {watch('alarmEnabled') && (
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded accent-primary"
                  {...register('alarmSoundEnabled')}
                />
                <span>تشغيل صوت المنبّه</span>
              </label>
            )}
          </div>

          {!watch('reminderUseDefaults') && (
            <div className="space-y-3 border-t border-primary/10 pt-3 dark:border-white/[0.07]">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-dark dark:text-white">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded accent-primary"
                  {...register('reminderEnabled')}
                />
                <span>تفعيل التذكيرات لهذه المحاضرة</span>
              </label>

              {watch('reminderEnabled') && (
                <div className="flex flex-wrap gap-2">
                  {[
                    { offset: -60, label: 'قبل 60 د' },
                    { offset: -30, label: 'قبل 30 د' },
                    { offset: -15, label: 'قبل 15 د' },
                    { offset: -10, label: 'قبل 10 د' },
                    { offset: 0, label: 'عند البدء' },
                    { offset: 10, label: 'متابعة +10 د' },
                  ].map((opt) => {
                    const current = watch('reminderOffsets') ?? [];
                    const active = current.includes(opt.offset);
                    return (
                      <button
                        key={opt.offset}
                        type="button"
                        onClick={() => {
                          const next = active
                            ? current.filter((v) => v !== opt.offset)
                            : [...current, opt.offset].sort((a, b) => a - b);
                          setValue('reminderOffsets', next);
                        }}
                        className={cn(
                          'rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors',
                          active
                            ? 'border-primary bg-primary text-white shadow-soft'
                            : 'border-primary/20 bg-surface text-dark/75 dark:border-white/10 dark:bg-dark-surface dark:text-white/75',
                        )}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex flex-col-reverse gap-2.5 border-t border-primary/10 pt-4 sm:flex-row sm:justify-end dark:border-white/[0.07]">
          <Button type="button" variant="outline" onClick={onClose} disabled={isSaving}>
            إلغاء
          </Button>
          <Button
            type="submit"
            variant="primary"
            isLoading={isSaving}
            loadingText={isEditMode ? 'جاري حفظ التعديلات...' : 'جاري جدولة المحاضرة...'}
          >
            {isEditMode ? 'حفظ التغييرات' : 'حفظ المحاضرة'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
