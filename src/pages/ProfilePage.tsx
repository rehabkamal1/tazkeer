import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Calendar, Globe2, Mail, Save, ShieldCheck, User } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { useAuth } from '@/features/auth/hooks/useAuth';
import {
  useProfileQuery,
  useUpdateProfileMutation,
} from '@/features/profile/hooks/useProfile';
import {
  profileUpdateSchema,
  type ProfileUpdateFormValues,
} from '@/features/profile/schemas/profileSchema';
import { getArabicAuthError } from '@/utils/authErrors';
import { DEFAULT_TIMEZONE, TIMEZONE_OPTIONS, formatArabicDate } from '@/utils/timezones';

export function ProfilePage() {
  const { user, profile: authProfile } = useAuth();
  const { data: queriedProfile, isLoading } = useProfileQuery();
  const updateProfileMutation = useUpdateProfileMutation();

  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const activeProfile = queriedProfile ?? authProfile;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<ProfileUpdateFormValues>({
    resolver: zodResolver(profileUpdateSchema),
    defaultValues: {
      fullName: activeProfile?.full_name ?? '',
      timezone: activeProfile?.timezone ?? DEFAULT_TIMEZONE,
    },
  });

  useEffect(() => {
    if (activeProfile) {
      reset({
        fullName: activeProfile.full_name,
        timezone: activeProfile.timezone || DEFAULT_TIMEZONE,
      });
    }
  }, [activeProfile, reset]);

  const onSubmit = async (values: ProfileUpdateFormValues) => {
    setSuccessMessage(null);
    setErrorMessage(null);
    try {
      await updateProfileMutation.mutateAsync(values);
      setSuccessMessage('تم حفظ تعديلات ملفك الشخصي بنجاح.');
    } catch (error) {
      setErrorMessage(getArabicAuthError(error));
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Card padding="lg">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-primary/10 pb-5 dark:border-dark-border">
          <div className="space-y-1">
            <h2 className="text-xl font-extrabold text-dark dark:text-white">
              إعدادات الملف الشخصي
            </h2>
            <p className="text-sm text-dark/60 dark:text-white/60">
              تحديث اسمك الكامل ومنطقتك الزمنية لضبط مواعيد المحاضرات بدقة.
            </p>
          </div>
          <Badge variant="success">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>محمي بسياسات RLS</span>
          </Badge>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
          {successMessage && <Alert variant="success">{successMessage}</Alert>}
          {errorMessage && <Alert variant="error">{errorMessage}</Alert>}

          <Input
            label="الاسم الكامل"
            placeholder="أدخل اسمك الكامل"
            startIcon={<User className="h-4 w-4" />}
            disabled={isLoading}
            error={errors.fullName?.message}
            {...register('fullName')}
          />

          <Input
            label="البريد الإلكتروني"
            type="email"
            dir="ltr"
            className="text-right"
            value={activeProfile?.email ?? user?.email ?? ''}
            disabled
            startIcon={<Mail className="h-4 w-4" />}
            hint="البريد الإلكتروني مرتبط بحساب المصادقة الخاص بك ولا يمكن تعديله من هنا."
          />

          <div className="space-y-1.5">
            <label
              htmlFor="timezone"
              className="block text-sm font-semibold text-dark dark:text-white/90"
            >
              المنطقة الزمنية
            </label>
            <div className="relative">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-dark/45 dark:text-white/45"
              >
                <Globe2 className="h-4 w-4" />
              </span>
              <select
                id="timezone"
                disabled={isLoading}
                className="h-12 w-full appearance-none rounded-xl border border-primary/20 bg-surface pr-11 pl-4 text-sm text-dark transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 dark:border-dark-border dark:bg-dark-bg/70 dark:text-white dark:focus:border-secondary"
                {...register('timezone')}
              >
                {TIMEZONE_OPTIONS.map((tz) => (
                  <option key={tz.value} value={tz.value}>
                    {tz.label}
                  </option>
                ))}
              </select>
            </div>
            {errors.timezone?.message && (
              <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                {errors.timezone.message}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-background/80 px-4 py-3 text-xs text-dark/65 dark:bg-dark-bg/60 dark:text-white/65">
            <span className="inline-flex items-center gap-2">
              <Calendar className="h-4 w-4 text-primary dark:text-secondary" />
              <span>تاريخ إنشاء الحساب: {formatArabicDate(activeProfile?.created_at)}</span>
            </span>
            <span>آخر تحديث: {formatArabicDate(activeProfile?.updated_at)}</span>
          </div>

          <div className="flex justify-end pt-2">
            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={!isDirty || isLoading}
              isLoading={updateProfileMutation.isPending}
              loadingText="جاري حفظ التعديلات..."
              leftIcon={<Save className="h-4 w-4" />}
            >
              حفظ التغييرات
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
