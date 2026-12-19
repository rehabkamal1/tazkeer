import { useState } from 'react';
import { ChevronLeft, ChevronRight, Lock, Search } from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAdminAuditLogsQuery } from '@/features/admin/hooks/useAdmin';
import type { AdminAuditLogItem } from '@/features/admin/types/admin';
import {
  AUDIT_ACTION_LABELS,
  getAuditActionLabel,
  getTargetTypeLabel,
} from '@/features/admin/utils/adminLabels';
import { formatArabicShortDate, formatArabicTime } from '@/utils/dateTime';

export function AdminAuditLogsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('all');
  const [targetFilter, setTargetFilter] = useState('all');
  const [selectedLog, setSelectedLog] = useState<AdminAuditLogItem | null>(null);

  const { data, isLoading, isError, refetch } = useAdminAuditLogsQuery({
    page,
    pageSize: 15,
    search,
    action: actionFilter,
    targetType: targetFilter,
  });

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 1;

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2.5 rounded-2xl border border-primary/15 bg-primary-50/60 px-4 py-3 text-xs font-semibold text-primary dark:border-lavender/20 dark:bg-primary/15 dark:text-lavender">
        <Lock className="h-4 w-4 shrink-0" />
        <span>
          سجل التدقيق غير قابل للتعديل أو الحذف (Immutable)، ويُسجّل تلقائياً عبر الخادم فقط دون
          تخزين أي كلمات مرور أو مفاتيح سرية.
        </span>
      </div>

      <Card padding="md">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-dark/40 dark:text-white/40" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="ابحث بالمشرف، الإجراء، أو التفاصيل..."
              className="h-10 w-full rounded-xl border border-primary/20 bg-background/60 pr-10 pl-3 text-xs text-dark focus:border-primary focus:outline-none dark:border-white/10 dark:bg-dark-bg dark:text-white"
            />
          </div>

          <select
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-primary/20 bg-background/60 px-3 text-xs text-dark md:col-span-4 dark:border-white/10 dark:bg-dark-bg dark:text-white"
          >
            <option value="all">جميع الإجراءات</option>
            {Object.entries(AUDIT_ACTION_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>

          <select
            value={targetFilter}
            onChange={(e) => {
              setTargetFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-primary/20 bg-background/60 px-3 text-xs text-dark md:col-span-3 dark:border-white/10 dark:bg-dark-bg dark:text-white"
          >
            <option value="all">كل أنواع الأهداف</option>
            <option value="user">مستخدم</option>
            <option value="lecture">محاضرة</option>
            <option value="notification_job">مهمة إشعار</option>
            <option value="platform_settings">إعدادات المنصة</option>
            <option value="system">النظام</option>
          </select>
        </div>
      </Card>

      {isError && (
        <Alert variant="error" title="تعذّر تحميل سجل التدقيق">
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
              <Skeleton className="h-20 w-full" />
            </Card>
          ))
        ) : items.length === 0 ? (
          <Card padding="md" className="text-center text-xs text-dark/55 dark:text-white/55">
            لا توجد سجلات تدقيق مطابقة.
          </Card>
        ) : (
          items.map((log) => (
            <Card key={log.id} padding="sm" className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-xs font-extrabold text-dark dark:text-white">
                    {getAuditActionLabel(log.action)}
                  </p>
                  <p className="truncate text-[11px] text-dark/55 dark:text-white/55">
                    بواسطة: {log.actor_name} • {formatArabicShortDate(log.created_at)}
                  </p>
                </div>
                <Badge variant="neutral">{getTargetTypeLabel(log.target_type)}</Badge>
              </div>
              <Button size="sm" variant="outline" onClick={() => setSelectedLog(log)}>
                عرض التفاصيل
              </Button>
            </Card>
          ))
        )}
      </div>

      <Card padding="none" className="hidden overflow-hidden lg:block">
        <div className="w-full">
          <table className="w-full table-auto text-right text-xs">
            <thead className="border-b border-primary/10 bg-primary-50/50 text-dark/70 dark:border-white/[0.06] dark:bg-dark-elevated/50 dark:text-white/70">
              <tr>
                <th className="px-4 py-3.5 font-extrabold">الإجراء</th>
                <th className="px-4 py-3.5 font-extrabold">المنفّذ</th>
                <th className="px-4 py-3.5 font-extrabold">نوع الهدف</th>
                <th className="px-4 py-3.5 font-extrabold">التوقيت</th>
                <th className="px-4 py-3.5 font-extrabold">التفاصيل</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-primary/[0.08] dark:divide-white/[0.06]">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={5} className="px-4 py-3">
                      <Skeleton className="h-8 w-full" />
                    </td>
                  </tr>
                ))
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-dark/55 dark:text-white/55">
                    لا توجد سجلات تدقيق مطابقة.
                  </td>
                </tr>
              ) : (
                items.map((log) => (
                  <tr key={log.id} className="hover:bg-primary-50/30 dark:hover:bg-white/[0.02]">
                    <td className="px-4 py-3">
                      <p className="font-extrabold text-dark dark:text-white">
                        {getAuditActionLabel(log.action)}
                      </p>
                      <p className="text-[10px] text-dark/45 dark:text-white/45" dir="ltr">
                        {log.action}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold">{log.actor_name}</p>
                      {log.actor_email && (
                        <p className="text-[11px] text-dark/50 dark:text-white/50" dir="ltr">
                          {log.actor_email}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="neutral">{getTargetTypeLabel(log.target_type)}</Badge>
                    </td>
                    <td className="px-4 py-3 text-dark/70 dark:text-white/70">
                      {formatArabicShortDate(log.created_at)} • {formatArabicTime(log.created_at)}
                    </td>
                    <td className="px-4 py-3">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setSelectedLog(log)}
                      >
                        عرض التفاصيل
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-primary/10 px-4 py-3 dark:border-white/[0.06]">
            <span className="text-xs text-dark/60 dark:text-white/60">إجمالي: {total}</span>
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

      <Modal
        isOpen={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
        title="تفاصيل سجل التدقيق"
        size="md"
      >
        {selectedLog && (
          <div className="space-y-4 text-xs">
            <div className="grid gap-2 rounded-2xl bg-background/80 p-4 dark:bg-dark-bg/60">
              <p>
                <strong>الإجراء:</strong> {getAuditActionLabel(selectedLog.action)} (
                <code>{selectedLog.action}</code>)
              </p>
              <p>
                <strong>المنفّذ:</strong> {selectedLog.actor_name}
              </p>
              <p>
                <strong>الهدف:</strong> {getTargetTypeLabel(selectedLog.target_type)} —{' '}
                <code>{selectedLog.target_id || '—'}</code>
              </p>
              <p>
                <strong>التوقيت:</strong> {formatArabicShortDate(selectedLog.created_at)} •{' '}
                {formatArabicTime(selectedLog.created_at)}
              </p>
            </div>

            <pre
              dir="ltr"
              className="max-h-72 overflow-auto rounded-2xl border border-primary/10 bg-dark p-4 text-[11px] text-lavender"
            >
              {JSON.stringify(selectedLog.details, null, 2)}
            </pre>
          </div>
        )}
      </Modal>
    </div>
  );
}
