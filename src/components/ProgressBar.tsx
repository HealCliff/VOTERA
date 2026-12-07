import { StyleSheet, View } from 'react-native';

import { colors, radius } from '@/src/theme';

type ProgressBarProps = {
  value: number;
  height?: number;
  trackColor?: string;
  fillColor?: string;
  label?: string;
};

export function ProgressBar({
  value,
  height = 8,
  trackColor = colors.border,
  fillColor = colors.primary,
  label,
}: ProgressBarProps) {
  const clamped = Math.min(Math.max(value, 0), 100);
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: clamped }}
      style={[styles.track, { height, borderRadius: height / 2, backgroundColor: trackColor }]}
    >
      <View
        style={{
          width: `${clamped}%`,
          height: '100%',
          borderRadius: radius.pill,
          backgroundColor: fillColor,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: '100%',
    overflow: 'hidden',
  },
});
