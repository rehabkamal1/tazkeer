import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Archive,
  ArchiveRestore,
  BookMarked,
  Check,
  Pencil,
  Plus,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import {
  useArchiveSubjectMutation,
  useCreateSubjectMutation,
  useDeleteSubjectMutation,
  useSubjectsQuery,
  useUpdateSubjectMutation,
} from '@/features/subjects/hooks/useSubjects';
import {
  subjectSchema,
  type SubjectFormValues,
} from '@/features/subjects/schemas/subjectSchema';
import { useToast } from '@/hooks/useToast';
import type { Subject } from '@/types/database';
import { DEFAULT_LECTURE_COLOR, LECTURE_COLOR_OPTIONS } from '@/utils/colors';
import { cn } from '@/utils/cn';

interface SubjectsManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function SubjectsManagerModal({ isOpen, onClose }: SubjectsManagerModalProps) {
  const toast = useToast();
  const { data: subjects = [], isLoading } = useSubjectsQuery();
  const createMutation = useCreateSubjectMutation();
  const updateMutation = useUpdateSubjectMutation();
  const archiveMutation = useArchiveSubjectMutation();
  const deleteMutation = useDeleteSubjectMutation();

  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [deletingSubject, setDeletingSubject] = useState<Subject | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<SubjectFormValues>({
    resolver: zodResolver(subjectSchema),
    defaultValues: {
      name: '',
      color: DEFAULT_LECTURE_COLOR,
      instructor: '',
      description: '',
      isActive: true,
    },
  });

  const selectedColor = watch('color');

  const startEdit = (subject: Subject) => {
    setEditingSubject(subject);
    setFormError(null);
    reset({
      name: subject.name,
      color: subject.color,
      instructor: subject.instructor ?? '',
      description: subject.description ?? '',
      isActive: subject.is_active !== false,
    });
  };

  const cancelEdit = () => {
    setEditingSubject(null);
    setFormError(null);
    reset({
      name: '',
      color: DEFAULT_LECTURE_COLOR,
      instructor: '',
      description: '',
      isActive: true,
    });
  };

