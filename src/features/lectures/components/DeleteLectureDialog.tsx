import { useState } from 'react';
import { AlertTriangle, Repeat, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useDeleteLectureMutation } from '@/features/lectures/hooks/useLectures';
import { useToast } from '@/hooks/useToast';
import type { LectureWithSubject } from '@/types/database';

interface DeleteLectureDialogProps {
  lecture: LectureWithSubject | null;
  onClose: () => void;
}

export function DeleteLectureDialog({ lecture, onClose }: DeleteLectureDialogProps) {
  const toast = useToast();
  const deleteMutation = useDeleteLectureMutation();
  const [activeMode, setActiveMode] = useState<'single' | 'series' | null>(null);

  if (!lecture) return null;

  const isRecurring = Boolean(lecture.recurrence_group_id);

  const handleDelete = async (mode: 'single' | 'series') => {
    setActiveMode(mode);
    try {
      await deleteMutation.mutateAsync({
        lectureId: lecture.id,
        recurrenceGroupId: lecture.recurrence_group_id,
        mode,
      });
      toast.success(
        mode === 'series'
          ? 'تم حذف سلسلة المحاضرات بالكامل'
          : 'تم حذف المحاضرة بنجاح',
      );
      onClose();
    } catch {
      toast.error('تعذّر حذف المحاضرة. يرجى المحاولة مجدداً.');
    } finally {
      setActiveMode(null);
    }
  };

  return (
    <Modal
      isOpen={Boolean(lecture)}
      onClose={onClose}
      title={isRecurring ? 'حذف محاضرة متكررة' : 'تأكيد حذف المحاضرة'}
      size="sm"
    >
      <div className="space-y-5">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-1 text-sm">
            <p className="font-bold text-dark dark:text-white">{lecture.title}</p>
            <p className="leading-relaxed text-dark/70 dark:text-white/70">
              {isRecurring
                ? 'هذه المحاضرة جزء من سلسلة متكررة. اختر ما إذا كنت تريد حذف هذا الموعد فقط أم حذف السلسلة بالكامل.'
                : 'هل أنت متأكد من حذف هذه المحاضرة؟ لا يمكن التراجع عن هذا الإجراء.'}
            </p>
          </div>
        </div>

        {isRecurring ? (
          <div className="space-y-2.5 pt-1">
            <Button
              type="button"
              variant="outline"
              fullWidth
              isLoading={deleteMutation.isPending && activeMode === 'single'}
              disabled={deleteMutation.isPending}
              onClick={() => void handleDelete('single')}
              leftIcon={<Trash2 className="h-4 w-4 text-rose-600" />}
              className="border-rose-200 text-rose-600 hover:bg-rose-50 dark:border-rose-500/30 dark:text-rose-300 dark:hover:bg-rose-950/40"
            >
              حذف هذه المحاضرة فقط
            </Button>

            <Button
              type="button"
              variant="danger"
              fullWidth
              isLoading={deleteMutation.isPending && activeMode === 'series'}
              disabled={deleteMutation.isPending}
              onClick={() => void handleDelete('series')}
              leftIcon={<Repeat className="h-4 w-4" />}
            >
              حذف السلسلة بالكامل
            </Button>

            <Button
              type="button"
              variant="ghost"
              fullWidth
              disabled={deleteMutation.isPending}
              onClick={onClose}
            >
              إلغاء
            </Button>
          </div>
        ) : (
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={deleteMutation.isPending}
              onClick={onClose}
            >
              إلغاء
            </Button>
            <Button
              type="button"
              variant="danger"
              isLoading={deleteMutation.isPending}
              onClick={() => void handleDelete('single')}
              leftIcon={<Trash2 className="h-4 w-4" />}
            >
              حذف المحاضرة
            </Button>
          </div>
        )}
      </div>
    </Modal>
  );
}
