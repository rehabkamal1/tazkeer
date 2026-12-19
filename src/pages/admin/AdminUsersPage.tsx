import { useState } from 'react';
import {
  ArrowDownUp,
  Bell,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Eye,
  Search,
  ShieldBan,
  ShieldCheck,
  Smartphone,
  UserCheck,
  UserCog,
} from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Modal } from '@/components/ui/Modal';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  useAdminChangeRoleMutation,
  useAdminReactivateUserMutation,
  useAdminSuspendUserMutation,
  useAdminUserDetailQuery,
  useAdminUsersQuery,
} from '@/features/admin/hooks/useAdmin';
import type { AdminUserItem } from '@/features/admin/types/admin';
import {
  getAccountStatusLabel,
  getRoleBadgeVariant,
  getRoleLabel,
} from '@/features/admin/utils/adminLabels';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import type { UserRole } from '@/types/database';
import { formatArabicShortDate, formatArabicTime } from '@/utils/dateTime';
import { formatArabicDate } from '@/utils/timezones';

export function AdminUsersPage() {
  const { user: currentUser, isSuperAdmin } = useAuth();
  const toast = useToast();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const [detailUserId, setDetailUserId] = useState<string | null>(null);
  const [suspendingUser, setSuspendingUser] = useState<AdminUserItem | null>(null);
  const [suspendReason, setSuspendReason] = useState('');
  const [reactivatingUser, setReactivatingUser] = useState<AdminUserItem | null>(null);
  const [roleUser, setRoleUser] = useState<AdminUserItem | null>(null);
  const [selectedRole, setSelectedRole] = useState<UserRole>('user');

  const { data, isLoading, isError, error, refetch } = useAdminUsersQuery({
    page,
    pageSize: 12,
    search,
    role: roleFilter,
    status: statusFilter,
    dateFrom,
    dateTo,
    sortOrder,
  });

  const { data: userDetail, isLoading: isDetailLoading } =
    useAdminUserDetailQuery(detailUserId);

  const suspendMutation = useAdminSuspendUserMutation();
  const reactivateMutation = useAdminReactivateUserMutation();
  const roleMutation = useAdminChangeRoleMutation();

  const users = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 1;

  const canSuspendTarget = (target: AdminUserItem) => {
    if (target.id === currentUser?.id) return false;
    if (target.role === 'super_admin') return false;
    if (target.role === 'admin' && !isSuperAdmin) return false;
    return true;
  };

  const handleSuspendSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!suspendingUser) return;
    if (suspendReason.trim().length < 3) {
      toast.error('يرجى كتابة سبب واضح لإيقاف الحساب (3 أحرف على الأقل)');
      return;
    }
    try {
      await suspendMutation.mutateAsync({
        userId: suspendingUser.id,
        reason: suspendReason.trim(),
      });
      toast.success('تم إيقاف الحساب بنجاح وتسجيل الإجراء في سجل التدقيق');
      setSuspendingUser(null);
      setSuspendReason('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'تعذّر إيقاف الحساب');
    }
  };

  const handleReactivate = async () => {
    if (!reactivatingUser) return;
    try {
      await reactivateMutation.mutateAsync(reactivatingUser.id);
      toast.success('تم إعادة تفعيل الحساب بنجاح');
      setReactivatingUser(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'تعذّر إعادة تفعيل الحساب');
    }
  };

  const handleChangeRole = async () => {
    if (!roleUser) return;
    try {
      await roleMutation.mutateAsync({ userId: roleUser.id, role: selectedRole });
      toast.success('تم تحديث دور المستخدم بنجاح وتسجيل الإجراء في التدقيق');
      setRoleUser(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'تعذّر تغيير دور المستخدم');
    }
  };

  return (
    <div className="space-y-5">
      {/* Filters */}
      <Card padding="md" className="space-y-3">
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
              placeholder="ابحث بالاسم أو البريد الإلكتروني..."
              aria-label="بحث في المستخدمين"
              className="h-10 w-full rounded-xl border border-primary/20 bg-background/60 pr-10 pl-3 text-xs text-dark focus:border-primary focus:outline-none dark:border-white/10 dark:bg-dark-bg dark:text-white"
            />
          </div>

          <select
            aria-label="تصفية حسب الدور"
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-primary/20 bg-background/60 px-3 text-xs text-dark md:col-span-2 dark:border-white/10 dark:bg-dark-bg dark:text-white"
          >
            <option value="all">كل الأدوار</option>
            <option value="user">مستخدم</option>
            <option value="admin">مشرف</option>
            <option value="super_admin">مدير عام</option>
          </select>

          <select
            aria-label="تصفية حسب الحالة"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-primary/20 bg-background/60 px-3 text-xs text-dark md:col-span-2 dark:border-white/10 dark:bg-dark-bg dark:text-white"
          >
            <option value="all">كل الحالات</option>
            <option value="active">نشط</option>
            <option value="suspended">موقوف</option>
          </select>

          <input
            type="date"
            aria-label="من تاريخ تسجيل"
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-primary/20 bg-background/60 px-2.5 text-xs text-dark md:col-span-2 dark:border-white/10 dark:bg-dark-bg dark:text-white"
          />

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
            leftIcon={<ArrowDownUp className="h-3.5 w-3.5" />}
            className="h-10 md:col-span-2"
          >
            {sortOrder === 'desc' ? 'الأحدث تسجيلاً' : 'الأقدم تسجيلاً'}
          </Button>
        </div>

        {(search || roleFilter !== 'all' || statusFilter !== 'all' || dateFrom || dateTo) && (
          <div className="flex items-center justify-between text-xs text-dark/60 dark:text-white/60">
            <span>النتائج المطابقة: {total}</span>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setRoleFilter('all');
                setStatusFilter('all');
                setDateFrom('');
                setDateTo('');
                setPage(1);
              }}
              className="font-bold text-primary hover:underline dark:text-lavender"
            >
              إعادة ضبط الفلاتر
            </button>
          </div>
        )}
      </Card>

      {isError && (
        <Alert variant="error" title="تعذّر تحميل قائمة المستخدمين">
          <div className="mt-1 flex items-center gap-3">
            <span>{error instanceof Error ? error.message : 'خطأ غير متوقع'}</span>
            <Button size="sm" variant="outline" onClick={() => void refetch()}>
              إعادة المحاولة
            </Button>
          </div>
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
        ) : users.length === 0 ? (
          <Card padding="md" className="text-center text-xs text-dark/55 dark:text-white/55">
            لا يوجد مستخدمون مطابقون لخيارات البحث الحالية.
          </Card>
        ) : (
          users.map((item) => (
            <Card key={item.id} padding="sm" className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-extrabold text-dark dark:text-white">
                    {item.full_name}
                  </p>
                  <p className="truncate text-xs text-dark/55 dark:text-white/55" dir="ltr">
                    {item.email || '—'}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-1">
                  <Badge variant={getRoleBadgeVariant(item.role)}>
                    {getRoleLabel(item.role)}
                  </Badge>
                  <Badge
                    variant={item.account_status === 'suspended' ? 'neutral' : 'success'}
                    className={
                      item.account_status === 'suspended'
                        ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-300'
                        : undefined
                    }
                  >
                    {getAccountStatusLabel(item.account_status)}
                  </Badge>
                </div>
              </div>

              <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-dark/60 dark:text-white/60">
                <span>التسجيل: {formatArabicDate(item.created_at)}</span>
                <span>المحاضرات: {item.total_lectures}</span>
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => setDetailUserId(item.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-primary/15 bg-background px-2.5 py-1.5 text-[11px] font-bold text-dark dark:border-white/10 dark:bg-dark-elevated dark:text-white"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>تفاصيل</span>
                </button>
                {isSuperAdmin && item.id !== currentUser?.id && (
                  <button
                    type="button"
                    onClick={() => {
                      setRoleUser(item);
                      setSelectedRole(item.role);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-primary-50 px-2.5 py-1.5 text-[11px] font-bold text-primary dark:bg-primary/20 dark:text-lavender"
                  >
                    <UserCog className="h-3.5 w-3.5" />
                    <span>الدور</span>
                  </button>
                )}
                {canSuspendTarget(item) &&
                  (item.account_status === 'suspended' ? (
                    <button
                      type="button"
                      onClick={() => setReactivatingUser(item)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                    >
                      <UserCheck className="h-3.5 w-3.5" />
                      <span>تفعيل</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setSuspendingUser(item);
                        setSuspendReason('');
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-600 dark:bg-rose-500/15 dark:text-rose-300"
                    >
                      <ShieldBan className="h-3.5 w-3.5" />
                      <span>إيقاف</span>
                    </button>
                  ))}
              </div>
            </Card>
          ))
        )}
      </div>

      {/* Desktop Data Table (lg+) */}
      <Card padding="none" className="hidden overflow-hidden lg:block">
        <div className="w-full">
          <table className="w-full table-auto text-right text-xs">
            <thead className="border-b border-primary/10 bg-primary-50/60 text-dark/70 dark:border-white/[0.07] dark:bg-dark-elevated/60 dark:text-white/70">
              <tr>
                <th className="px-4 py-3.5 font-extrabold">المستخدم</th>
                <th className="px-4 py-3.5 font-extrabold">الدور</th>
                <th className="px-4 py-3.5 font-extrabold">الحالة</th>
                <th className="px-4 py-3.5 font-extrabold">تاريخ التسجيل</th>
                <th className="px-4 py-3.5 font-extrabold">آخر نشاط</th>
                <th className="px-4 py-3.5 font-extrabold">المحاضرات</th>
                <th className="px-4 py-3.5 font-extrabold">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-primary/[0.08] dark:divide-white/[0.06]">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={7} className="px-4 py-3.5">
                      <Skeleton className="h-8 w-full" />
                    </td>
                  </tr>
                ))
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-dark/55 dark:text-white/55">
                    لا يوجد مستخدمون مطابقون لخيارات البحث الحالية.
                  </td>
                </tr>
              ) : (
                users.map((item) => (
                  <tr
                    key={item.id}
                    className="transition-colors hover:bg-primary-50/35 dark:hover:bg-white/[0.03]"
                  >
                    <td className="px-4 py-3.5">
                      <p className="font-extrabold text-dark dark:text-white">
                        {item.full_name}
                      </p>
                      <p className="text-[11px] text-dark/55 dark:text-white/55" dir="ltr">
                        {item.email || '—'}
                      </p>
                    </td>

                    <td className="px-4 py-3.5">
                      <Badge variant={getRoleBadgeVariant(item.role)}>
                        {getRoleLabel(item.role)}
                      </Badge>
                    </td>

                    <td className="px-4 py-3.5">
                      <Badge
                        variant={item.account_status === 'suspended' ? 'neutral' : 'success'}
                        className={
                          item.account_status === 'suspended'
                            ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-300'
                            : undefined
                        }
                      >
                        {getAccountStatusLabel(item.account_status)}
                      </Badge>
                    </td>

                    <td className="px-4 py-3.5 text-dark/70 dark:text-white/70">
                      {formatArabicDate(item.created_at)}
                    </td>

                    <td className="px-4 py-3.5 text-dark/65 dark:text-white/65">
                      {item.last_active_at
                        ? formatArabicShortDate(item.last_active_at)
                        : 'غير مسجّل'}
                    </td>

                    <td className="px-4 py-3.5 font-extrabold text-dark dark:text-white">
                      {item.total_lectures}
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDetailUserId(item.id)}
                          title="عرض التفاصيل"
                          className="inline-flex items-center gap-1 rounded-lg border border-primary/15 bg-background px-2.5 py-1.5 text-[11px] font-bold text-dark hover:border-primary/40 hover:text-primary dark:border-white/10 dark:bg-dark-elevated dark:text-white dark:hover:text-lavender"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>تفاصيل</span>
                        </button>

                        {isSuperAdmin && item.id !== currentUser?.id && (
                          <button
                            type="button"
                            onClick={() => {
                              setRoleUser(item);
                              setSelectedRole(item.role);
                            }}
                            title="تغيير الدور"
                            className="inline-flex items-center gap-1 rounded-lg border border-primary/20 bg-primary-50/70 px-2.5 py-1.5 text-[11px] font-bold text-primary hover:bg-primary hover:text-white dark:border-lavender/25 dark:bg-primary/20 dark:text-lavender"
                          >
                            <UserCog className="h-3.5 w-3.5" />
                            <span>الدور</span>
                          </button>
                        )}

                        {canSuspendTarget(item) &&
                          (item.account_status === 'suspended' ? (
                            <button
                              type="button"
                              onClick={() => setReactivatingUser(item)}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-700 hover:bg-emerald-600 hover:text-white dark:bg-emerald-500/15 dark:text-emerald-300"
                            >
                              <UserCheck className="h-3.5 w-3.5" />
                              <span>تفعيل</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setSuspendingUser(item);
                                setSuspendReason('');
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-600 hover:bg-rose-600 hover:text-white dark:bg-rose-500/15 dark:text-rose-300"
                            >
                              <ShieldBan className="h-3.5 w-3.5" />
                              <span>إيقاف</span>
                            </button>
                          ))}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-primary/10 px-4 py-3 dark:border-white/[0.06]">
            <span className="text-xs font-semibold text-dark/60 dark:text-white/60">
              إجمالي: {total} مستخدم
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

      {/* User Details Modal */}
      <Modal
        isOpen={Boolean(detailUserId)}
        onClose={() => setDetailUserId(null)}
        title="ملف تفاصيل المستخدم"
        size="lg"
      >
        {isDetailLoading || !userDetail ? (
          <div className="space-y-3">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : (
          <div className="space-y-5 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-background/80 p-4 dark:bg-dark-bg/60">
              <div>
                <h3 className="text-base font-extrabold text-dark dark:text-white">
                  {userDetail.profile.full_name}
                </h3>
                <p className="text-xs text-dark/60 dark:text-white/60" dir="ltr">
                  {userDetail.profile.email}
                </p>
                <p className="mt-1 text-[11px] text-dark/50 dark:text-white/50">
                  تاريخ التسجيل: {formatArabicDate(userDetail.profile.created_at)} • المنطقة الزمنية:{' '}
                  {userDetail.profile.timezone}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={getRoleBadgeVariant(userDetail.role)}>
                  {getRoleLabel(userDetail.role)}
                </Badge>
                <Badge
                  variant={
                    userDetail.profile.account_status === 'suspended' ? 'neutral' : 'success'
                  }
                >
                  {getAccountStatusLabel(userDetail.profile.account_status)}
                </Badge>
              </div>
            </div>

            {userDetail.profile.account_status === 'suspended' && (
              <Alert variant="error" title="الحساب موقوف حالياً">
                السبب: {userDetail.profile.suspension_reason || 'غير محدد'}
              </Alert>
            )}

            {/* Lecture Stats */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-2xl border border-primary/10 p-3 text-center dark:border-white/[0.07]">
                <p className="text-[11px] text-dark/55 dark:text-white/55">إجمالي المحاضرات</p>
                <p className="mt-1 text-xl font-extrabold">{userDetail.lectureStats.total}</p>
              </div>
              <div className="rounded-2xl border border-primary/10 p-3 text-center dark:border-white/[0.07]">
                <p className="text-[11px] text-dark/55 dark:text-white/55">قادمة</p>
                <p className="mt-1 text-xl font-extrabold text-primary dark:text-lavender">
                  {userDetail.lectureStats.upcoming}
                </p>
              </div>
              <div className="rounded-2xl border border-primary/10 p-3 text-center dark:border-white/[0.07]">
                <p className="text-[11px] text-dark/55 dark:text-white/55">مكتملة</p>
                <p className="mt-1 text-xl font-extrabold text-emerald-600 dark:text-emerald-400">
                  {userDetail.lectureStats.completed}
                </p>
              </div>
            </div>

            {/* Upcoming Lectures */}
            <div className="space-y-2">
              <h4 className="flex items-center gap-2 text-xs font-extrabold text-dark dark:text-white">
                <BookOpen className="h-4 w-4 text-primary dark:text-lavender" />
                <span>أقرب المحاضرات القادمة ({userDetail.upcomingLectures.length})</span>
              </h4>
              {userDetail.upcomingLectures.length === 0 ? (
                <p className="text-xs text-dark/55 dark:text-white/55">
                  لا توجد محاضرات قادمة لهذا المستخدم.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {userDetail.upcomingLectures.map((lec) => (
                    <div
                      key={lec.id}
                      className="flex items-center justify-between rounded-xl bg-background/70 px-3 py-2 text-xs dark:bg-dark-bg/50"
                    >
                      <span className="font-bold">{lec.title}</span>
                      <span className="text-dark/55 dark:text-white/55">
                        {formatArabicShortDate(lec.start_at)} • {formatArabicTime(lec.start_at)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Notification Settings & Safe Push Status (NO secrets exposed) */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-primary/10 p-3.5 space-y-2 dark:border-white/[0.07]">
                <h4 className="flex items-center gap-1.5 text-xs font-extrabold">
                  <Bell className="h-4 w-4 text-primary dark:text-lavender" />
                  <span>إعدادات التذكيرات</span>
                </h4>
                {userDetail.notificationSettings ? (
                  <p className="text-xs text-dark/70 dark:text-white/70">
                    الحالة:{' '}
                    <strong>
                      {userDetail.notificationSettings.notifications_enabled ? 'مفعّلة' : 'متوقفة'}
                    </strong>
                    <br />
                    الفترات النشطة:{' '}
                    {[
                      userDetail.notificationSettings.reminder_60_minutes && '60د',
                      userDetail.notificationSettings.reminder_30_minutes && '30د',
                      userDetail.notificationSettings.reminder_10_minutes && '10د',
                      userDetail.notificationSettings.reminder_at_start && 'عند البدء',
                      userDetail.notificationSettings.reminder_after_start && '+10د متابعة',
                    ]
                      .filter(Boolean)
                      .join('، ') || 'لا يوجد'}
                  </p>
                ) : (
                  <p className="text-xs text-dark/55 dark:text-white/55">
                    يستخدم الإعدادات الافتراضية.
                  </p>
                )}
              </div>

              <div className="rounded-2xl border border-primary/10 p-3.5 space-y-2 dark:border-white/[0.07]">
                <h4 className="flex items-center gap-1.5 text-xs font-extrabold">
                  <Smartphone className="h-4 w-4 text-primary dark:text-lavender" />
                  <span>حالة اشتراكات Web Push</span>
                </h4>
                <p className="text-xs text-dark/70 dark:text-white/70">
                  الأجهزة النشطة: <strong>{userDetail.pushStatus.activeDevices}</strong> من{' '}
                  {userDetail.pushStatus.totalDevices}
                </p>
                {userDetail.pushStatus.devices.slice(0, 3).map((d) => (
                  <p key={d.id} className="truncate text-[11px] text-dark/55 dark:text-white/55">
                    • {d.device_name || 'جهاز مسجل'} ({d.is_active ? 'نشط' : 'غير نشط'})
                  </p>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Suspend User Modal */}
      <Modal
        isOpen={Boolean(suspendingUser)}
        onClose={() => setSuspendingUser(null)}
        title="تأكيد إيقاف حساب مستخدم"
        size="sm"
      >
        <form onSubmit={handleSuspendSubmit} className="space-y-4">
          <Alert variant="warning">
            سيتم منع <strong>{suspendingUser?.full_name}</strong> من تسجيل الدخول ومن استخدام
            المنصة، وإلغاء جميع مهام التذكير المعلقة الخاصة به، وتسجيل الإجراء في سجل التدقيق.
          </Alert>

          <div className="space-y-1.5">
            <label
              htmlFor="suspend-reason"
              className="block text-xs font-bold text-dark dark:text-white"
            >
              سبب الإيقاف *
            </label>
            <textarea
              id="suspend-reason"
              rows={3}
              required
              value={suspendReason}
              onChange={(e) => setSuspendReason(e.target.value)}
              placeholder="اكتب سبب إيقاف الحساب بوضوح..."
              className="w-full rounded-xl border border-primary/20 bg-surface p-3 text-xs text-dark focus:border-primary focus:outline-none dark:border-white/10 dark:bg-dark-bg dark:text-white"
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSuspendingUser(null)}
            >
              إلغاء
            </Button>
            <Button
              type="submit"
              variant="danger"
              size="sm"
              isLoading={suspendMutation.isPending}
            >
              تأكيد الإيقاف
            </Button>
          </div>
        </form>
      </Modal>

      {/* Reactivate Confirm Dialog */}
      <ConfirmDialog
        isOpen={Boolean(reactivatingUser)}
        onClose={() => setReactivatingUser(null)}
        title="إعادة تفعيل الحساب"
        description={`هل تريد إعادة تفعيل حساب «${reactivatingUser?.full_name}» والسماح له بالوصول إلى المنصة مجدداً؟`}
        confirmLabel="إعادة التفعيل"
        variant="primary"
        isLoading={reactivateMutation.isPending}
        onConfirm={handleReactivate}
      />

      {/* Super Admin Role Modal */}
      <Modal
        isOpen={Boolean(roleUser)}
        onClose={() => setRoleUser(null)}
        title="تعديل دور المستخدم"
        subtitle="إجراء حصري للمدير العام (Super Admin)"
        size="sm"
      >
        <div className="space-y-4">
          <div className="rounded-2xl bg-background/80 p-3 text-xs dark:bg-dark-bg/60">
            <p className="font-bold text-dark dark:text-white">{roleUser?.full_name}</p>
            <p className="text-dark/55 dark:text-white/55" dir="ltr">
              {roleUser?.email}
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="next-role" className="block text-xs font-bold">
              الدور الجديد
            </label>
            <select
              id="next-role"
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value as UserRole)}
              className="h-11 w-full rounded-xl border border-primary/20 bg-surface px-3 text-sm dark:border-white/10 dark:bg-dark-bg dark:text-white"
            >
              <option value="user">مستخدم عادي (user)</option>
              <option value="admin">مشرف منصة (admin)</option>
              <option value="super_admin">مدير عام (super_admin)</option>
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setRoleUser(null)}>
              إلغاء
            </Button>
            <Button
              variant="primary"
              size="sm"
              isLoading={roleMutation.isPending}
              onClick={() => void handleChangeRole()}
              leftIcon={<ShieldCheck className="h-4 w-4" />}
            >
              حفظ الصلاحية
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
