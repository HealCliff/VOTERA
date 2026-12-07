import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { AppHeader } from '@/src/components/AppHeader';
import { Badge } from '@/src/components/Badge';
import { Button } from '@/src/components/Button';
import { Card } from '@/src/components/Card';
import { CardReaderArt } from '@/src/components/CardReaderArt';
import { EmptyState } from '@/src/components/EmptyState';
import { ErrorState } from '@/src/components/ErrorState';
import { Input } from '@/src/components/Input';
import { LoadingState } from '@/src/components/LoadingState';
import { Notice } from '@/src/components/Notice';
import { Screen, ScreenScroll } from '@/src/components/Screen';
import { clearVoteToken, getVoteToken, VOTE_TOKEN_TTL_MS } from '@/src/data/preferences';
import type { ReaderState } from '@/src/data/reader';
import { dataSource, repository } from '@/src/data/repository';
import { useCardReader } from '@/src/hooks/useCardReader';
import { useNetworkStatus } from '@/src/hooks/useNetworkStatus';
import { useStats, useVotingData } from '@/src/hooks/useVotingData';
import { colors, fonts, radius, spacing, type } from '@/src/theme';
import {
  electionStatusOf,
  electionStatusTitle,
  isVotingOpen,
} from '@/src/utils/election';

const readerBadges: Record<
  ReaderState,
  { label: string; tone: 'neutral' | 'success' | 'warning' | 'danger' }
> = {
  idle: { label: 'Reader siap', tone: 'success' },
  reading: { label: 'Membaca kartu', tone: 'warning' },
  accepted: { label: 'Kartu diterima', tone: 'success' },
  rejected: { label: 'Tap ditolak', tone: 'danger' },
  offline: { label: 'Reader terputus', tone: 'danger' },
};

const readerHints: Record<ReaderState, string> = {
  idle: 'Tempelkan kartu pemilih ke reader.',
  reading: 'Jangan lepaskan kartu sampai terbaca.',
  accepted: 'Token vote aktif. Membuka pilihan kandidat.',
  rejected: 'Coba lagi atau panggil petugas.',
  offline: 'Panggil petugas untuk menyambungkan reader.',
};

