import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, fonts, radius } from '@/src/theme';

type StatTileProps = {
  label: string;
  value: string | number;
  hint?: string;
  tone?: 'default' | 'primary' | 'success' | 'warning';
  style?: StyleProp<ViewStyle>;
};

const tones = {
  default: { backgroundColor: colors.surface, borderColor: colors.border, value: colors.text, label: colors.muted },
  primary: {
    backgroundColor: colors.primarySoft,
    borderColor: '#C7D2FE',
    value: colors.primaryDark,
    label: colors.primaryDark,
  },
  success: {
    backgroundColor: colors.accentSoft,
    borderColor: '#A7F3D0',
    value: colors.accentDark,
    label: colors.accentDark,
  },
  warning: {
    backgroundColor: colors.warningSoft,
    borderColor: '#FDE68A',
    value: colors.warningInk,
    label: colors.warningInk,
  },
};

export function StatTile({ label, value, hint, tone = 'default', style }: StatTileProps) {
  const palette = tones[tone];
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}${hint ? `, ${hint}` : ''}`}
      style={[
        styles.tile,
        { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
        style,
      ]}
    >
      <Text style={[styles.label, { color: palette.label }]} numberOfLines={2}>
        {label}
      </Text>
      <Text style={[styles.value, { color: palette.value }]} numberOfLines={1}>
        {value}
      </Text>
      {hint ? (
        <Text style={[styles.hint, { color: palette.label }]} numberOfLines={2}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    minWidth: 100,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: 12,
    gap: 4,
  },
  label: {
    fontFamily: fonts.semibold,
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  value: {
    fontFamily: fonts.extrabold,
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
  },
  hint: {
    fontFamily: fonts.medium,
    fontSize: 11,
    lineHeight: 15,
  },
});
