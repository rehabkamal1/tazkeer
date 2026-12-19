import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { BookMarked, Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import {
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
  const deleteMutation = useDeleteSubjectMutation();

  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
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
    },
  });

  const selectedColor = watch('color');

  const startEdit = (subject: Subject) => {
    setEditingSubject(subject);
    setFormError(null);
    reset({ name: subject.name, color: subject.color });
  };

  const cancelEdit = () => {
    setEditingSubject(null);
    setFormError(null);
    reset({ name: '', color: DEFAULT_LECTURE_COLOR });
  };

  const onSubmit = async (values: SubjectFormValues) => {
    setFormError(null);
    try {
      if (editingSubject) {
        await updateMutation.mutateAsync({ subjectId: editingSubject.id, values });
        toast.success('تم تحديث المادة بنجاح');
        cancelEdit();
      } else {
        await createMutation.mutateAsync(values);
        toast.success('تم إضافة المادة بنجاح');
        reset({ name: '', color: DEFAULT_LECTURE_COLOR });
      }
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : 'تعذّر حفظ المادة. يرجى المحاولة مجدداً.',
      );
    }
  };

  const handleDelete = async (subject: Subject) => {
    setFormError(null);
    try {
      await deleteMutation.mutateAsync(subject.id);
      if (editingSubject?.id === subject.id) {
        cancelEdit();
      }
      toast.success('تم حذف المادة', 'ستبقى المحاضرات المرتبطة بها محفوظة دون حذف.');
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : 'تعذّر حذف المادة. يرجى المحاولة مجدداً.',
      );
    }
  };

  const isBusy = createMutation.isPending || updateMutation.isPending;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="إدارة المواد الدراسية"
      subtitle="نظّم محاضراتك حسب المادة واختر لوناً مميزاً لكل مادة"
      size="md"
    >
      <div className="space-y-6">
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          {formError && <Alert variant="error">{formError}</Alert>}

          <Input
            label={editingSubject ? 'تعديل اسم المادة' : 'اسم المادة الجديدة'}
            placeholder="مثال: هندسة البرمجيات، قواعد البيانات..."
            startIcon={<BookMarked className="h-4 w-4" />}
            error={errors.name?.message}
            {...register('name')}
          />

          <div className="space-y-2">
            <span className="block text-sm font-semibold text-dark dark:text-white/90">
              لون المادة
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
                      'flex h-8 w-8 items-center justify-center rounded-full border-2 transition-transform hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50',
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
              leftIcon={editingSubject ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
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
                إلغاء التعديل
              </Button>
            )}
          </div>
        </form>

        <div className="border-t border-primary/10 pt-4 dark:border-dark-border">
          <h3 className="mb-3 text-sm font-bold text-dark dark:text-white">
            المواد الحالية ({subjects.length})
          </h3>

          {isLoading ? (
            <p className="text-xs text-dark/60 dark:text-white/60">جاري تحميل المواد...</p>
          ) : subjects.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-primary/20 bg-background/60 p-4 text-center text-xs text-dark/60 dark:border-dark-border dark:bg-dark-bg/50 dark:text-white/60">
              لم تُضف أي مواد بعد. أضف مادتك الأولى من النموذج أعلاه.
            </p>
          ) : (
            <ul className="space-y-2 max-h-60 overflow-y-auto pl-1">
              {subjects.map((subject) => (
                <li
                  key={subject.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-primary/10 bg-background/70 px-3.5 py-2.5 dark:border-dark-border dark:bg-dark-elevated/50"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="h-3.5 w-3.5 shrink-0 rounded-full"
                      style={{ backgroundColor: subject.color }}
                    />
                    <span className="truncate text-sm font-bold text-dark dark:text-white">
                      {subject.name}
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => startEdit(subject)}
                      aria-label={`تعديل ${subject.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-dark/60 hover:bg-primary-50 hover:text-primary dark:text-white/60 dark:hover:bg-dark-elevated dark:hover:text-secondary"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={deleteMutation.isPending}
                      onClick={() => void handleDelete(subject)}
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
  );
}
