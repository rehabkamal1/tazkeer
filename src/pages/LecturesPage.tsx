import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowDownUp,
  BookMarked,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
} from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { DeleteLectureDialog } from '@/features/lectures/components/DeleteLectureDialog';
import { LectureCard } from '@/features/lectures/components/LectureCard';
import { LectureDetailsModal } from '@/features/lectures/components/LectureDetailsModal';
import { LectureFormModal } from '@/features/lectures/components/LectureFormModal';
import { useLecturesListQuery } from '@/features/lectures/hooks/useLectures';
import { SubjectsManagerModal } from '@/features/subjects/components/SubjectsManagerModal';
import { useSubjectsQuery } from '@/features/subjects/hooks/useSubjects';
import type { LectureStatus, LectureWithSubject } from '@/types/database';
import { DEFAULT_TIMEZONE } from '@/utils/timezones';

const PAGE_SIZE = 12;

export function LecturesPage() {
  const { profile } = useAuth();
  const timezone = profile?.timezone || DEFAULT_TIMEZONE;

  const [searchParams] = useSearchParams();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState(() => searchParams.get('q') ?? '');

  useEffect(() => {
    const q = searchParams.get('q');
    if (q !== null) {
      setSearch(q);
      setPage(1);
    }
  }, [searchParams]);
  const [subjectId, setSubjectId] = useState('all');
  const [status, setStatus] = useState<'all' | LectureStatus>('all');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isSubjectsOpen, setIsSubjectsOpen] = useState(false);
  const [editingLecture, setEditingLecture] = useState<LectureWithSubject | null>(null);
  const [selectedLecture, setSelectedLecture] = useState<LectureWithSubject | null>(null);
  const [deletingLecture, setDeletingLecture] = useState<LectureWithSubject | null>(null);

  const { data: subjects = [] } = useSubjectsQuery();
  const { data, isLoading, isError, refetch } = useLecturesListQuery({
    page,
    pageSize: PAGE_SIZE,
    search,
    subjectId,
    status,
    sortOrder,
  });

  const lectures = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 1;

  const openCreateModal = () => {
    setEditingLecture(null);
    setIsFormOpen(true);
  };

  const openEditModal = (lecture: LectureWithSubject) => {
    setEditingLecture(lecture);
    setIsFormOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-extrabold text-dark dark:text-white">
            إدارة المحاضرات
          </h2>
          <p className="text-sm text-dark/60 dark:text-white/60">
            أضف محاضراتك، عدّل مواعيدها، ونظّمها حسب المادة والتكرار.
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
            onClick={openCreateModal}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            إضافة محاضرة
          </Button>
        </div>
      </div>

      {/* Filters Card */}
      <Card padding="md">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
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
              className="h-11 w-full rounded-xl border border-primary/20 bg-background/60 pr-10 pl-3 text-sm text-dark placeholder:text-dark/45 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 dark:border-dark-border dark:bg-dark-bg/70 dark:text-white dark:placeholder:text-white/40"
            />
          </div>

          <select
            aria-label="تصفية حسب المادة"
            value={subjectId}
            onChange={(e) => {
              setSubjectId(e.target.value);
              setPage(1);
            }}
            className="h-11 rounded-xl border border-primary/20 bg-background/60 px-3 text-sm text-dark focus:border-primary focus:outline-none md:col-span-3 dark:border-dark-border dark:bg-dark-bg/70 dark:text-white"
          >
            <option value="all">جميع المواد</option>
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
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
            className="h-11 rounded-xl border border-primary/20 bg-background/60 px-3 text-sm text-dark focus:border-primary focus:outline-none md:col-span-2 dark:border-dark-border dark:bg-dark-bg/70 dark:text-white"
          >
            <option value="all">كل الحالات</option>
            <option value="upcoming">قادمة</option>
            <option value="completed">مكتملة</option>
            <option value="cancelled">ملغاة</option>
          </select>

          <Button
            type="button"
            variant="outline"
            onClick={() => setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
            leftIcon={<ArrowDownUp className="h-4 w-4" />}
            className="h-11 md:col-span-2"
          >
            {sortOrder === 'asc' ? 'الأقرب أولاً' : 'الأحدث أولاً'}
          </Button>
        </div>
      </Card>

      {/* Error State */}
      {isError && (
        <Alert variant="error" title="تعذّر تحميل المحاضرات">
          <div className="mt-2 flex items-center gap-3">
            <span>تحقّق من اتصالك بالإنترنت ومن إعدادات Supabase ثم أعد المحاولة.</span>
            <Button type="button" size="sm" variant="outline" onClick={() => void refetch()}>
              إعادة المحاولة
            </Button>
          </div>
        </Alert>
      )}

      {/* Loading Skeletons */}
      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} padding="md" className="space-y-3">
              <div className="flex gap-2">
                <Skeleton className="h-5 w-16 rounded-full" />
                <Skeleton className="h-5 w-24 rounded-full" />
              </div>
              <Skeleton className="h-6 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </Card>
          ))}
        </div>
      ) : lectures.length === 0 ? (
        <Card padding="lg" className="text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-primary-50 text-primary dark:bg-dark-elevated dark:text-secondary">
            <BookOpen className="h-8 w-8" />
          </div>
          <h3 className="text-lg font-extrabold text-dark dark:text-white">
            {search || subjectId !== 'all' || status !== 'all'
              ? 'لا توجد محاضرات مطابقة لخيارات البحث'
              : 'لم تُضف أي محاضرات بعد'}
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-dark/60 dark:text-white/60">
            {search || subjectId !== 'all' || status !== 'all'
              ? 'جرّب تعديل كلمات البحث أو إزالة الفلاتر لعرض جميع محاضراتك.'
              : 'ابدأ بإضافة محاضرتك الأولى الآن وحدد موعدها ولونها وتكرارها بكل سهولة.'}
          </p>
          <div className="mt-5 flex justify-center gap-2">
            {(search || subjectId !== 'all' || status !== 'all') && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setSearch('');
                  setSubjectId('all');
                  setStatus('all');
                  setPage(1);
                }}
              >
                إعادة ضبط البحث
              </Button>
            )}
            <Button
              type="button"
              variant="primary"
              onClick={openCreateModal}
              leftIcon={<Plus className="h-4 w-4" />}
            >
              إضافة أول محاضرة
            </Button>
          </div>
        </Card>
      ) : (
        <>
          <div className="flex items-center justify-between text-xs font-semibold text-dark/60 dark:text-white/60">
            <span>إجمالي المحاضرات: {total}</span>
            <span>
              صفحة {page} من {totalPages}
            </span>
          </div>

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
        </>
      )}

      {/* Modals */}
      <LectureFormModal
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setEditingLecture(null);
        }}
        editingLecture={editingLecture}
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
