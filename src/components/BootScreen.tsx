import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native';

import { colors, spacing } from '@/src/theme';

type BootScreenProps = {
  label?: string;
};

/**
 * Loading screen saat aplikasi dibuka. Sengaja tidak memakai font kustom
 * karena komponen ini tampil sebelum font selesai dimuat.
 */
export function BootScreen({ label = 'Menyiapkan bilik suara' }: BootScreenProps) {
  return (
    <View style={styles.container} accessible accessibilityLabel={label}>
      <Image
        source={require('@/assets/votera-logo.png')}
        style={styles.logo}
        resizeMode="contain"
        accessibilityIgnoresInvertColors
      />
      <ActivityIndicator size="small" color={colors.primary} />
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.xl,
    backgroundColor: colors.background,
  },
  logo: {
    width: 220,
    aspectRatio: 904 / 565,
    marginBottom: spacing.sm,
  },
  label: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
    color: colors.muted,
    textAlign: 'center',
  },
});
