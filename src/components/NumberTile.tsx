import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, fonts, radius } from '@/src/theme';

type NumberTileProps = {
  value: number | string;
  size?: 'sm' | 'md' | 'lg';
  tone?: 'outline' | 'solid' | 'muted';
  style?: StyleProp<ViewStyle>;
};

const dimensions = {
  sm: { size: 30, font: 12 },
  md: { size: 40, font: 15 },
  lg: { size: 52, font: 20 },
};

export function NumberTile({ value, size = 'md', tone = 'outline', style }: NumberTileProps) {
  const dimension = dimensions[size];
  const solid = tone === 'solid';
  const muted = tone === 'muted';

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={[
        styles.tile,
        {
          width: dimension.size,
          height: dimension.size,
          borderRadius: radius.sm,
          backgroundColor: solid ? colors.primary : muted ? colors.background : colors.surface,
          borderColor: solid ? colors.primary : muted ? colors.border : colors.borderStrong,
        },
        style,
      ]}
    >
      <Text
        style={[
          styles.text,
          {
            fontSize: dimension.font,
            lineHeight: dimension.font + 4,
            color: solid ? '#FFFFFF' : muted ? colors.muted : colors.text,
          },
        ]}
      >
        {typeof value === 'number' ? value.toString().padStart(2, '0') : value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  text: {
    fontFamily: fonts.extrabold,
    letterSpacing: -0.2,
    fontVariant: ['tabular-nums'],
  },
});
