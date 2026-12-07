import { StyleSheet, Text, View } from 'react-native';

import { colors, fonts, radius } from '@/src/theme';

export type BadgeTone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger';

type BadgeProps = {
  label: string;
  tone?: BadgeTone;
};

const toneStyles: Record<BadgeTone, { backgroundColor: string; color: string }> = {
  neutral: { backgroundColor: '#F1F5F9', color: '#475569' },
  primary: { backgroundColor: colors.primarySoft, color: colors.primaryDark },
  success: { backgroundColor: colors.accentSoft, color: colors.accentDark },
  warning: { backgroundColor: colors.warningSoft, color: colors.warningInk },
  danger: { backgroundColor: colors.dangerSoft, color: colors.dangerInk },
};

export function Badge({ label, tone = 'neutral' }: BadgeProps) {
  const palette = toneStyles[tone];
  return (
    <View style={[styles.badge, { backgroundColor: palette.backgroundColor }]}>
      <Text style={[styles.text, { color: palette.color }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.sm,
  },
  text: {
    fontFamily: fonts.semibold,
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 0.2,
  },
});
