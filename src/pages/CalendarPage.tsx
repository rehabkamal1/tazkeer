import { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Filter,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { AgendaView } from '@/features/calendar/components/AgendaView';
import { CalendarSideRail } from '@/features/calendar/components/CalendarSideRail';
import { MonthView } from '@/features/calendar/components/MonthView';
import { TimeGridView } from '@/features/calendar/components/TimeGridView';
import {
  AGENDA_WINDOW_DAYS,
  filterCalendarLectures,
  getCalendarRangeUtc,
  groupLecturesByDate,
  type CalendarStatusFilter,
  type CalendarViewMode,
} from '@/features/calendar/utils/calendarLayout';
import { computeDashboardStatistics } from '@/features/dashboard/utils/dashboardStats';
import { DeleteLectureDialog } from '@/features/lectures/components/DeleteLectureDialog';
import { LectureDetailsModal } from '@/features/lectures/components/LectureDetailsModal';
import {
  LectureFormModal,
  type LecturePrefill,
} from '@/features/lectures/components/LectureFormModal';
import {
  useCalendarLecturesQuery,
  useDashboardLecturesQuery,
} from '@/features/lectures/hooks/useLectures';
import { useSnoozeReminderMutation } from '@/features/notifications/hooks/useNotifications';
import { useSubjectsQuery } from '@/features/subjects/hooks/useSubjects';
import { useToast } from '@/hooks/useToast';
import type { LectureWithSubject } from '@/types/database';
import { cn } from '@/utils/cn';
import {
  addDaysToDateStr,
  addMonthsToDateStr,
  formatArabicDateFromDateStr,
  formatArabicMonthYear,
  getTodayDateStr,
} from '@/utils/dateTime';
import { DEFAULT_TIMEZONE } from '@/utils/timezones';

const VIEW_TABS: { id: CalendarViewMode; label: string }[] = [
  { id: 'week', label: 'أسبوعي' },
  { id: 'day', label: 'يومي' },
  { id: 'month', label: 'شهري' },
  { id: 'agenda', label: 'أجندة' },
];

const STATUS_OPTIONS: { id: CalendarStatusFilter; label: string }[] = [
  { id: 'all', label: 'كل الحالات' },
  { id: 'upcoming', label: 'القادمة' },
  { id: 'completed', label: 'المكتملة' },
  { id: 'cancelled', label: 'الملغاة' },
];

function getInitialCalendarView(): CalendarViewMode {
  if (typeof window !== 'undefined' && window.innerWidth < 768) {
    return 'agenda';
  }
  return 'week';
}

export function CalendarPage() {
  const { profile } = useAuth();
  const toast = useToast();
  const timezone = profile?.timezone || DEFAULT_TIMEZONE;
  const todayDateStr = getTodayDateStr(timezone);

  const [view, setView] = useState<CalendarViewMode>(getInitialCalendarView);
  const [anchorDateStr, setAnchorDateStr] = useState<string>(todayDateStr);

  // Timetable filters
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<CalendarStatusFilter>('all');
  const [instructorFilter, setInstructorFilter] = useState<string>('all');

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [prefill, setPrefill] = useState<LecturePrefill | null>(null);
  const [editingLecture, setEditingLecture] = useState<LectureWithSubject | null>(null);
  const [selectedLecture, setSelectedLecture] = useState<LectureWithSubject | null>(null);
  const [deletingLecture, setDeletingLecture] = useState<LectureWithSubject | null>(null);

  const { startIso, endIso, dates } = useMemo(
    () => getCalendarRangeUtc(view, anchorDateStr, timezone),
    [view, anchorDateStr, timezone],
  );

  const { data: lectures = [], isLoading, isError, refetch } = useCalendarLecturesQuery(
    startIso,
    endIso,
  );
  const { data: allLectures = [] } = useDashboardLecturesQuery();
  const { data: subjects = [] } = useSubjectsQuery();
  const snoozeMutation = useSnoozeReminderMutation();

  const instructors = useMemo(() => {
    const set = new Set<string>();
    for (const lec of allLectures) {
      if (lec.instructor?.trim()) set.add(lec.instructor.trim());
    }
    for (const sub of subjects) {
      if (sub.instructor?.trim()) set.add(sub.instructor.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'ar'));
  }, [allLectures, subjects]);

  const hasActiveFilters =
    subjectFilter !== 'all' || statusFilter !== 'all' || instructorFilter !== 'all';

  const filteredLectures = useMemo(
    () =>
      filterCalendarLectures(lectures, {
        subjectId: subjectFilter,
        status: statusFilter,
        instructor: instructorFilter,
      }),
    [lectures, subjectFilter, statusFilter, instructorFilter],
  );

  const lecturesByDate = useMemo(
    () => groupLecturesByDate(filteredLectures, timezone),
    [filteredLectures, timezone],
  );
  const allLecturesByDate = useMemo(
    () => groupLecturesByDate(allLectures, timezone),
    [allLectures, timezone],
  );
  const { nextLecture } = useMemo(
    () => computeDashboardStatistics(allLectures, timezone),
    [allLectures, timezone],
  );

  const activeSubjects = useMemo(
    () => subjects.filter((s) => s.is_active !== false),
    [subjects],
  );

  const periodHeading = useMemo(() => {
    if (view === 'month') {
      return formatArabicMonthYear(anchorDateStr);
    }
    if (view === 'day') {
      return formatArabicDateFromDateStr(anchorDateStr);
    }
    const first = dates[0];
    const last = dates[dates.length - 1];
    if (view === 'agenda') {
      return `أجندة ${Number(first.split('-')[2])} – ${Number(
        last.split('-')[2],
      )} ${formatArabicMonthYear(last)}`;
    }
    return `${formatArabicMonthYear(first)} (${Number(first.split('-')[2])} – ${Number(
      last.split('-')[2],
    )})`;
  }, [view, anchorDateStr, dates]);

  const navigatePeriod = (direction: -1 | 1) => {
    if (view === 'month') {
      setAnchorDateStr((prev) => addMonthsToDateStr(prev, direction));
    } else if (view === 'week') {
      setAnchorDateStr((prev) => addDaysToDateStr(prev, direction * 7));
    } else if (view === 'agenda') {
      setAnchorDateStr((prev) => addDaysToDateStr(prev, direction * AGENDA_WINDOW_DAYS));
    } else {
      setAnchorDateStr((prev) => addDaysToDateStr(prev, direction));
    }
  };

  const resetFilters = () => {
    setSubjectFilter('all');
    setStatusFilter('all');
    setInstructorFilter('all');
  };

  const handleOpenCreate = (nextPrefill?: LecturePrefill) => {
    setEditingLecture(null);
    setPrefill(nextPrefill ?? { date: anchorDateStr });
    setIsFormOpen(true);
  };

  const handleEditLecture = (lecture: LectureWithSubject) => {
    setPrefill(null);
    setEditingLecture(lecture);
    setIsFormOpen(true);
  };

  const handleSnoozeNext = async (lecture: LectureWithSubject) => {
    try {
      await snoozeMutation.mutateAsync({ lectureId: lecture.id, minutes: 10 });
      toast.success('تم تأجيل التذكير 10 دقائق', `سنذكّرك بمحاضرة «${lecture.title}» مجدداً.`);
    } catch {
      toast.error('تعذّر تأجيل التذكير حالياً');
    }
  };

  return (
    <div className="grid min-w-0 gap-5 xl:grid-cols-12">
      {/* Side Rail (Mini Calendar, Interactive Subject Color Legend, Up Next Card) */}
      <div className="order-2 min-w-0 xl:order-1 xl:col-span-3">
        <CalendarSideRail
          anchorDateStr={anchorDateStr}
          todayDateStr={todayDateStr}
          lecturesByDate={allLecturesByDate}
          allLectures={allLectures}
          nextLecture={nextLecture}
          timezone={timezone}
          selectedSubjectId={subjectFilter}
          onSelectSubject={setSubjectFilter}
          onSelectDate={(dateStr) => {
            setAnchorDateStr(dateStr);
          }}
          onSelectLecture={setSelectedLecture}
          onSnoozeLecture={(lec) => void handleSnoozeNext(lec)}
          isSnoozing={snoozeMutation.isPending}
        />
      </div>

      {/* Main Academic Timetable Workspace */}
      <div className="order-1 min-w-0 space-y-4 xl:order-2 xl:col-span-9">
        {isError && (
          <Alert variant="error" title="تعذّر تحميل بيانات الجدول الزمني">
            <div className="mt-2 flex items-center gap-3">
              <span>حدث خطأ أثناء جلب المحاضرات لهذه الفترة.</span>
              <Button type="button" size="sm" variant="outline" onClick={() => void refetch()}>
                إعادة المحاولة
              </Button>
            </div>
          </Alert>
        )}

        {/* Timetable Filter Bar & Subject Legend */}
        <Card padding="sm" className="space-y-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-dark/70 dark:text-white/75">
              <Filter className="h-3.5 w-3.5 text-primary dark:text-lavender" />
              <span>تصفية الجدول:</span>
            </span>

            <select
              aria-label="تصفية حسب المادة"
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="rounded-xl border border-primary/15 bg-background/80 px-3 py-1.5 text-xs font-bold text-dark focus:border-primary focus:outline-none dark:border-white/10 dark:bg-dark-elevated dark:text-white"
            >
              <option value="all">كل المواد</option>
              <option value="unassigned">بدون مادة</option>
              {subjects.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.name}
                  {sub.is_active === false ? ' (مؤرشفة)' : ''}
                </option>
              ))}
            </select>

            <select
              aria-label="تصفية حسب الحالة"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as CalendarStatusFilter)}
              className="rounded-xl border border-primary/15 bg-background/80 px-3 py-1.5 text-xs font-bold text-dark focus:border-primary focus:outline-none dark:border-white/10 dark:bg-dark-elevated dark:text-white"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>

            {instructors.length > 0 && (
              <select
                aria-label="تصفية حسب المحاضر"
                value={instructorFilter}
                onChange={(e) => setInstructorFilter(e.target.value)}
                className="rounded-xl border border-primary/15 bg-background/80 px-3 py-1.5 text-xs font-bold text-dark focus:border-primary focus:outline-none dark:border-white/10 dark:bg-dark-elevated dark:text-white"
              >
                <option value="all">كل المحاضرين</option>
                {instructors.map((inst) => (
                  <option key={inst} value={inst}>
                    {inst}
                  </option>
                ))}
              </select>
            )}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 rounded-xl border border-primary/20 bg-primary-50 px-2.5 py-1.5 text-xs font-bold text-primary transition-colors hover:bg-primary-100 dark:border-lavender/20 dark:bg-primary/20 dark:text-lavender"
              >
                <RotateCcw className="h-3 w-3" />
                <span>إعادة التعيين</span>
              </button>
            )}

            <span className="mr-auto text-[11px] font-bold text-dark/50 dark:text-white/50">
              {filteredLectures.length} من {lectures.length} محاضرة
            </span>
          </div>

          {/* Inline Subject Color Legend Pills */}
          {activeSubjects.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 border-t border-primary/10 pt-2.5 dark:border-white/[0.06]">
              <button
                type="button"
                onClick={() => setSubjectFilter('all')}
                className={cn(
                  'rounded-full px-2.5 py-1 text-[11px] font-bold transition-colors',
                  subjectFilter === 'all'
                    ? 'bg-primary text-white shadow-sm'
                    : 'bg-background text-dark/70 hover:bg-primary-50 dark:bg-dark-elevated dark:text-white/75',
                )}
              >
                الكل
              </button>
              {activeSubjects.map((sub) => {
                const isSelected = subjectFilter === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setSubjectFilter(isSelected ? 'all' : sub.id)}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold transition-all',
                      isSelected
                        ? 'border-transparent text-white shadow-sm'
                        : 'border-primary/10 bg-background/80 text-dark/80 hover:border-primary/30 dark:border-white/10 dark:bg-dark-elevated dark:text-white/80',
                    )}
                    style={isSelected ? { backgroundColor: sub.color } : undefined}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: isSelected ? '#FFFFFF' : sub.color }}
                    />
                    <span className="max-w-[140px] truncate">{sub.name}</span>
                  </button>
                );
              })}
            </div>
          )}
        </Card>

        <div className="calendar-shell-gradient rounded-[30px] p-4 shadow-card sm:p-5">
          {/* Header Row */}
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-lg font-extrabold text-white sm:text-2xl">
                {periodHeading}
              </h2>

              <button
                type="button"
                onClick={() => setAnchorDateStr(todayDateStr)}
                className="rounded-full bg-dark px-3.5 py-1 text-xs font-extrabold text-white shadow-soft transition-transform hover:scale-[1.02]"
              >
                اليوم
              </button>

              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  aria-label="الفترة السابقة"
                  onClick={() => navigatePeriod(-1)}
                  className="glass-pill flex h-8 w-8 items-center justify-center rounded-full text-white transition-colors hover:bg-white/25"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="الفترة التالية"
                  onClick={() => navigatePeriod(1)}
                  className="glass-pill flex h-8 w-8 items-center justify-center rounded-full text-white transition-colors hover:bg-white/25"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
              {/* View Switcher (Week / Day / Month / Agenda) */}
              <div
                role="tablist"
                aria-label="طريقة عرض التقويم"
                className="glass-pill inline-flex flex-wrap rounded-full p-1"
              >
                {VIEW_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={view === tab.id}
                    onClick={() => setView(tab.id)}
                    className={cn(
                      'rounded-full px-3 py-1 text-xs font-extrabold transition-all',
                      view === tab.id
                        ? 'bg-white text-dark shadow-soft'
                        : 'text-white/90 hover:text-white',
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {nextLecture?.meeting_url && (
                <a
                  href={nextLecture.meeting_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-dark px-3.5 py-2 text-xs font-extrabold text-white shadow-soft transition-opacity hover:opacity-90"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>انضم</span>
                </a>
              )}

              <button
                type="button"
                onClick={() => handleOpenCreate({ date: anchorDateStr })}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-xs font-extrabold text-primary shadow-soft transition-transform hover:scale-[1.02]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>محاضرة جديدة</span>
              </button>
            </div>
          </div>

          {/* Calendar Body */}
          {isLoading ? (
            <Card padding="lg" className="space-y-4">
              <div className="grid grid-cols-7 gap-2">
                {Array.from({ length: 7 }).map((_, idx) => (
                  <Skeleton key={idx} className="h-8" />
                ))}
              </div>
              <Skeleton className="h-[420px] w-full rounded-2xl" />
            </Card>
          ) : view === 'month' ? (
            <MonthView
              dates={dates}
              anchorDateStr={anchorDateStr}
              todayDateStr={todayDateStr}
              lecturesByDate={lecturesByDate}
              timezone={timezone}
              onSelectLecture={setSelectedLecture}
              onCreateAtDate={(dateStr) => handleOpenCreate({ date: dateStr })}
              onFocusDay={(dateStr) => {
                setAnchorDateStr(dateStr);
                setView('day');
              }}
            />
          ) : view === 'agenda' ? (
            <AgendaView
              dates={dates}
              todayDateStr={todayDateStr}
              lecturesByDate={lecturesByDate}
              timezone={timezone}
              onSelectLecture={setSelectedLecture}
              onEditLecture={handleEditLecture}
              onCreateAtDate={(dateStr) => handleOpenCreate({ date: dateStr })}
            />
          ) : (
            <TimeGridView
              dates={dates}
              todayDateStr={todayDateStr}
              lecturesByDate={lecturesByDate}
              timezone={timezone}
              onSelectLecture={setSelectedLecture}
              onEditLecture={handleEditLecture}
              onCreateAtSlot={(dateStr, startTime, endTime) =>
                handleOpenCreate({ date: dateStr, startTime, endTime })
              }
            />
          )}
        </div>
      </div>

      {/* Modals */}
      <LectureFormModal
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setEditingLecture(null);
          setPrefill(null);
        }}
        editingLecture={editingLecture}
        prefill={prefill}
      />

      <LectureDetailsModal
        lecture={selectedLecture}
        onClose={() => setSelectedLecture(null)}
        onEdit={handleEditLecture}
        onDelete={setDeletingLecture}
      />

      <DeleteLectureDialog
        lecture={deletingLecture}
        onClose={() => setDeletingLecture(null)}
      />
    </div>
  );
}
