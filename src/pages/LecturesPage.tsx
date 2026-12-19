import { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ArrowDownUp,
  BookMarked,
  BookOpen,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  FolderKanban,
  List,
  Plus,
  Search,
  User,
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { DeleteLectureDialog } from '@/features/lectures/components/DeleteLectureDialog';
import { LectureCard } from '@/features/lectures/components/LectureCard';
import { LectureDetailsModal } from '@/features/lectures/components/LectureDetailsModal';
import {
  LectureFormModal,
  type LecturePrefill,
} from '@/features/lectures/components/LectureFormModal';
import {
  useDashboardLecturesQuery,
  useLecturesListQuery,
} from '@/features/lectures/hooks/useLectures';
import { SubjectsManagerModal } from '@/features/subjects/components/SubjectsManagerModal';
import { useSubjectsQuery } from '@/features/subjects/hooks/useSubjects';
import type { LectureStatus, LectureWithSubject } from '@/types/database';
import { cn } from '@/utils/cn';
import {
  formatArabicShortDate,
  formatArabicTime,
  isLectureEffectivelyUpcoming,
} from '@/utils/dateTime';
import { DEFAULT_TIMEZONE } from '@/utils/timezones';

const PAGE_SIZE = 12;

export function LecturesPage() {
  const { profile } = useAuth();
  const timezone = profile?.timezone || DEFAULT_TIMEZONE;

  const [searchParams] = useSearchParams();
  const [viewMode, setViewMode] = useState<'by_subject' | 'list'>('by_subject');
  const [showArchivedSubjects, setShowArchivedSubjects] = useState(false);

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState(() => searchParams.get('q') ?? '');
  const [subjectId, setSubjectId] = useState('all');
  const [instructorFilter, setInstructorFilter] = useState('all');
  const [status, setStatus] = useState<'all' | LectureStatus>('all');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  useEffect(() => {
    const q = searchParams.get('q');
    if (q !== null) {
      setSearch(q);
      setPage(1);
    }
  }, [searchParams]);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [formPrefill, setFormPrefill] = useState<LecturePrefill | null>(null);
  const [isSubjectsOpen, setIsSubjectsOpen] = useState(false);
  const [editingLecture, setEditingLecture] = useState<LectureWithSubject | null>(null);
  const [selectedLecture, setSelectedLecture] = useState<LectureWithSubject | null>(null);
  const [deletingLecture, setDeletingLecture] = useState<LectureWithSubject | null>(null);

  const { data: subjects = [] } = useSubjectsQuery();
  const { data: allLectures = [] } = useDashboardLecturesQuery();
  const { data, isLoading, isError, refetch } = useLecturesListQuery({
    page,
    pageSize: PAGE_SIZE,
    search,
    subjectId,
    instructor: instructorFilter === 'all' ? '' : instructorFilter,
    status,
    sortOrder,
  });

  const lectures = useMemo(() => data?.items ?? [], [data?.items]);
  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 1;

  // Unique instructors list for clean filtering
  const instructors = useMemo(() => {
    const set = new Set<string>();
    for (const l of allLectures) {
      if (l.instructor?.trim()) set.add(l.instructor.trim());
    }
    return Array.from(set).sort();
  }, [allLectures]);

  // Subject cards enriched with upcoming count & next lecture date from real Supabase records
  const subjectSummaries = useMemo(() => {
    const nowMs = Date.now();
    return subjects
      .filter((s) => (showArchivedSubjects ? s.is_active === false : s.is_active !== false))
      .map((subject) => {
        const linked = allLectures.filter((l) => l.subject_id === subject.id);
        const upcoming = linked
          .filter((l) => isLectureEffectivelyUpcoming(l, nowMs))
          .sort((a, b) => new Date(a.start_at).getTime() - new Date(b.start_at).getTime());
        return {
          subject,
          totalCount: linked.length,
          upcomingCount: upcoming.length,
          nextLecture: upcoming[0] ?? null,
        };
      });
  }, [subjects, allLectures, showArchivedSubjects]);

  const archivedCount = useMemo(
    () => subjects.filter((s) => s.is_active === false).length,
    [subjects],
  );

  // Grouped lectures by subject for the organized academic view
  const groupedLectures = useMemo(() => {
    const groups = new Map<
      string,
      { id: string; name: string; color: string; instructor?: string | null; items: LectureWithSubject[] }
    >();

    for (const lec of lectures) {
      const key = lec.subject?.id ?? 'unassigned';
      const existing = groups.get(key);
      if (existing) {
        existing.items.push(lec);
      } else {
        groups.set(key, {
          id: key,
          name: lec.subject?.name ?? 'محاضرات عامة (بدون مادة)',
          color: lec.subject?.color ?? '#7251E8',
          instructor: lec.subject?.instructor,
          items: [lec],
        });
      }
    }

    return Array.from(groups.values());
  }, [lectures]);

  const openCreateModal = (prefill?: LecturePrefill) => {
    setEditingLecture(null);
    setFormPrefill(prefill ?? null);
    setIsFormOpen(true);
  };

  const openEditModal = (lecture: LectureWithSubject) => {
    setFormPrefill(null);
    setEditingLecture(lecture);
    setIsFormOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-extrabold text-dark dark:text-white">
            المواد والمحاضرات
          </h2>
          <p className="text-sm text-dark/60 dark:text-white/60">
            تنظيم ذكي لمحاضراتك حسب المواد الدراسية مع جدول متكرر مرن وكشف تلقائي للتعارضات.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="outline"
            onClick={() => setIsSubjectsOpen(true)}
            leftIcon={<BookMarked className="h-4 w-4" />}
          >
            إدارة المواد ({subjects.length})
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={() => openCreateModal()}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            إضافة محاضرة
          </Button>
        </div>
      </div>

      {/* Smart Subject Organization Cards */}
      <section aria-label="المواد الدراسية" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-extrabold text-dark dark:text-white">
              {showArchivedSubjects ? 'المواد المؤرشفة' : 'موادك الدراسية النشطة'}
            </h3>
            {subjectId !== 'all' && (
              <button
                type="button"
                onClick={() => {
                  setSubjectId('all');
                  setPage(1);
                }}
                className="text-xs font-bold text-primary hover:underline dark:text-lavender"
              >
                (عرض جميع المواد)
              </button>
            )}
          </div>

          {archivedCount > 0 && (
            <button
              type="button"
              onClick={() => setShowArchivedSubjects((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-primary/15 bg-surface px-3 py-1.5 text-xs font-bold text-dark/70 transition-colors hover:border-primary/35 hover:text-primary dark:border-white/10 dark:bg-dark-surface dark:text-white/75"
            >
              <Archive className="h-3.5 w-3.5" />
              <span>
                {showArchivedSubjects
                  ? 'العودة للمواد النشطة'
                  : `المؤرشفة (${archivedCount})`}
              </span>
            </button>
          )}
        </div>

        {subjectSummaries.length === 0 ? (
          <Card padding="md" className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-extrabold text-dark dark:text-white">
                {showArchivedSubjects
                  ? 'لا توجد مواد مؤرشفة'
                  : 'ابدأ بإضافة موادك الدراسية لتنظيم جدولك'}
              </p>
              <p className="text-xs text-dark/60 dark:text-white/60">
                كل مادة تحصل على لون موحّد في التقويم ولوحة التحكم وإحصائية مستقلة لمحاضراتها القادمة.
              </p>
            </div>
            {!showArchivedSubjects && (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => setIsSubjectsOpen(true)}
                leftIcon={<Plus className="h-4 w-4" />}
              >
                إضافة مادة جديدة
              </Button>
            )}
          </Card>
        ) : (
          <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
            {subjectSummaries.map(({ subject, upcomingCount, nextLecture }) => {
              const selected = subjectId === subject.id;
              return (
                <div
                  key={subject.id}
                  onClick={() => {
                    setSubjectId(selected ? 'all' : subject.id);
                    setPage(1);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSubjectId(selected ? 'all' : subject.id);
                      setPage(1);
                    }
                  }}
                  className={cn(
                    'group relative flex cursor-pointer flex-col justify-between gap-3 overflow-hidden rounded-3xl border bg-surface p-4 pr-5 shadow-soft transition-all hover:-translate-y-0.5 hover:shadow-card dark:bg-dark-surface',
                    selected
                      ? 'border-primary ring-2 ring-primary/20 dark:border-lavender'
                      : 'border-primary/[0.09] dark:border-white/[0.07]',
                  )}
                >
                  <div
                    aria-hidden="true"
                    className="absolute inset-y-0 right-0 w-1.5"
                    style={{ backgroundColor: subject.color }}
                  />

                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h4 className="truncate text-base font-extrabold text-dark dark:text-white">
                          {subject.name}
                        </h4>
                        {subject.instructor && (
                          <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-dark/60 dark:text-white/60">
                            <User className="h-3.5 w-3.5 shrink-0" />
                            <span>{subject.instructor}</span>
                          </p>
                        )}
                      </div>

                      <Badge variant={subject.is_active === false ? 'neutral' : 'primary'}>
                        {upcomingCount} قادمة
                      </Badge>
                    </div>

                    {subject.description && (
                      <p className="line-clamp-1 text-xs text-dark/55 dark:text-white/55">
                        {subject.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-primary/[0.08] pt-2.5 text-[11px] dark:border-white/[0.06]">
                    <span className="inline-flex min-w-0 items-center gap-1.5 truncate text-dark/65 dark:text-white/65">
                      <CalendarClock
                        className="h-3.5 w-3.5 shrink-0"
                        style={{ color: subject.color }}
                      />
                      <span className="truncate">
                        {nextLecture
                          ? `القادمة: ${formatArabicShortDate(nextLecture.start_at, timezone)} • ${formatArabicTime(nextLecture.start_at, timezone)}`
                          : 'لا توجد محاضرات قادمة'}
                      </span>
                    </span>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openCreateModal({ subjectId: subject.id });
                      }}
                      className="shrink-0 rounded-lg bg-primary-50 px-2 py-1 text-[11px] font-extrabold text-primary hover:bg-primary hover:text-white dark:bg-primary/20 dark:text-lavender"
                    >
                      + محاضرة
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Filters & View Switcher Card */}
      <Card padding="md" className="space-y-3">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-4">
            <Search
              className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-dark/45 dark:text-white/45"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="ابحث بالعنوان، المحاضر، أو الوصف..."
              aria-label="بحث في المحاضرات"
              className="h-10 w-full rounded-xl border border-primary/20 bg-background/60 pr-10 pl-3 text-xs text-dark placeholder:text-dark/45 focus:border-primary focus:outline-none dark:border-white/10 dark:bg-dark-bg/70 dark:text-white"
            />
          </div>

          <select
            aria-label="تصفية حسب المادة"
            value={subjectId}
            onChange={(e) => {
              setSubjectId(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-primary/20 bg-background/60 px-3 text-xs text-dark md:col-span-2 dark:border-white/10 dark:bg-dark-bg/70 dark:text-white"
          >
            <option value="all">جميع المواد</option>
            <option value="unassigned">بدون مادة</option>
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
                {subject.is_active === false ? ' (مؤرشفة)' : ''}
              </option>
            ))}
          </select>

          <select
            aria-label="تصفية حسب المحاضر"
            value={instructorFilter}
            onChange={(e) => {
              setInstructorFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-primary/20 bg-background/60 px-3 text-xs text-dark md:col-span-2 dark:border-white/10 dark:bg-dark-bg/70 dark:text-white"
          >
            <option value="all">كل المحاضرين</option>
            {instructors.map((inst) => (
              <option key={inst} value={inst}>
                {inst}
              </option>
            ))}
          </select>

          <select
            aria-label="تصفية حسب الحالة"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as 'all' | LectureStatus);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-primary/20 bg-background/60 px-3 text-xs text-dark md:col-span-2 dark:border-white/10 dark:bg-dark-bg/70 dark:text-white"
          >
            <option value="all">كل الحالات</option>
            <option value="upcoming">قادمة</option>
            <option value="completed">مكتملة</option>
            <option value="cancelled">ملغاة</option>
          </select>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
            leftIcon={<ArrowDownUp className="h-3.5 w-3.5" />}
            className="h-10 md:col-span-2"
          >
            {sortOrder === 'asc' ? 'الأقرب أولاً' : 'الأحدث أولاً'}
          </Button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-primary/[0.08] pt-3 dark:border-white/[0.06]">
          <span className="text-xs font-semibold text-dark/60 dark:text-white/60">
            إجمالي المحاضرات: {total}
          </span>

          <div className="inline-flex rounded-xl border border-primary/15 bg-background p-1 dark:border-white/10 dark:bg-dark-bg">
            <button
              type="button"
              onClick={() => setViewMode('by_subject')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-bold transition-colors',
                viewMode === 'by_subject'
                  ? 'bg-primary text-white'
                  : 'text-dark/65 dark:text-white/65',
              )}
            >
              <FolderKanban className="h-3.5 w-3.5" />
              <span>حسب المادة</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-bold transition-colors',
                viewMode === 'list'
                  ? 'bg-primary text-white'
                  : 'text-dark/65 dark:text-white/65',
              )}
            >
              <List className="h-3.5 w-3.5" />
              <span>قائمة زمنية</span>
            </button>
          </div>
        </div>
      </Card>

      {isError && (
        <Alert variant="error" title="تعذّر تحميل المحاضرات">
          <div className="mt-2 flex items-center gap-3">
            <span>تحقّق من اتصالك بالإنترنت ثم أعد المحاولة.</span>
            <Button type="button" size="sm" variant="outline" onClick={() => void refetch()}>
              إعادة المحاولة
            </Button>
          </div>
        </Alert>
      )}

      {/* Lectures List or Grouped-by-Subject View */}
      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} padding="md" className="space-y-3">
              <Skeleton className="h-5 w-28 rounded-full" />
              <Skeleton className="h-6 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </Card>
          ))}
        </div>
      ) : lectures.length === 0 ? (
        <Card padding="lg" className="text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-primary-50 text-primary dark:bg-dark-elevated dark:text-lavender">
            <BookOpen className="h-8 w-8" />
          </div>
          <h3 className="text-lg font-extrabold text-dark dark:text-white">
            {search || subjectId !== 'all' || status !== 'all' || instructorFilter !== 'all'
              ? 'لا توجد محاضرات مطابقة لخيارات التصفية'
              : 'لم تُضف أي محاضرات بعد'}
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-dark/60 dark:text-white/60">
            ابدأ بإنشاء محاضرة فردية أو جدول أسبوعي متكرر وستنظمها المنصة تلقائياً حسب موادك.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {(search || subjectId !== 'all' || status !== 'all' || instructorFilter !== 'all') && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setSearch('');
                  setSubjectId('all');
                  setInstructorFilter('all');
                  setStatus('all');
                  setPage(1);
                }}
              >
                إعادة ضبط الفلاتر
              </Button>
            )}
            <Button
              type="button"
              variant="primary"
              onClick={() => openCreateModal()}
              leftIcon={<Plus className="h-4 w-4" />}
            >
              إضافة محاضرة الآن
            </Button>
          </div>
        </Card>
      ) : viewMode === 'by_subject' ? (
        <div className="space-y-6">
          {groupedLectures.map((group) => (
            <section key={group.id} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-3.5 w-3.5 rounded-full"
                    style={{ backgroundColor: group.color }}
                  />
                  <h3 className="text-base font-extrabold text-dark dark:text-white">
                    {group.name}
                  </h3>
                  <Badge variant="neutral">{group.items.length}</Badge>
                </div>
                {group.id !== 'unassigned' && (
                  <button
                    type="button"
                    onClick={() => openCreateModal({ subjectId: group.id })}
                    className="text-xs font-bold text-primary hover:underline dark:text-lavender"
                  >
                    + إضافة محاضرة لهذه المادة
                  </button>
                )}
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {group.items.map((lecture) => (
                  <LectureCard
                    key={lecture.id}
                    lecture={lecture}
                    timezone={timezone}
                    onSelect={setSelectedLecture}
                    onEdit={openEditModal}
                    onDelete={setDeletingLecture}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {lectures.map((lecture) => (
            <LectureCard
              key={lecture.id}
              lecture={lecture}
              timezone={timezone}
              onSelect={setSelectedLecture}
              onEdit={openEditModal}
              onDelete={setDeletingLecture}
            />
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            leftIcon={<ChevronRight className="h-4 w-4" />}
          >
            السابق
          </Button>
          <span className="text-xs font-bold text-dark/75 dark:text-white/75">
            {page} / {totalPages}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            rightIcon={<ChevronLeft className="h-4 w-4" />}
          >
            التالي
          </Button>
        </div>
      )}

      {/* Modals */}
      <LectureFormModal
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setEditingLecture(null);
          setFormPrefill(null);
        }}
        editingLecture={editingLecture}
        prefill={formPrefill}
      />

      <LectureDetailsModal
        lecture={selectedLecture}
        onClose={() => setSelectedLecture(null)}
        onEdit={openEditModal}
        onDelete={setDeletingLecture}
      />

      <DeleteLectureDialog
        lecture={deletingLecture}
        onClose={() => setDeletingLecture(null)}
      />

      <SubjectsManagerModal
        isOpen={isSubjectsOpen}
        onClose={() => setIsSubjectsOpen(false)}
      />
    </div>
  );
}
