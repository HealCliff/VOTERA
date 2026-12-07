import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/src/components/Button';
import { colors, fonts, spacing } from '@/src/theme';

type ErrorStateProps = {
  message: string;
  onRetry: () => void;
};

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <View style={styles.wrap} accessibilityLiveRegion="assertive">
      <Text style={styles.title}>Data gagal dimuat</Text>
      <Text style={styles.message}>{message}</Text>
      <Button title="Coba lagi" onPress={onRetry} variant="secondary" fullWidth={false} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.lg,
  },
  title: {
    fontFamily: fonts.semibold,
    fontSize: 16,
    lineHeight: 22,
    color: colors.text,
    textAlign: 'center',
  },
  message: {
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 19,
    color: colors.muted,
    textAlign: 'center',
    maxWidth: 300,
  },
});
