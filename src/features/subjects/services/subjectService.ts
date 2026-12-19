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

  return data ?? [];
}

export async function createSubject(
  userId: string,
  input: { name: string; color?: string },
): Promise<Subject> {
  assertSupabaseConfigured();

  const payload: SubjectInsert = {
    user_id: userId,
    name: input.name.trim(),
    color: input.color || DEFAULT_LECTURE_COLOR,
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
