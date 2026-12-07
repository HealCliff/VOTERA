import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { Avatar } from '@/src/components/Avatar';
import { Badge } from '@/src/components/Badge';
import { Brand } from '@/src/components/Brand';
import { Button } from '@/src/components/Button';
import { Card } from '@/src/components/Card';
import { Input } from '@/src/components/Input';
import { Notice } from '@/src/components/Notice';
import { Screen, ScreenScroll } from '@/src/components/Screen';
import {
  adminAccounts,
  demoAdminPins,
  getPinLockoutUntil,
  MAX_PIN_ATTEMPTS,
  verifyAdminPin,
} from '@/src/data/auth';
import { getActiveAdmin, signInAdmin } from '@/src/data/adminAuth';
import { startAdminSession } from '@/src/data/preferences';
import { isDemoMode } from '@/src/data/repository';
import { useSessionCountdown } from '@/src/hooks/useSessionCountdown';
import { colors, fonts, layout, radius, spacing, type } from '@/src/theme';

export default function PetugasScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ reason?: string | string[] }>();
  const reason = Array.isArray(params.reason) ? params.reason[0] : params.reason;
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const [selectedId, setSelectedId] = useState(adminAccounts[0]?.id ?? 'admin-1');
  const [pin, setPin] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [lockedUntil, setLockedUntil] = useState<number | null>(null);
  const lockoutRemainingMs = useSessionCountdown(lockedUntil ?? undefined);
  const isLocked = lockedUntil !== null && lockoutRemainingMs > 0;
  const lockoutSeconds = Math.max(0, Math.ceil(lockoutRemainingMs / 1000));

  useEffect(() => {
    let active = true;
    getActiveAdmin()
      .then((session) => {
        if (active && session) {
          router.replace('/dashboard');
          return;
        }
        if (!isDemoMode) return;
        return getPinLockoutUntil().then((until) => {
          if (active && until) setLockedUntil(until);
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    if (lockedUntil !== null && lockoutRemainingMs === 0) {
      setLockedUntil(null);
      setError(null);
    }
  }, [lockedUntil, lockoutRemainingMs]);

  async function handleSubmit() {
    if (submitting) return;
    if (isDemoMode && isLocked) return;
    setSubmitting(true);
    setError(null);
    try {
      if (isDemoMode) {
        const result = await verifyAdminPin(selectedId, pin);
        if (!result.ok) {
          setError(result.message);
          if (result.lockedUntil) {
            setLockedUntil(result.lockedUntil);
            setPin('');
          }
          return;
        }
        await startAdminSession(result.account);
        router.replace('/dashboard');
        return;
      }

      const result = await signInAdmin(email, password);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      router.replace('/dashboard');
    } catch {
      setError(
        isDemoMode
          ? 'Mode petugas gagal dibuka. Coba lagi.'
          : 'Login petugas gagal. Periksa koneksi lalu coba lagi.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  const intro = (
    <View style={styles.hero}>
      <Text style={styles.eyebrow}>Mode petugas</Text>
      <Text accessibilityRole="header" style={styles.title}>
        Buka dashboard admin.
      </Text>
      <Text style={styles.lead}>
        Pemilih tidak perlu login. Mode ini hanya untuk petugas yang memantau kartu, kandidat, dan
        hasil pemilihan.
      </Text>
    </View>
  );

  const pinHint = demoAdminPins
    .map((item) => `${item.pin} (${item.nama.split(' ')[0]})`)
    .join(' atau ');

  const panels = (
    <>
      {reason === 'expired' ? (
        <Notice
          tone="warning"
          title="Sesi petugas berakhir"
          message={
            isDemoMode
              ? 'Mode petugas terkunci otomatis. Masukkan PIN lagi untuk melanjutkan.'
              : 'Sesi login berakhir. Masuk kembali dengan akun petugas untuk melanjutkan.'
          }
        />
      ) : null}
      {isDemoMode && isLocked ? (
        <Notice
          tone="danger"
          title="Percobaan PIN dibatasi"
          message={`Terlalu banyak percobaan PIN salah (${MAX_PIN_ATTEMPTS} kali). Tunggu ${lockoutSeconds} detik sebelum mencoba lagi.`}
          announce
        />
      ) : null}
      <Card style={styles.formCard}>
        {isDemoMode ? (
          <>
            <View
              accessibilityRole="radiogroup"
              accessibilityLabel="Akun petugas"
              style={styles.accountGroup}
            >
              <Text style={styles.accountLabel}>Akun petugas</Text>
              {adminAccounts.map((account) => {
                const active = account.id === selectedId;
                return (
                  <Pressable
                    key={account.id}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: active }}
                    accessibilityLabel={`Masuk sebagai ${account.nama}`}
                    onPress={() => {
                      setSelectedId(account.id);
                      if (error) setError(null);
                    }}
                    style={({ pressed }) => [
                      styles.accountRow,
                      active && styles.accountRowActive,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Avatar nama={account.nama} size={38} tone={active ? 'solid' : 'soft'} />
                    <View style={styles.accountBody}>
                      <Text style={styles.accountName}>{account.nama}</Text>
                      <Text style={styles.accountRole}>{account.peran}</Text>
                    </View>
                    <View style={[styles.accountRadio, active && styles.accountRadioActive]}>
                      {active ? <View style={styles.accountDot} /> : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>
            <Input
              label="PIN petugas"
              placeholder="4 sampai 8 angka"
              value={pin}
              onChangeText={(value) => {
                setPin(value.replace(/[^0-9]/g, ''));
                if (error) setError(null);
              }}
              error={isLocked ? `Tunggu ${lockoutSeconds} detik untuk mencoba lagi.` : error}
              hint={
                !error && !isLocked
                  ? `Maksimal ${MAX_PIN_ATTEMPTS} kali percobaan salah.`
                  : undefined
              }
              editable={!isLocked && !submitting}
              keyboardType="number-pad"
              secureTextEntry
              autoCorrect={false}
              maxLength={8}
              returnKeyType="done"
              onSubmitEditing={() => void handleSubmit()}
            />
          </>
        ) : (
          <>
            <Input
              label="Email petugas"
              placeholder="nama@kampus.ac.id"
              value={email}
              onChangeText={(value) => {
                setEmail(value);
                if (error) setError(null);
              }}
              editable={!submitting}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="emailAddress"
              returnKeyType="next"
            />
            <Input
              label="Sandi"
              placeholder="Sandi akun petugas"
              value={password}
              onChangeText={(value) => {
                setPassword(value);
                if (error) setError(null);
              }}
              editable={!submitting}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="password"
              returnKeyType="done"
              onSubmitEditing={() => void handleSubmit()}
              error={error}
            />
          </>
        )}
        <Button
          title={
            isDemoMode
              ? isLocked
                ? `Tunggu ${lockoutSeconds} detik`
                : 'Masuk mode petugas'
              : 'Masuk dashboard'
          }
          onPress={() => void handleSubmit()}
          loading={submitting}
          disabled={isDemoMode ? isLocked : !email.trim() || !password}
          accessibilityHint="Membuka dashboard admin setelah akun petugas terverifikasi"
        />
        <Button
          title="Kembali ke bilik"
          variant="secondary"
          onPress={() => router.replace('/scan')}
        />
      </Card>
      {isDemoMode ? (
        <Notice
          tone="info"
          title="PIN demo"
          message={`Gunakan ${pinHint} untuk demo. Di produksi, akun dan PIN diganti Supabase Auth.`}
        />
      ) : (
        <Notice
          tone="info"
          title="Akun petugas"
          message="Gunakan akun yang dibuat admin di Supabase Auth dan sudah punya profil petugas aktif."
        />
      )}
    </>
  );

  return (
    <Screen>
      <ScreenScroll contentStyle={wide ? styles.wideScroll : undefined}>
        <View style={styles.topRow}>
          <Brand size="md" />
          <Badge label="Admin" tone="neutral" />
        </View>

        {wide ? (
          <View style={styles.layoutWide}>
            <View style={styles.introWide}>{intro}</View>
            <View style={styles.panelWide}>{panels}</View>
          </View>
        ) : (
          <>
            {intro}
            {panels}
          </>
        )}
      </ScreenScroll>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wideScroll: {
    maxWidth: 960,
  },
  topRow: {
    minHeight: layout.tapTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingTop: spacing.sm,
  },
  layoutWide: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xxl,
    paddingTop: spacing.xl,
  },
  introWide: {
    flex: 1,
    gap: spacing.xl,
    minWidth: 0,
  },
  panelWide: {
    width: 400,
    gap: spacing.lg,
    paddingTop: spacing.xxl,
  },
  hero: {
    paddingTop: spacing.xxl,
    paddingBottom: spacing.xl,
    gap: spacing.md,
  },
  eyebrow: {
    ...type.label,
    color: colors.primaryDark,
  },
  title: {
    ...type.display,
    fontSize: 32,
    lineHeight: 38,
  },
  lead: {
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 23,
    color: colors.muted,
  },
  formCard: {
    gap: spacing.md,
  },
  accountGroup: {
    gap: spacing.sm,
  },
  accountLabel: {
    fontFamily: fonts.semibold,
    fontSize: 12,
    lineHeight: 17,
    color: colors.text,
  },
  accountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
  },
  accountRowActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  accountBody: {
    flex: 1,
    gap: 1,
  },
  accountName: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    lineHeight: 18,
    color: colors.text,
  },
  accountRole: {
    fontFamily: fonts.regular,
    fontSize: 11,
    lineHeight: 15,
    color: colors.muted,
  },
  accountRadio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountRadioActive: {
    borderColor: colors.primary,
  },
  accountDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: colors.primary,
  },
  pressed: {
    opacity: 0.8,
  },
});
