import { assertSupabaseConfigured, supabase } from '@/lib/supabase/client';
import type { Subject, SubjectInsert, SubjectUpdate } from '@/types/database';
import { DEFAULT_LECTURE_COLOR } from '@/utils/colors';

export async function fetchSubjects(userId: string): Promise<Subject[]> {
  assertSupabaseConfigured();

  const { data, error } = await supabase
    .from('subjects')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    throw error;
  }

  return (data ?? []).map((item) => ({
    ...item,
    is_active: item.is_active ?? true,
  }));
}

export async function createSubject(
  userId: string,
  input: {
    name: string;
    color?: string;
    instructor?: string;
    description?: string;
    isActive?: boolean;
  },
): Promise<Subject> {
  assertSupabaseConfigured();

  const payload: SubjectInsert = {
    user_id: userId,
    name: input.name.trim(),
    color: input.color || DEFAULT_LECTURE_COLOR,
    instructor: input.instructor?.trim() || null,
    description: input.description?.trim() || null,
    is_active: input.isActive ?? true,
  };

  const { data, error } = await supabase
    .from('subjects')
    .insert(payload)
    .select('*')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new Error('توجد مادة بهذا الاسم بالفعل.');
    }
    throw error;
  }

  return data;
}

export async function updateSubject(
  userId: string,
  subjectId: string,
  updates: SubjectUpdate,
): Promise<Subject> {
  assertSupabaseConfigured();

  const { data, error } = await supabase
    .from('subjects')
    .update({
      ...(updates.name !== undefined ? { name: updates.name.trim() } : {}),
      ...(updates.color !== undefined ? { color: updates.color } : {}),
      ...(updates.instructor !== undefined
        ? { instructor: updates.instructor?.trim() || null }
        : {}),
      ...(updates.description !== undefined
        ? { description: updates.description?.trim() || null }
        : {}),
      ...(updates.is_active !== undefined ? { is_active: updates.is_active } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq('id', subjectId)
    .eq('user_id', userId)
    .select('*')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new Error('توجد مادة أخرى بهذا الاسم بالفعل.');
    }
    throw error;
  }

  return data;
}

export async function toggleSubjectArchive(
  userId: string,
  subjectId: string,
  isActive: boolean,
): Promise<Subject> {
  return updateSubject(userId, subjectId, { is_active: isActive });
}

export async function deleteSubject(userId: string, subjectId: string): Promise<void> {
  assertSupabaseConfigured();

  const { error } = await supabase
    .from('subjects')
    .delete()
    .eq('id', subjectId)
    .eq('user_id', userId);

  if (error) {
    throw error;
  }
}
