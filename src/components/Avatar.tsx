import {
  Image,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { colors, fonts, radius } from '@/src/theme';
import { initials } from '@/src/utils/format';

type AvatarProps = {
  nama: string;
  fotoUrl?: string | null;
  size?: number;
  tone?: 'soft' | 'solid';
  style?: StyleProp<ViewStyle>;
};

export function Avatar({ nama, fotoUrl, size = 44, tone = 'soft', style }: AvatarProps) {
  const solid = tone === 'solid';
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          borderRadius: radius.md,
          backgroundColor: solid ? colors.primary : colors.primarySoft,
        },
        style,
      ]}
    >
      {fotoUrl ? (
        <Image
          source={{ uri: fotoUrl }}
          resizeMode="cover"
          style={{ width: size, height: size, borderRadius: radius.md }}
        />
      ) : (
        <Text
          style={[
            styles.text,
            {
              fontSize: size * 0.34,
              lineHeight: size * 0.42,
              color: solid ? '#FFFFFF' : colors.primaryDark,
            },
          ]}
        >
          {initials(nama)}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  text: {
    fontFamily: fonts.bold,
    letterSpacing: 0.4,
  },
});
