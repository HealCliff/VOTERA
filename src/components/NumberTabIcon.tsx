import { StyleSheet, Text, View } from 'react-native';

import { colors, fonts, radius } from '@/src/theme';

type NumberTabIconProps = {
  value: string;
  focused: boolean;
};

export function NumberTabIcon({ value, focused }: NumberTabIconProps) {
  return (
    <View style={[styles.icon, focused && styles.iconActive]}>
      <Text style={[styles.text, focused && styles.textActive]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  icon: {
    width: 26,
    height: 24,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  text: {
    fontFamily: fonts.extrabold,
    fontSize: 10,
    lineHeight: 13,
    letterSpacing: 0.2,
    color: colors.muted,
    fontVariant: ['tabular-nums'],
  },
  textActive: {
    color: '#FFFFFF',
  },
});
