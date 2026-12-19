export interface TimezoneOption {
  value: string;
  label: string;
}

export const DEFAULT_TIMEZONE = 'Africa/Cairo';

export const TIMEZONE_OPTIONS: TimezoneOption[] = [
  { value: 'Africa/Cairo', label: 'القاهرة (Africa/Cairo — UTC+2)' },
  { value: 'Asia/Riyadh', label: 'الرياض (Asia/Riyadh — UTC+3)' },
  { value: 'Asia/Dubai', label: 'دبي (Asia/Dubai — UTC+4)' },
  { value: 'Asia/Kuwait', label: 'الكويت (Asia/Kuwait — UTC+3)' },
  { value: 'Asia/Qatar', label: 'الدوحة (Asia/Qatar — UTC+3)' },
  { value: 'Asia/Amman', label: 'عمّان (Asia/Amman — UTC+3)' },
  { value: 'Asia/Beirut', label: 'بيروت (Asia/Beirut — UTC+2)' },
  { value: 'Asia/Baghdad', label: 'بغداد (Asia/Baghdad — UTC+3)' },
  { value: 'Africa/Casablanca', label: 'الدار البيضاء (Africa/Casablanca — UTC+1)' },
  { value: 'Africa/Tunis', label: 'تونس (Africa/Tunis — UTC+1)' },
  { value: 'Africa/Algiers', label: 'الجزائر (Africa/Algiers — UTC+1)' },
  { value: 'Africa/Tripoli', label: 'طرابلس (Africa/Tripoli — UTC+2)' },
  { value: 'Africa/Khartoum', label: 'الخرطوم (Africa/Khartoum — UTC+2)' },
  { value: 'Europe/Istanbul', label: 'إسطنبول (Europe/Istanbul — UTC+3)' },
  { value: 'Europe/London', label: 'لندن (Europe/London — UTC+0)' },
  { value: 'UTC', label: 'التوقيت العالمي (UTC)' },
];

export function getTimezoneLabel(value: string): string {
  const match = TIMEZONE_OPTIONS.find((item) => item.value === value);
  return match ? match.label : value;
}

export function getArabicTimeGreeting(date = new Date()): string {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return 'صباح الخير';
  if (hour >= 12 && hour < 17) return 'طاب يومك';
  if (hour >= 17 && hour < 21) return 'مساء الخير';
  return 'مساء النور';
}

export function formatArabicDate(dateStr?: string | null): string {
  if (!dateStr) return '—';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('ar-EG', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(date);
}
