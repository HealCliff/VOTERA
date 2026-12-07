import { StyleSheet, Text } from 'react-native';

import { colors, fonts } from '@/src/theme';

function pad(value: number): string {
  return value.toString().padStart(2, '0');
}

export function formatRemaining(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${pad(minutes)}:${pad(seconds)}`;
}

export function SessionTimer({
  remainingMs,
  label = 'Sesi',
  lowThresholdSeconds = 60,
}: {
  remainingMs: number;
  label?: string;
  lowThresholdSeconds?: number;
}) {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const low = totalSeconds <= lowThresholdSeconds;

  return (
    <Text
      accessibilityLabel={`${label} tersisa ${minutes} menit ${seconds} detik`}
      style={[styles.value, low && styles.low]}
    >
      {formatRemaining(remainingMs)}
    </Text>
  );
}

const styles = StyleSheet.create({
  value: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    lineHeight: 18,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  low: {
    color: colors.dangerInk,
  },
});
