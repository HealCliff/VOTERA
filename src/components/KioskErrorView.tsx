import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/src/components/Button';
import { clearVoteToken } from '@/src/data/preferences';
import { colors, fonts, spacing } from '@/src/theme';

type KioskErrorViewProps = {
  message?: string;
  onRetry: () => void | Promise<void>;
};

export function KioskErrorView({ message, onRetry }: KioskErrorViewProps) {
  const [reloading, setReloading] = useState(false);

  async function handleReload() {
    if (reloading) return;
    setReloading(true);
    try {
      await clearVoteToken();
    } catch {
      // Token yang gagal dihapus tetap ditimpa saat bilik dibuka kembali.
    }
    if (Platform.OS === 'web') {
      window.location.assign('/scan');
      return;
    }
    try {
      await onRetry();
    } finally {
      router.replace('/scan');
      setReloading(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.card}>
        <View style={styles.mark}>
          <Text style={styles.markText}>!</Text>
        </View>
        <Text accessibilityRole="header" style={styles.title}>
          Bilik perlu dimuat ulang
        </Text>
        <Text style={styles.message}>
          Layar berhenti karena gangguan teknis. Muat ulang bilik sebelum pemilih berikutnya. Token
          yang sedang aktif akan dibatalkan.
        </Text>
        {__DEV__ && message ? (
          <Text style={styles.detail} numberOfLines={3}>
            {message}
          </Text>
        ) : null}
        <View style={styles.action}>
          <Button
            title={reloading ? 'Memuat ulang' : 'Muat ulang bilik'}
            onPress={() => void handleReload()}
            loading={reloading}
            accessibilityHint="Membersihkan token vote dan kembali ke layar tap"
          />
        </View>
        <Text style={styles.hint}>Jika layar ini muncul lagi, panggil petugas.</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    padding: spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: 460,
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    backgroundColor: colors.surface,
  },
  mark: {
    width: 48,
    height: 48,
    marginBottom: spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  markText: {
    fontFamily: fonts.extrabold,
    fontSize: 22,
    lineHeight: 28,
    color: colors.dangerInk,
  },
  title: {
    fontFamily: fonts.extrabold,
    fontSize: 20,
    lineHeight: 27,
    textAlign: 'center',
    color: colors.text,
  },
  message: {
    maxWidth: 380,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
    color: colors.muted,
  },
  detail: {
    maxWidth: 380,
    fontFamily: fonts.medium,
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
    color: colors.dangerInk,
  },
  action: {
    alignSelf: 'stretch',
    marginTop: spacing.md,
  },
  hint: {
    fontFamily: fonts.regular,
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
    color: colors.muted,
  },
});
