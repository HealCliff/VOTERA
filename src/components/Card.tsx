import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius, spacing } from '@/src/theme';

type CardTone = 'default' | 'primary' | 'success' | 'warning' | 'danger';

type CardProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  tone?: CardTone;
  padded?: boolean;
};

const tones: Record<CardTone, ViewStyle> = {
  default: { backgroundColor: colors.surface, borderColor: colors.border },
  primary: { backgroundColor: colors.primary, borderColor: colors.primary },
  success: { backgroundColor: colors.accentSoft, borderColor: '#A7F3D0' },
  warning: { backgroundColor: colors.warningSoft, borderColor: '#FDE68A' },
  danger: { backgroundColor: colors.dangerSoft, borderColor: '#FECACA' },
};

export function Card({ children, style, tone = 'default', padded = true }: CardProps) {
  return (
    <View style={[styles.card, tones[tone], padded && styles.padded, style]}>{children}</View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: radius.lg,
  },
  padded: {
    padding: spacing.lg,
  },
});
