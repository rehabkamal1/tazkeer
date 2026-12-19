import type { AccountStatus, UserRole } from '@/types/database';

export function getRoleLabel(role: UserRole): string {
  switch (role) {
    case 'super_admin':
      return 'مدير عام';
    case 'admin':
      return 'مشرف';
    default:
      return 'مستخدم';
  }
}

export function getRoleBadgeVariant(
  role: UserRole,
): 'accent' | 'primary' | 'neutral' {
  if (role === 'super_admin') return 'accent';
  if (role === 'admin') return 'primary';
  return 'neutral';
}

export function getAccountStatusLabel(status: AccountStatus): string {
  return status === 'suspended' ? 'موقوف' : 'نشط';
}

export const AUDIT_ACTION_LABELS: Record<string, string> = {
  'bootstrap.super_admin': 'تعيين أول مدير عام',
  'user.suspended': 'إيقاف حساب مستخدم',
  'user.reactivated': 'إعادة تفعيل حساب',
  'role.changed': 'تغيير دور مستخدم',
  'admin.promoted': 'ترقية إلى مشرف',
  'admin.demoted': 'تخفيض صلاحية مشرف',
  'lecture.modified': 'تعديل حالة محاضرة',
  'lecture.deleted': 'حذف محاضرة إدارياً',
  'lecture.meeting_url_viewed': 'عرض رابط اجتماع لضرورة تشغيلية',
  'notification.retried': 'إعادة محاولة إشعار فاشل',
  'subscriptions.cleaned': 'تنظيف اشتراكات Push غير النشطة',
  'settings.updated': 'تحديث إعدادات المنصة',
};

export function getAuditActionLabel(action: string): string {
  return AUDIT_ACTION_LABELS[action] ?? action;
}

export function getTargetTypeLabel(targetType: string): string {
  switch (targetType) {
    case 'user':
      return 'مستخدم';
    case 'lecture':
      return 'محاضرة';
    case 'notification_job':
      return 'مهمة إشعار';
    case 'platform_settings':
      return 'إعدادات المنصة';
    case 'system':
      return 'النظام';
    default:
      return targetType;
  }
}
