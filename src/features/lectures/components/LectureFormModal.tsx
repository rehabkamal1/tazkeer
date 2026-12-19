import { useEffect, useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Bell,
  BookOpen,
  Calendar,
  Check,
  Clock,
  Link2,
  Plus,
  Repeat,
  User,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { useAuth } from '@/features/auth/hooks/useAuth';
import {
  useCreateLectureMutation,
  useUpdateLectureMutation,
} from '@/features/lectures/hooks/useLectures';
import {
  lectureFormSchema,
  type LectureFormValues,
} from '@/features/lectures/schemas/lectureSchema';
import {
  MAX_RECURRENCE_OCCURRENCES,
  generateRecurrenceOccurrences,
} from '@/features/lectures/utils/recurrence';
import {
  useCreateSubjectMutation,
  useSubjectsQuery,
} from '@/features/subjects/hooks/useSubjects';
import { useToast } from '@/hooks/useToast';
import type { LectureWithSubject, RecurrenceFrequency } from '@/types/database';
import { DEFAULT_LECTURE_COLOR, LECTURE_COLOR_OPTIONS } from '@/utils/colors';
import { cn } from '@/utils/cn';
import {
  ARABIC_WEEKDAYS_SHORT,
  CALENDAR_WEEKDAY_ORDER,
  addDaysToDateStr,
  getDayOfWeekFromDateStr,
  getTodayDateStr,
  utcIsoToZonedParts,
} from '@/utils/dateTime';
import { DEFAULT_TIMEZONE, getTimezoneLabel } from '@/utils/timezones';

export interface LecturePrefill {
  date?: string;
  startTime?: string;
  endTime?: string;
}

interface LectureFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingLecture?: LectureWithSubject | null;
  prefill?: LecturePrefill | null;
}

