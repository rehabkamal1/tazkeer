export interface ColorOption {
  hex: string;
  label: string;
}

export const DEFAULT_LECTURE_COLOR = '#7657E8';

export const LECTURE_COLOR_OPTIONS: ColorOption[] = [
  { hex: '#7657E8', label: 'بنفسجي تذكير' },
  { hex: '#A78BFA', label: 'لافندر ناعم' },
  { hex: '#FFC83D', label: 'ذهبي دافئ' },
  { hex: '#10B981', label: 'أخضر زمردي' },
  { hex: '#3B82F6', label: 'أزرق سماوي' },
  { hex: '#F43F5E', label: 'وردي مرجاني' },
  { hex: '#F97316', label: 'برتقالي حيوي' },
  { hex: '#14B8A6', label: 'تركواز هادئ' },
];

export function resolveLectureColor(
  lectureColor?: string | null,
  subjectColor?: string | null,
): string {
  const candidate = lectureColor || subjectColor || DEFAULT_LECTURE_COLOR;
  return /^#[0-9a-f]{6}$/i.test(candidate) ? candidate : DEFAULT_LECTURE_COLOR;
}
