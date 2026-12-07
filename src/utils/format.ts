const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

export function formatTime(iso: string | null | undefined): string {
  if (!iso) return '--';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '--';
  return `${pad2(date.getHours())}.${pad2(date.getMinutes())}`;
}

export function formatShortDateTime(iso: string | null | undefined): string {
  if (!iso) return '--';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '--';
  return `${date.getDate()} ${MONTHS_SHORT[date.getMonth()]}, ${formatTime(iso)}`;
}

export function formatLongDateTime(iso: string | null | undefined): string {
  if (!iso) return '--';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '--';
  return `${date.getDate()} ${MONTHS_SHORT[date.getMonth()]} ${date.getFullYear()}, ${formatTime(iso)}`;
}

export function initials(nama: string): string {
  const parts = nama
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function pad2(value: number): string {
  return value.toString().padStart(2, '0');
}

export function normalizeUid(value: string): string {
  return value.replace(/[\s-]/g, '').toUpperCase();
}

export function isValidUid(value: string): boolean {
  return /^[0-9A-F]{4,32}$/.test(normalizeUid(value));
}

export function percentage(value: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((value / total) * 100);
}

export function firstName(nama: string): string {
  return nama.trim().split(/\s+/)[0] ?? nama;
}