const RECURRENCE_OPTIONS: { value: RecurrenceFrequency; label: string }[] = [
  { value: 'none', label: 'لا يتكرر (مرة واحدة)' },
  { value: 'daily', label: 'يومياً' },
  { value: 'weekly', label: 'أسبوعياً' },
  { value: 'biweekly', label: 'كل أسبوعين' },
  { value: 'custom_weekdays', label: 'أيام محددة من الأسبوع' },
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
  const createSubjectMutation = useCreateSubjectMutation();
  const createLectureMutation = useCreateLectureMutation();
  const updateLectureMutation = useUpdateLectureMutation();

  const [serverError, setServerError] = useState<string | null>(null);
  const [showQuickSubject, setShowQuickSubject] = useState(false);
  const [newSubjectName, setNewSubjectName] = useState('');
  const [quickSubjectError, setQuickSubjectError] = useState<string | null>(null);

  const isEditMode = Boolean(editingLecture);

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
          editingLecture.color ||
          editingLecture.subject?.color ||
          DEFAULT_LECTURE_COLOR,
        status: editingLecture.status,
        recurrenceFrequency: 'none',
        recurrenceWeekdays: [],
        recurrenceUntil: '',
        reminderUseDefaults: editingLecture.reminder_overrides
          ? editingLecture.reminder_overrides.use_defaults
          : true,
        reminderEnabled: editingLecture.reminder_overrides
          ? editingLecture.reminder_overrides.enabled
          : true,
        reminderOffsets: editingLecture.reminder_overrides?.offsets_minutes ?? [
          -60, -30, -10, 0,
        ],
      };
    }

    const baseDate = prefill?.date || getTodayDateStr(timezone);
    return {
      title: '',
      subjectId: '',
      instructor: '',
      date: baseDate,
      startTime: prefill?.startTime || '10:00',
      endTime: prefill?.endTime || '11:30',
      meetingUrl: '',
      description: '',
      color: DEFAULT_LECTURE_COLOR,
      status: 'upcoming',
      recurrenceFrequency: 'none',
      recurrenceWeekdays: [getDayOfWeekFromDateStr(baseDate)],
      recurrenceUntil: addDaysToDateStr(baseDate, 28),
      reminderUseDefaults: true,
      reminderEnabled: true,
      reminderOffsets: [-60, -30, -10, 0],
    };
  }, [editingLecture, prefill, timezone]);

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

  useEffect(() => {
    if (isOpen) {
      reset(defaultValues);
      setServerError(null);
      setShowQuickSubject(false);
      setNewSubjectName('');
      setQuickSubjectError(null);
    }
  }, [isOpen, defaultValues, reset]);

  const selectedColor = watch('color');
  const selectedFrequency = watch('recurrenceFrequency');
  const selectedWeekdays = watch('recurrenceWeekdays');
  const watchedDate = watch('date');
  const watchedStart = watch('startTime');
  const watchedEnd = watch('endTime');
  const watchedUntil = watch('recurrenceUntil');

  const previewRecurrence = useMemo(() => {
    if (isEditMode || selectedFrequency === 'none') return null;
    if (!watchedDate || !watchedStart || !watchedEnd || watchedEnd <= watchedStart) {
      return null;
    }
    if (!watchedUntil || watchedUntil < watchedDate) return null;
    if (selectedFrequency === 'custom_weekdays' && selectedWeekdays.length === 0) {
      return null;
    }

    return generateRecurrenceOccurrences({
      startDate: watchedDate,
      startTime: watchedStart,
      endTime: watchedEnd,
      timezone,
      frequency: selectedFrequency,
      weekdays: selectedWeekdays,
      until: watchedUntil,
    });
  }, [
    isEditMode,
    selectedFrequency,
    watchedDate,
    watchedStart,
    watchedEnd,
    watchedUntil,
    selectedWeekdays,
    timezone,
  ]);

  const toggleWeekday = (day: number) => {
    const exists = selectedWeekdays.includes(day);
    const next = exists
      ? selectedWeekdays.filter((d) => d !== day)
      : [...selectedWeekdays, day].sort((a, b) => a - b);
    setValue('recurrenceWeekdays', next, { shouldValidate: true });
  };

  const handleSubjectChange = (subjectId: string) => {
    setValue('subjectId', subjectId);
    const found = subjects.find((s) => s.id === subjectId);
    if (found?.color) {
      setValue('color', found.color);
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
      });
      setValue('subjectId', created.id);
      setNewSubjectName('');
      setShowQuickSubject(false);
      toast.success('تم إضافة المادة واختيارها');
    } catch (error) {
      setQuickSubjectError(
        error instanceof Error ? error.message : 'تعذّر إنشاء المادة.',
      );
    }
  };

  const onSubmit = async (values: LectureFormValues) => {
    setServerError(null);
    try {
      if (editingLecture) {
        await updateLectureMutation.mutateAsync({
          lectureId: editingLecture.id,
          values,
        });
        toast.success('تم تحديث المحاضرة بنجاح');
      } else {
        const result = await createLectureMutation.mutateAsync(values);
        if (result.count > 1) {
          toast.success(
            `تم جدولة ${result.count} محاضرة في السلسلة`,
            result.truncatedByLimit
              ? `تم تطبيق الحد الأقصى (${MAX_RECURRENCE_OCCURRENCES} محاضرة) لضمان استقرار الجدول.`
              : undefined,
          );
        } else {
          toast.success('تم إضافة المحاضرة بنجاح');
        }
      }
      onClose();
    } catch (error) {
      setServerError(
        error instanceof Error
          ? error.message
          : 'حدث خطأ أثناء حفظ المحاضرة. يرجى المحاولة مرة أخرى.',
      );
    }
  };

  const isSaving =
    isSubmitting || createLectureMutation.isPending || updateLectureMutation.isPending;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditMode ? 'تعديل المحاضرة' : 'إضافة محاضرة جديدة'}
      subtitle={`التوقيت المعتمد: ${getTimezoneLabel(timezone)}`}
      size="lg"
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        {serverError && <Alert variant="error">{serverError}</Alert>}

        {isEditMode && editingLecture?.recurrence_group_id && (
          <Alert variant="info">
            هذه المحاضرة جزء من سلسلة متكررة. تعديلها هنا سيُحدّث هذه المحاضرة فقط دون
            تعديل بقية المحاضرات في السلسلة.
          </Alert>
        )}

        {/* Title */}
        <Input
          label="عنوان المحاضرة *"
          placeholder="مثال: المحاضرة الثالثة — تصميم قواعد البيانات"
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
                className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline dark:text-secondary"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>مادة جديدة</span>
              </button>
            </div>

            <select
              id="lecture-subject"
              value={watch('subjectId')}
              onChange={(e) => handleSubjectChange(e.target.value)}
              className="h-12 w-full rounded-xl border border-primary/20 bg-surface px-3.5 text-sm text-dark transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 dark:border-dark-border dark:bg-dark-bg/70 dark:text-white dark:focus:border-secondary"
            >
              <option value="">بدون مادة محددة</option>
              {subjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.name}
                </option>
              ))}
            </select>

            {showQuickSubject && (
              <div className="mt-2 space-y-2 rounded-2xl border border-primary/15 bg-primary-50/50 p-3 dark:border-dark-border dark:bg-dark-elevated/60">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newSubjectName}
                    onChange={(e) => setNewSubjectName(e.target.value)}
                    placeholder="اكتب اسم المادة..."
                    className="h-9 flex-1 rounded-xl border border-primary/20 bg-surface px-3 text-xs text-dark focus:border-primary focus:outline-none dark:border-dark-border dark:bg-dark-bg dark:text-white"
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

        {/* Date & Times */}
        <div className="grid gap-4 sm:grid-cols-3">
          <Input
            label="التاريخ *"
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
            rows={3}
            placeholder="أضف تفاصيل المحاضرة، رقم القاعة، أو الموضوعات المطلوب تحضيرها..."
            className="w-full rounded-xl border border-primary/20 bg-surface p-3.5 text-sm text-dark placeholder:text-dark/40 transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 dark:border-dark-border dark:bg-dark-bg/70 dark:text-white dark:placeholder:text-white/35 dark:focus:border-secondary"
            {...register('description')}
          />
          {errors.description?.message && (
            <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
              {errors.description.message}
            </p>
          )}
        </div>

        {/* Color Selection & Edit Status */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <span className="block text-sm font-semibold text-dark dark:text-white/90">
              لون المحاضرة في الجدول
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
                className="h-12 w-full rounded-xl border border-primary/20 bg-surface px-3.5 text-sm text-dark focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 dark:border-dark-border dark:bg-dark-bg/70 dark:text-white"
                {...register('status')}
              >
                <option value="upcoming">قادمة</option>
                <option value="completed">مكتملة</option>
                <option value="cancelled">ملغاة</option>
              </select>
            </div>
          )}
        </div>

        {/* Recurrence Settings (Create mode) */}
        {!isEditMode && (
          <div className="space-y-4 rounded-2xl border border-primary/15 bg-background/70 p-4 dark:border-dark-border dark:bg-dark-bg/50">
            <div className="flex items-center gap-2 text-sm font-extrabold text-dark dark:text-white">
              <Repeat className="h-4 w-4 text-primary dark:text-secondary" />
              <span>إعدادات التكرار</span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="recurrence-frequency"
                  className="block text-xs font-semibold text-dark/80 dark:text-white/80"
                >
                  نمط التكرار
                </label>
                <select
                  id="recurrence-frequency"
                  className="h-11 w-full rounded-xl border border-primary/20 bg-surface px-3 text-sm text-dark focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 dark:border-dark-border dark:bg-dark-surface dark:text-white"
                  {...register('recurrenceFrequency')}
                >
                  {RECURRENCE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {selectedFrequency !== 'none' && (
                <Input
                  label="ينتهي التكرار في *"
                  type="date"
                  dir="ltr"
                  min={watchedDate}
                  error={errors.recurrenceUntil?.message}
                  {...register('recurrenceUntil')}
                />
              )}
            </div>

            {selectedFrequency === 'custom_weekdays' && (
              <div className="space-y-2">
                <span className="block text-xs font-semibold text-dark/80 dark:text-white/80">
                  اختر أيام التكرار *
                </span>
                <div className="flex flex-wrap gap-2">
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
                            : 'border-primary/20 bg-surface text-dark/75 hover:border-primary/40 dark:border-dark-border dark:bg-dark-surface dark:text-white/75',
                        )}
                      >
                        {ARABIC_WEEKDAYS_SHORT[dayIndex]}
                      </button>
                    );
                  })}
                </div>
                {errors.recurrenceWeekdays?.message && (
                  <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                    {errors.recurrenceWeekdays.message}
                  </p>
                )}
              </div>
            )}

            {previewRecurrence && (
              <p className="rounded-xl bg-primary-50/80 px-3 py-2 text-xs font-semibold text-primary dark:bg-primary/20 dark:text-secondary">
                سيتم إنشاء <strong>{previewRecurrence.occurrences.length}</strong> محاضرة في
                جدولك
                {previewRecurrence.truncatedByLimit
                  ? ` (تم الاكتفاء بالحد الأقصى الآمن ${MAX_RECURRENCE_OCCURRENCES} محاضرة).`
                  : '.'}
              </p>
            )}
          </div>
        )}

        {/* Per-Lecture Smart Reminder Overrides */}
        <div className="space-y-3 rounded-2xl border border-primary/15 bg-background/70 p-4 dark:border-dark-border dark:bg-dark-bg/50">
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

          {!watch('reminderUseDefaults') && (
            <div className="space-y-3 border-t border-primary/10 pt-3 dark:border-dark-border">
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
                            : 'border-primary/20 bg-surface text-dark/75 hover:border-primary/40 dark:border-dark-border dark:bg-dark-surface dark:text-white/75',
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
        <div className="flex flex-col-reverse gap-2.5 border-t border-primary/10 pt-4 sm:flex-row sm:justify-end dark:border-dark-border">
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
