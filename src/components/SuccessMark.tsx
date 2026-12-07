import { StyleSheet, Text, View } from 'react-native';

import { colors, fonts } from '@/src/theme';

export function SuccessMark() {
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel="Vote berhasil disimpan"
      style={styles.outer}
    >
      <View style={styles.inner}>
        <Text style={styles.check}>{'✓'}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inner: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.accentDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  check: {
    fontFamily: fonts.bold,
    fontSize: 34,
    lineHeight: 40,
    color: '#FFFFFF',
  },
});
