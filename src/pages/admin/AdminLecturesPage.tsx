import { useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Eye,
  ExternalLink,
  Lock,
  Search,
  Trash2,
} from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  useAdminDeleteLectureMutation,
  useAdminLectureDetailQuery,
  useAdminLecturesQuery,
  useAdminUpdateLectureStatusMutation,
} from '@/features/admin/hooks/useAdmin';
import type { AdminLectureItem } from '@/features/admin/types/admin';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import type { LectureStatus } from '@/types/database';
import { formatArabicShortDate, formatArabicTime } from '@/utils/dateTime';

export function AdminLecturesPage() {
  const { isSuperAdmin } = useAuth();
  const toast = useToast();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [owner, setOwner] = useState('');
  const [status, setStatus] = useState('all');
  const [date, setDate] = useState('');

  const [selectedLectureId, setSelectedLectureId] = useState<string | null>(null);
  const [revealMeetingUrl, setRevealMeetingUrl] = useState(false);

  const [moderatingLecture, setModeratingLecture] = useState<AdminLectureItem | null>(null);
  const [nextStatus, setNextStatus] = useState<LectureStatus>('cancelled');
  const [moderationReason, setModerationReason] = useState('');
  const [deletingLecture, setDeletingLecture] = useState<AdminLectureItem | null>(null);
  const [deleteReason, setDeleteReason] = useState('');

  const { data, isLoading, isError, refetch } = useAdminLecturesQuery({
    page,
    pageSize: 12,
    search,
    owner,
    status,
    date,
  });

  const { data: detail, isLoading: isDetailLoading } = useAdminLectureDetailQuery(
    selectedLectureId,
    revealMeetingUrl,
  );

  const updateStatusMutation = useAdminUpdateLectureStatusMutation();
  const deleteMutation = useAdminDeleteLectureMutation();

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 1;

  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!moderatingLecture || moderationReason.trim().length < 3) {
      toast.error('يرجى كتابة سبب التعديل الإداري (3 أحرف على الأقل)');
      return;
    }
    try {
      await updateStatusMutation.mutateAsync({
        lectureId: moderatingLecture.id,
        status: nextStatus,
        reason: moderationReason.trim(),
      });
      toast.success('تم تحديث حالة المحاضرة وتسجيل الإجراء في التدقيق');
      setModeratingLecture(null);
      setModerationReason('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'تعذّر تحديث المحاضرة');
    }
  };

  const handleDeleteLecture = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deletingLecture || deleteReason.trim().length < 3) {
      toast.error('يرجى كتابة سبب الحذف الإداري (3 أحرف على الأقل)');
      return;
    }
    try {
      await deleteMutation.mutateAsync({
        lectureId: deletingLecture.id,
        reason: deleteReason.trim(),
      });
      toast.success('تم حذف المحاضرة نهائياً وتسجيل الإجراء في التدقيق');
      setDeletingLecture(null);
      setDeleteReason('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'تعذّر حذف المحاضرة');
    }
  };

  return (
    <div className="space-y-5">
      <Card padding="md">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-4">
            <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-dark/40 dark:text-white/40" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="ابحث بعنوان المحاضرة أو المحاضر..."
              className="h-10 w-full rounded-xl border border-primary/20 bg-background/60 pr-10 pl-3 text-xs text-dark focus:border-primary focus:outline-none dark:border-white/10 dark:bg-dark-bg dark:text-white"
            />
          </div>

          <input
            type="search"
            value={owner}
            onChange={(e) => {
              setOwner(e.target.value);
              setPage(1);
            }}
            placeholder="تصفية حسب المالك (الاسم أو البريد)..."
            className="h-10 rounded-xl border border-primary/20 bg-background/60 px-3 text-xs text-dark md:col-span-3 dark:border-white/10 dark:bg-dark-bg dark:text-white"
          />

          <input
            type="date"
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-primary/20 bg-background/60 px-2.5 text-xs text-dark md:col-span-3 dark:border-white/10 dark:bg-dark-bg dark:text-white"
          />

          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-primary/20 bg-background/60 px-3 text-xs text-dark md:col-span-2 dark:border-white/10 dark:bg-dark-bg dark:text-white"
          >
            <option value="all">كل الحالات</option>
            <option value="upcoming">قادمة</option>
            <option value="completed">مكتملة</option>
            <option value="cancelled">ملغاة</option>
          </select>
        </div>
      </Card>

      {isError && (
        <Alert variant="error" title="تعذّر تحميل محاضرات المنصة">
          <Button size="sm" variant="outline" className="mt-2" onClick={() => void refetch()}>
            إعادة المحاولة
          </Button>
        </Alert>
      )}

      {/* Mobile Cards (< lg) — Zero horizontal scroll */}
      <div className="space-y-3 lg:hidden">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} padding="sm">
              <Skeleton className="h-24 w-full" />
            </Card>
          ))
        ) : items.length === 0 ? (
          <Card padding="md" className="text-center text-xs text-dark/55 dark:text-white/55">
            لا توجد محاضرات مطابقة لخيارات التصفية.
          </Card>
        ) : (
          items.map((lec) => (
            <Card key={lec.id} padding="sm" className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-extrabold text-dark dark:text-white">
                    {lec.title}
                  </p>
                  <p className="truncate text-xs text-dark/55 dark:text-white/55">
                    {lec.owner_name} • {formatArabicShortDate(lec.start_at)} (
                    {formatArabicTime(lec.start_at)})
                  </p>
                </div>
                <Badge
                  variant={
                    lec.status === 'completed'
                      ? 'success'
                      : lec.status === 'upcoming'
                        ? 'primary'
                        : 'neutral'
                  }
                >
                  {lec.status === 'upcoming'
                    ? 'قادمة'
                    : lec.status === 'completed'
                      ? 'مكتملة'
                      : 'ملغاة'}
                </Badge>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedLectureId(lec.id);
                    setRevealMeetingUrl(false);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-primary/15 bg-background px-2.5 py-1.5 text-[11px] font-bold dark:border-white/10 dark:bg-dark-elevated"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>فحص</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setModeratingLecture(lec);
                    setNextStatus(lec.status === 'cancelled' ? 'upcoming' : 'cancelled');
                    setModerationReason('');
                  }}
                  className="rounded-lg bg-primary-50 px-2.5 py-1.5 text-[11px] font-bold text-primary dark:bg-primary/20 dark:text-lavender"
                >
                  تغيير الحالة
                </button>
                {isSuperAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setDeletingLecture(lec);
                      setDeleteReason('');
                    }}
                    className="rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-600 dark:bg-rose-500/15 dark:text-rose-300"
                  >
                    حذف
                  </button>
                )}
              </div>
            </Card>
          ))
        )}
      </div>

      <Card padding="none" className="hidden overflow-hidden lg:block">
        <div className="w-full">
          <table className="w-full table-auto text-right text-xs">
            <thead className="border-b border-primary/10 bg-primary-50/60 text-dark/70 dark:border-white/[0.07] dark:bg-dark-elevated/60 dark:text-white/70">
              <tr>
                <th className="px-4 py-3.5 font-extrabold">المحاضرة</th>
                <th className="px-4 py-3.5 font-extrabold">المالك</th>
                <th className="px-4 py-3.5 font-extrabold">الموعد</th>
                <th className="px-4 py-3.5 font-extrabold">الحالة</th>
                <th className="px-4 py-3.5 font-extrabold">تنبيهات الفحص</th>
                <th className="px-4 py-3.5 font-extrabold">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-primary/[0.08] dark:divide-white/[0.06]">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={6} className="px-4 py-3.5">
                      <Skeleton className="h-8 w-full" />
                    </td>
                  </tr>
                ))
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-dark/55 dark:text-white/55">
                    لا توجد محاضرات مطابقة لخيارات التصفية.
                  </td>
                </tr>
              ) : (
                items.map((lec) => (
                  <tr
                    key={lec.id}
                    className="transition-colors hover:bg-primary-50/35 dark:hover:bg-white/[0.03]"
                  >
                    <td className="px-4 py-3.5">
                      <p className="font-extrabold text-dark dark:text-white">{lec.title}</p>
                      <p className="text-[11px] text-dark/55 dark:text-white/55">
                        {lec.instructor || 'بدون محاضر'}
                        {lec.is_recurring ? ' • سلسلة متكررة' : ''}
                      </p>
                    </td>

                    <td className="px-4 py-3.5">
                      <p className="font-bold text-dark dark:text-white">{lec.owner_name}</p>
                      <p className="text-[11px] text-dark/55 dark:text-white/55" dir="ltr">
                        {lec.owner_email}
                      </p>
                    </td>

                    <td className="px-4 py-3.5 text-dark/75 dark:text-white/75">
                      <p>{formatArabicShortDate(lec.start_at)}</p>
                      <p className="text-[11px] text-dark/50 dark:text-white/50">
                        {formatArabicTime(lec.start_at)} — {formatArabicTime(lec.end_at)}
                      </p>
                    </td>

                    <td className="px-4 py-3.5">
                      <Badge
                        variant={
                          lec.status === 'completed'
                            ? 'success'
                            : lec.status === 'upcoming'
                              ? 'primary'
                              : 'neutral'
                        }
                      >
                        {lec.status === 'upcoming'
                          ? 'قادمة'
                          : lec.status === 'completed'
                            ? 'مكتملة'
                            : 'ملغاة'}
                      </Badge>
                    </td>

                    <td className="px-4 py-3.5">
                      {lec.flags.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {lec.flags.map((f) => (
                            <Badge key={f} variant="accent" className="px-2 py-0 text-[10px]">
                              <AlertTriangle className="h-3 w-3" />
                              {f}
                            </Badge>
                          ))}
                        </div>
                      ) : (
                        <span className="text-[11px] text-emerald-600 dark:text-emerald-400">
                          سليمة
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedLectureId(lec.id);
                            setRevealMeetingUrl(false);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-primary/15 bg-background px-2.5 py-1.5 text-[11px] font-bold hover:text-primary dark:border-white/10 dark:bg-dark-elevated"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>فحص</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setModeratingLecture(lec);
                            setNextStatus(lec.status === 'cancelled' ? 'upcoming' : 'cancelled');
                            setModerationReason('');
                          }}
                          className="rounded-lg bg-primary-50 px-2.5 py-1.5 text-[11px] font-bold text-primary hover:bg-primary hover:text-white dark:bg-primary/20 dark:text-lavender"
                        >
                          تغيير الحالة
                        </button>

                        {isSuperAdmin && (
                          <button
                            type="button"
                            onClick={() => {
                              setDeletingLecture(lec);
                              setDeleteReason('');
                            }}
                            aria-label={`حذف ${lec.title}`}
                            className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white dark:bg-rose-500/15 dark:text-rose-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-primary/10 px-4 py-3 dark:border-white/[0.06]">
            <span className="text-xs font-semibold text-dark/60 dark:text-white/60">
              إجمالي المحاضرات: {total}
            </span>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                leftIcon={<ChevronRight className="h-4 w-4" />}
              >
                السابق
              </Button>
              <span className="text-xs font-bold">
                {page} / {totalPages}
              </span>
              <Button
                size="sm"
                variant="outline"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                rightIcon={<ChevronLeft className="h-4 w-4" />}
              >
                التالي
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Lecture Inspection Modal (protects private meeting URLs unless explicitly audited) */}
      <Modal
        isOpen={Boolean(selectedLectureId)}
        onClose={() => {
          setSelectedLectureId(null);
          setRevealMeetingUrl(false);
        }}
        title="فحص تفاصيل المحاضرة"
        size="md"
      >
        {isDetailLoading || !detail ? (
          <Skeleton className="h-40 w-full" />
        ) : (
          <div className="space-y-4 text-sm">
            <div className="rounded-2xl bg-background/80 p-4 dark:bg-dark-bg/60">
              <h3 className="text-base font-extrabold">{detail.lecture.title}</h3>
              <p className="mt-1 text-xs text-dark/60 dark:text-white/60">
                المالك: {detail.owner?.full_name} ({detail.owner?.email})
              </p>
              <p className="mt-1 text-xs text-dark/60 dark:text-white/60">
                الموعد: {formatArabicShortDate(detail.lecture.start_at)} •{' '}
                {formatArabicTime(detail.lecture.start_at)} —{' '}
                {formatArabicTime(detail.lecture.end_at)}
              </p>
            </div>

            {detail.lecture.description && (
              <div className="rounded-2xl border border-primary/10 p-3.5 text-xs leading-relaxed dark:border-white/[0.07]">
                <p className="mb-1 font-bold text-dark/60 dark:text-white/60">الوصف:</p>
                {detail.lecture.description}
              </div>
            )}

            <div className="rounded-2xl border border-primary/15 bg-primary-50/40 p-4 dark:border-white/10 dark:bg-dark-elevated/40">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-extrabold">
                  <Lock className="h-4 w-4 text-primary dark:text-lavender" />
                  <span>رابط الاجتماع الخاص</span>
                </span>
                {!detail.lecture.has_meeting_url ? (
                  <Badge variant="neutral">غير مرفق</Badge>
                ) : detail.lecture.meeting_url ? (
                  <a
                    href={detail.lecture.meeting_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline dark:text-lavender"
                  >
                    <span>فتح الرابط</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setRevealMeetingUrl(true)}
                  >
                    كشف لضرورة تشغيلية (يُسجّل بالتدقيق)
                  </Button>
                )}
              </div>
              {detail.lecture.meeting_url && (
                <p className="mt-2 break-all text-xs text-dark/70 dark:text-white/70" dir="ltr">
                  {detail.lecture.meeting_url}
                </p>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Update Status Modal */}
      <Modal
        isOpen={Boolean(moderatingLecture)}
        onClose={() => setModeratingLecture(null)}
        title="تعديل حالة المحاضرة إدارياً"
        size="sm"
      >
        <form onSubmit={handleUpdateStatus} className="space-y-4">
          <p className="text-xs font-bold text-dark dark:text-white">
            المحاضرة: {moderatingLecture?.title}
          </p>
          <select
            value={nextStatus}
            onChange={(e) => setNextStatus(e.target.value as LectureStatus)}
            className="h-11 w-full rounded-xl border border-primary/20 bg-surface px-3 text-sm dark:border-white/10 dark:bg-dark-bg dark:text-white"
          >
            <option value="upcoming">قادمة</option>
            <option value="completed">مكتملة</option>
            <option value="cancelled">ملغاة</option>
          </select>
          <textarea
            rows={3}
            required
            value={moderationReason}
            onChange={(e) => setModerationReason(e.target.value)}
            placeholder="سبب التعديل الإداري (يُسجّل في سجل التدقيق)..."
            className="w-full rounded-xl border border-primary/20 bg-surface p-3 text-xs dark:border-white/10 dark:bg-dark-bg dark:text-white"
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setModeratingLecture(null)}>
              إلغاء
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={updateStatusMutation.isPending}
            >
              تأكيد التعديل
            </Button>
          </div>
        </form>
      </Modal>

      {/* Super Admin Delete Lecture Modal */}
      <Modal
        isOpen={Boolean(deletingLecture)}
        onClose={() => setDeletingLecture(null)}
        title="حذف محاضرة نهائياً (Super Admin)"
        size="sm"
      >
        <form onSubmit={handleDeleteLecture} className="space-y-4">
          <Alert variant="error">
            سيتم حذف المحاضرة «{deletingLecture?.title}» نهائياً ولن يمكن استرجاعها. يُسجّل
            الإجراء فوراً في سجل التدقيق.
          </Alert>
          <textarea
            rows={3}
            required
            value={deleteReason}
            onChange={(e) => setDeleteReason(e.target.value)}
            placeholder="اكتب سبب الحذف الإداري..."
            className="w-full rounded-xl border border-primary/20 bg-surface p-3 text-xs dark:border-white/10 dark:bg-dark-bg dark:text-white"
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setDeletingLecture(null)}>
              إلغاء
            </Button>
            <Button
              type="submit"
              variant="danger"
              size="sm"
              isLoading={deleteMutation.isPending}
            >
              تأكيد الحذف النهائي
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