export default function ScanScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ reason?: string | string[] }>();
  const reason = Array.isArray(params.reason) ? params.reason[0] : params.reason;
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const { voters, election, loading, error, refresh } = useVotingData();
  const stats = useStats();
  const { online } = useNetworkStatus();
  const [checking, setChecking] = useState(true);
  const [demoOpen, setDemoOpen] = useState(false);
  const [simUid, setSimUid] = useState('A1B2C3D4');
  const redirectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const electionStatus = electionStatusOf(election);
  const votingOpen = isVotingOpen(election);
  const networkRequired = dataSource === 'supabase';
  const networkBlocked = networkRequired && !online;
  const unvoted = voters.filter((voter) => !voter.sudahVote);
  const usedCard = voters.find((voter) => voter.sudahVote) ?? null;

  const {
    deviceId,
    supportsSimulation,
    readerOnline,
    readerState,
    activity: status,
    reasonText,
    busy,
    tap,
    resetActivity,
    toggleSimulatedOffline,
  } = useCardReader({
    networkBlocked,
    onAccepted: () => {
      if (redirectTimer.current) clearTimeout(redirectTimer.current);
      redirectTimer.current = setTimeout(() => {
        router.push('/vote');
      }, 350);
    },
  });

  const readerOffline = !readerOnline;

  useEffect(() => {
    let active = true;
    getVoteToken()
      .then(async (token) => {
        if (!active) return;
        if (!token) {
          setChecking(false);
          return;
        }
        if (token.expiresAt <= Date.now()) {
          try {
            await repository.recordInvalidVote({
              tokenId: token.id,
              uid: token.uid,
              issuedAt: token.issuedAt,
              expiredAt: token.expiresAt,
              serverToken: token.serverToken,
            });
          } catch {
            // Pencatatan gagal tidak boleh menahan bilik.
          }
          await clearVoteToken();
          if (!active) return;
          setChecking(false);
          router.replace('/scan?reason=expired');
          return;
        }
        router.replace('/vote');
      })
      .catch(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    return () => {
      if (redirectTimer.current) clearTimeout(redirectTimer.current);
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      resetActivity();
      return () => {
        if (redirectTimer.current) {
          clearTimeout(redirectTimer.current);
          redirectTimer.current = null;
        }
      };
    }, [resetActivity]),
  );

  async function handleTapNext() {
    if (busy) return;
    if (dataSource === 'supabase') {
      await tap(simUid.trim());
      return;
    }
    const voter = unvoted[0];
    if (!voter) {
      await tap('');
      return;
    }
    await tap(voter.uid);
  }

  async function handleTapUsed() {
    if (busy || !usedCard) return;
    await tap(usedCard.uid);
  }

  async function handleTapUnknown() {
    if (busy) return;
    await tap('FFFFFFFF');
  }

  if (checking) {
    return (
      <Screen>
        <ScreenScroll>
          <LoadingState label="Menyiapkan bilik suara" />
        </ScreenScroll>
      </Screen>
    );
  }

  if (error && voters.length === 0) {
    return (
      <Screen>
        <ScreenScroll>
          <AppHeader eyebrow="Bilik suara" title="Data gagal dimuat" />
          <ErrorState message={error} onRetry={() => void refresh()} />
        </ScreenScroll>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScreenScroll contentStyle={wide ? styles.wideScroll : undefined}>
        <AppHeader
          eyebrow="Bilik suara"
          title="Tempelkan kartu."
          subtitle="Tidak perlu login. Satu kartu memberi satu token vote yang berlaku singkat."
        />

        <View style={[styles.content, wide && styles.contentWide]}>
          <View style={[styles.column, wide && styles.columnWide]}>
            <Card style={styles.readerCard}>
              <View style={styles.readerTop}>
                <Badge
                  label={readerBadges[readerState].label}
                  tone={readerBadges[readerState].tone}
                />
                <Text style={styles.deviceId}>{deviceId}</Text>
              </View>
              <CardReaderArt scale={wide ? 1.35 : 1} />
              <Text style={styles.readerHint}>{readerHints[readerState]}</Text>
            </Card>

            {networkBlocked ? (
              <Notice
                tone="danger"
                title="Tidak ada koneksi"
                message="Bilik tidak bisa memproses vote sampai jaringan pulih. Panggil petugas."
                announce
              />
            ) : null}

            {!networkRequired && !online ? (
              <Notice
                tone="warning"
                title="Mode demo tanpa jaringan"
                message="Data demo disimpan di perangkat, jadi alur vote tetap bisa dicoba."
              />
            ) : null}

            {reason === 'expired' ? (
              <Notice
                tone="warning"
                title="Token vote kedaluwarsa"
                message="Waktu 60 detik habis sebelum suara dikirim. Kesempatan vote kartu ini tercatat sebagai suara tidak sah. Panggil petugas jika perlu bantuan."
                announce
              />
            ) : null}

            {reason === 'done' ? (
              <Notice
                tone="success"
                title="Suara tercatat"
                message="Bilik sudah direset dan siap untuk pemilih berikutnya."
              />
            ) : null}

            {!votingOpen && election ? (
              <Notice
                tone={electionStatus === 'certified' ? 'info' : 'danger'}
                title={electionStatusTitle[electionStatus]}
                message={
                  electionStatus === 'certified'
                    ? 'Pemilihan selesai dan hasil resmi sudah disahkan. Buka statistik untuk melihat hasil akhir.'
                    : electionStatus === 'draft'
                      ? 'Petugas belum membuka pemilihan. Pemilih belum bisa memulai token baru.'
                      : 'Admin menonaktifkan voting sementara. Pemilih tidak bisa memulai token baru.'
                }
              />
            ) : null}

            {status === 'rejected' && reasonText ? (
              <Notice tone="danger" title="Tap tidak diterima" message={reasonText} announce />
            ) : null}

            {status === 'accepted' ? (
              <Notice
                tone="success"
                title="Kartu diterima"
                message="Token vote aktif selama 60 detik. Membuka pilihan kandidat."
                announce
              />
            ) : null}

            {!loading && stats.totalPemilih === 0 ? (
              <Notice
                tone="info"
                title="Belum ada pemilih"
                message="Belum ada kartu terdaftar. Tambahkan pemilih lewat mode petugas."
              />
            ) : !loading && stats.totalPemilih > 0 && stats.belumVote === 0 && votingOpen ? (
              <Notice
                tone="info"
                title="Semua kartu sudah memilih"
                message="Tidak ada kartu tersisa yang bisa memulai vote baru."
              />
            ) : null}
          </View>

          <View style={[styles.column, wide && styles.columnWide]}>
            <Card style={styles.tokenCard}>
              <Text style={styles.tokenLabel}>Token vote</Text>
              <Text style={styles.tokenValue}>60 detik</Text>
              <Text style={styles.tokenHint}>
                Token dibuat setelah kartu terbaca, bukan saat login. Layar ini tidak menampilkan
                nama, NIM, atau UID pemilih.
              </Text>
              <View style={styles.divider} />
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Kartu terdaftar</Text>
                <Text style={styles.summaryValue}>{stats.totalPemilih}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Sudah memilih</Text>
                <Text style={styles.summaryValue}>{stats.sudahVote}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Sisa kartu</Text>
                <Text style={styles.summaryValue}>{stats.belumVote}</Text>
              </View>
            </Card>

            <View style={styles.actions}>
              {supportsSimulation ? (
                <Button
                  title="Simulasikan tap kartu"
                  onPress={() => void handleTapNext()}
                  loading={busy}
                  disabled={
                    readerOffline ||
                    networkBlocked ||
                    !votingOpen ||
                    (dataSource === 'supabase' ? !simUid.trim() : unvoted.length === 0)
                  }
                  accessibilityHint="Membaca kartu berikutnya yang belum memilih"
                />
              ) : null}
              <Button
                title={electionStatus === 'certified' ? 'Lihat hasil akhir' : 'Lihat hasil sementara'}
                variant="secondary"
                onPress={() => router.push('/statistik')}
              />
              <Button
                title="Mode petugas"
                variant="ghost"
                onPress={() => router.push('/petugas')}
              />
            </View>

            {supportsSimulation ? (
              <>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={demoOpen ? 'Tutup kontrol demo' : 'Buka kontrol demo'}
                  accessibilityState={{ expanded: demoOpen }}
                  onPress={() => setDemoOpen((value) => !value)}
                  style={({ pressed }) => [styles.demoToggle, pressed && styles.pressed]}
                >
                  <View style={[styles.demoDot, readerOffline && styles.demoDotOffline]} />
                  <Text style={styles.demoText}>
                    Kontrol demo: {demoOpen ? 'tutup' : 'buka'}
                  </Text>
                </Pressable>

                {demoOpen ? (
                  <Card style={styles.demoCard}>
                    <Text style={styles.demoTitle}>Pengujian reader</Text>
                    <Text style={styles.demoHint}>
                      {dataSource === 'supabase'
                        ? 'Masukkan UID kartu terdaftar lalu tekan Simulasikan tap kartu. Request dikirim ke Edge Function card-tap.'
                        : 'Di perangkat asli, tap kartu dikirim oleh reader. Tombol di bawah hanya untuk demo dan QA.'}
                    </Text>
                    <View style={styles.demoActions}>
                      {dataSource === 'supabase' ? (
                        <Input
                          label="UID kartu"
                          placeholder="A1B2C3D4"
                          value={simUid}
                          onChangeText={(value) => setSimUid(value.toUpperCase())}
                          autoCapitalize="characters"
                          autoCorrect={false}
                          maxLength={32}
                          editable={!busy}
                        />
                      ) : (
                        <>
                          <Button
                            title="Tap kartu sudah dipakai"
                            variant="secondary"
                            size="sm"
                            onPress={() => void handleTapUsed()}
                            disabled={!usedCard || busy}
                          />
                          <Button
                            title="Tap kartu tak dikenal"
                            variant="secondary"
                            size="sm"
                            onPress={() => void handleTapUnknown()}
                            disabled={busy}
                          />
                          <Button
                            title={readerOffline ? 'Sambungkan reader' : 'Putuskan reader'}
                            variant="secondary"
                            size="sm"
                            onPress={toggleSimulatedOffline}
                          />
                        </>
                      )}
                    </View>
                  </Card>
                ) : null}
              </>
            ) : null}

            <Text style={styles.legal}>
              Token berlaku {VOTE_TOKEN_TTL_MS / 1000} detik dan hangus setelah suara dikirim.
            </Text>
          </View>
        </View>
      </ScreenScroll>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wideScroll: {
    maxWidth: 1040,
  },
  content: {
    gap: spacing.md,
    paddingTop: spacing.lg,
  },
  contentWide: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xl,
  },
  column: {
    minWidth: 0,
    gap: spacing.md,
  },
  columnWide: {
    flex: 1,
  },
  readerCard: {
    gap: spacing.sm,
  },
  readerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  deviceId: {
    fontFamily: fonts.semibold,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 0.8,
    color: colors.muted,
  },
  readerHint: {
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    color: colors.muted,
  },
  tokenCard: {
    gap: spacing.sm,
  },
  tokenLabel: {
    ...type.label,
    color: colors.muted,
  },
  tokenValue: {
    fontFamily: fonts.extrabold,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.8,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  tokenHint: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 18,
    color: colors.muted,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.xs,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  summaryLabel: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 17,
    color: colors.muted,
  },
  summaryValue: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    lineHeight: 18,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  actions: {
    gap: spacing.sm,
  },
  demoToggle: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
  },
  demoDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.accent,
  },
  demoDotOffline: {
    backgroundColor: colors.dangerInk,
  },
  demoText: {
    fontFamily: fonts.medium,
    fontSize: 11,
    lineHeight: 16,
    color: colors.muted,
  },
  demoCard: {
    gap: spacing.sm,
  },
  demoTitle: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    lineHeight: 18,
    color: colors.text,
  },
  demoHint: {
    fontFamily: fonts.regular,
    fontSize: 11,
    lineHeight: 16,
    color: colors.muted,
  },
  demoActions: {
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  legal: {
    fontFamily: fonts.regular,
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
    color: colors.muted,
  },
  pressed: {
    opacity: 0.7,
  },
});