  const onSubmit = async (values: SubjectFormValues) => {
    setFormError(null);
    try {
      if (editingSubject) {
        await updateMutation.mutateAsync({ subjectId: editingSubject.id, values });
        toast.success('تم تحديث بيانات المادة بنجاح');
        cancelEdit();
      } else {
        await createMutation.mutateAsync(values);
        toast.success('تمت إضافة المادة بنجاح');
        cancelEdit();
      }
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : 'تعذّر حفظ المادة. يرجى المحاولة مجدداً.',
      );
    }
  };

  const handleToggleArchive = async (subject: Subject) => {
    const nextActive = subject.is_active === false;
    try {
      await archiveMutation.mutateAsync({ subjectId: subject.id, isActive: nextActive });
      toast.success(
        nextActive
          ? 'تمت استعادة المادة إلى المواد النشطة'
          : 'تمت أرشفة المادة مع الاحتفاظ بجميع محاضراتها',
      );
    } catch {
      toast.error('تعذّر تحديث حالة أرشفة المادة');
    }
  };

  const confirmDelete = async () => {
    if (!deletingSubject) return;
    try {
      await deleteMutation.mutateAsync(deletingSubject.id);
      if (editingSubject?.id === deletingSubject.id) cancelEdit();
      setDeletingSubject(null);
      toast.success('تم حذف المادة', 'جميع المحاضرات المرتبطة بها ما زالت محفوظة بأمان.');
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : 'تعذّر حذف المادة. يرجى المحاولة مجدداً.',
      );
    }
  };

  const activeList = subjects.filter((s) => s.is_active !== false);
  const archivedList = subjects.filter((s) => s.is_active === false);
  const displayed = showArchived ? archivedList : activeList;
  const isBusy = createMutation.isPending || updateMutation.isPending;

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title="إدارة المواد الدراسية"
        subtitle="نظّم موادك الدراسية، أرشف المنتهية منها دون فقدان المحاضرات، وحدد لوناً موحداً لكل مادة"
        size="lg"
      >
        <div className="space-y-6">
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            {formError && <Alert variant="error">{formError}</Alert>}

            <div className="grid gap-3.5 sm:grid-cols-2">
              <Input
                label={editingSubject ? 'تعديل اسم المادة *' : 'اسم المادة الجديدة *'}
                placeholder="مثال: هندسة البرمجيات"
                startIcon={<BookMarked className="h-4 w-4" />}
                error={errors.name?.message}
                {...register('name')}
              />

              <Input
                label="اسم المحاضر الافتراضي"
                placeholder="مثال: د. أحمد الشريف"
                startIcon={<User className="h-4 w-4" />}
                error={errors.instructor?.message}
                {...register('instructor')}
              />
            </div>

            <Input
              label="وصف مختصر (اختياري)"
              placeholder="مثال: كود المادة CS301 — الفصل الدراسي الأول"
              error={errors.description?.message}
              {...register('description')}
            />

            <div className="space-y-2">
              <span className="block text-sm font-semibold text-dark dark:text-white/90">
                لون المادة الموحّد في الجدول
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
                      onClick={() => setValue('color', option.hex, { shouldDirty: true })}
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

            <div className="flex items-center gap-2">
              <Button
                type="submit"
                variant="primary"
                size="sm"
                isLoading={isBusy}
                leftIcon={
                  editingSubject ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />
                }
              >
                {editingSubject ? 'حفظ التعديل' : 'إضافة المادة'}
              </Button>
              {editingSubject && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={cancelEdit}
                  leftIcon={<X className="h-4 w-4" />}
                >
                  إلغاء
                </Button>
              )}
            </div>
          </form>

          <div className="space-y-3 border-t border-primary/10 pt-4 dark:border-white/[0.07]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-xl border border-primary/15 bg-background p-1 dark:border-white/10 dark:bg-dark-bg">
                <button
                  type="button"
                  onClick={() => setShowArchived(false)}
                  className={cn(
                    'rounded-lg px-3 py-1 text-xs font-bold transition-colors',
                    !showArchived
                      ? 'bg-primary text-white'
                      : 'text-dark/65 dark:text-white/65',
                  )}
                >
                  المواد النشطة ({activeList.length})
                </button>
                <button
                  type="button"
                  onClick={() => setShowArchived(true)}
                  className={cn(
                    'rounded-lg px-3 py-1 text-xs font-bold transition-colors',
                    showArchived
                      ? 'bg-primary text-white'
                      : 'text-dark/65 dark:text-white/65',
                  )}
                >
                  المؤرشفة ({archivedList.length})
                </button>
              </div>
            </div>

            {isLoading ? (
              <p className="text-xs text-dark/60 dark:text-white/60">جاري تحميل المواد...</p>
            ) : displayed.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-primary/20 bg-background/60 p-4 text-center text-xs text-dark/60 dark:border-white/10 dark:bg-dark-bg/50 dark:text-white/60">
                {showArchived
                  ? 'لا توجد مواد مؤرشفة حالياً.'
                  : 'لم تُضف أي مواد نشطة بعد. أضف مادتك الأولى أعلاه.'}
              </p>
            ) : (
              <ul className="max-h-60 space-y-2 overflow-y-auto pl-1">
                {displayed.map((subject) => (
                  <li
                    key={subject.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-primary/10 bg-background/70 px-3.5 py-3 dark:border-white/[0.07] dark:bg-dark-elevated/50"
                  >
                    <div className="flex min-w-0 items-start gap-2.5">
                      <span
                        className="mt-1 h-3.5 w-3.5 shrink-0 rounded-full"
                        style={{ backgroundColor: subject.color }}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-bold text-dark dark:text-white">
                            {subject.name}
                          </span>
                          {subject.is_active === false && (
                            <Badge variant="neutral" className="px-2 py-0 text-[10px]">
                              مؤرشفة
                            </Badge>
                          )}
                        </div>
                        {(subject.instructor || subject.description) && (
                          <p className="truncate text-[11px] text-dark/55 dark:text-white/55">
                            {[subject.instructor, subject.description]
                              .filter(Boolean)
                              .join(' • ')}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEdit(subject)}
                        title="تعديل"
                        aria-label={`تعديل ${subject.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-dark/60 hover:bg-primary-50 hover:text-primary dark:text-white/60 dark:hover:bg-white/10"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={archiveMutation.isPending}
                        onClick={() => void handleToggleArchive(subject)}
                        title={subject.is_active === false ? 'استعادة' : 'أرشفة'}
                        aria-label={
                          subject.is_active === false
                            ? `استعادة ${subject.name}`
                            : `أرشفة ${subject.name}`
                        }
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-amber-600 hover:bg-amber-50 dark:text-accent dark:hover:bg-amber-500/15"
                      >
                        {subject.is_active === false ? (
                          <ArchiveRestore className="h-4 w-4" />
                        ) : (
                          <Archive className="h-4 w-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={deleteMutation.isPending}
                        onClick={() => setDeletingSubject(subject)}
                        title="حذف نهائي"
                        aria-label={`حذف ${subject.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deletingSubject)}
        onClose={() => setDeletingSubject(null)}
        title="تأكيد حذف المادة"
        description={`هل تريد حذف مادة «${deletingSubject?.name}»؟ لن يتم حذف أي محاضرات مرتبطة بها — ستبقى محفوظة في جدولك بدون ربطها بهذه المادة. يمكنك استخدام الأرشفة بدلاً من الحذف للحفاظ على التنظيم.`}
        confirmLabel="حذف المادة فقط"
        isLoading={deleteMutation.isPending}
        onConfirm={confirmDelete}
      />
    </>
  );
}
