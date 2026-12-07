import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { getActiveAdminSession } from '@/src/data/preferences';
import { useSessionCountdown } from '@/src/hooks/useSessionCountdown';
import { colors, fonts, radius, spacing } from '@/src/theme';
import { pad2 } from '@/src/utils/format';

const WARNING_MS = 5 * 60 * 1000;
const URGENT_MS = 60 * 1000;

export function AdminSessionNotice() {
  const [expiresAt, setExpiresAt] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    getActiveAdminSession()
      .then((session) => {
        if (active) setExpiresAt(session?.expiresAt ?? null);
      })
      .catch(() => {
        if (active) setExpiresAt(null);
      });
    return () => {
      active = false;
    };
  }, []);

  const remaining = useSessionCountdown(expiresAt ?? undefined);
  if (!expiresAt || remaining > WARNING_MS) return null;

  const expired = remaining <= 0;
  const urgent = remaining <= URGENT_MS;
  const totalSeconds = Math.ceil(remaining / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const message = expired
    ? 'Sesi petugas berakhir. Mengalihkan ke layar PIN.'
    : `Sesi petugas berakhir dalam ${minutes}.${pad2(seconds)}. Keluar otomatis setelah waktu habis.`;

  return (
    <View
      accessible
      accessibilityLabel={
        expired
          ? 'Sesi petugas berakhir, mengalihkan ke layar PIN'
          : `Sesi petugas berakhir dalam ${minutes} menit ${seconds} detik`
      }
      style={[styles.notice, urgent ? styles.noticeUrgent : styles.noticeWarning]}
    >
      <Text style={[styles.text, urgent ? styles.textUrgent : styles.textWarning]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  notice: {
    marginTop: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderRadius: radius.sm,
  },
  noticeWarning: {
    borderColor: colors.warning,
    backgroundColor: colors.warningSoft,
  },
  noticeUrgent: {
    borderColor: colors.danger,
    backgroundColor: colors.dangerSoft,
  },
  text: {
    fontFamily: fonts.medium,
    fontSize: 12,
    lineHeight: 18,
    fontVariant: ['tabular-nums'],
  },
  textWarning: {
    color: colors.warningInk,
  },
  textUrgent: {
    color: colors.dangerInk,
  },
});
