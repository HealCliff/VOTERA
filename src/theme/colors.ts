export const colors = {
  primary: '#4F46E5',
  primaryDark: '#3730A3',
  primarySoft: '#EEF2FF',
  primaryMuted: '#A5B4FC',

  accent: '#10B981',
  accentDark: '#047857',
  accentSoft: '#ECFDF5',

  warning: '#F59E0B',
  warningSoft: '#FFFBEB',
  warningInk: '#92400E',

  danger: '#EF4444',
  dangerSoft: '#FEF2F2',
  dangerInk: '#B91C1C',

  background: '#F8FAFC',
  surface: '#FFFFFF',
  text: '#0F172A',
  muted: '#64748B',
  border: '#E2E8F0',
  borderStrong: '#CBD5E1',
  overlay: 'rgba(15, 23, 42, 0.45)',
} as const;

export type ColorName = keyof typeof colors;
