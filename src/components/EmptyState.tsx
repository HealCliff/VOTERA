import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/src/components/Button';
import { colors, fonts, radius, spacing } from '@/src/theme';

type EmptyStateProps = {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  tone?: 'default' | 'compact';
};

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  tone = 'default',
}: EmptyStateProps) {
  return (
    <View style={[styles.wrap, tone === 'compact' && styles.compact]}>
      <View style={styles.art} accessibilityElementsHidden importantForAccessibility="no">
        <View style={styles.slot} />
        <View style={styles.line} />
        <View style={[styles.line, styles.lineShort]} />
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.description}>{description}</Text>
      {actionLabel && onAction ? (
        <Button title={actionLabel} onPress={onAction} variant="secondary" fullWidth={false} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.lg,
  },
  compact: {
    paddingVertical: spacing.xl,
  },
  art: {
    width: 64,
    height: 64,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    marginBottom: spacing.xs,
  },
  slot: {
    width: 26,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.borderStrong,
  },
  line: {
    width: 26,
    height: 2,
    borderRadius: 1,
    backgroundColor: colors.border,
  },
  lineShort: {
    width: 16,
  },
  title: {
    fontFamily: fonts.semibold,
    fontSize: 16,
    lineHeight: 22,
    color: colors.text,
    textAlign: 'center',
  },
  description: {
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 19,
    color: colors.muted,
    textAlign: 'center',
    maxWidth: 300,
  },
});
