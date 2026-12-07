import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppHeader } from '@/src/components/AppHeader';
import { Avatar } from '@/src/components/Avatar';
import { Button } from '@/src/components/Button';
import { Card } from '@/src/components/Card';
import { ConfirmModal } from '@/src/components/ConfirmModal';
import { EmptyState } from '@/src/components/EmptyState';
import { ErrorState } from '@/src/components/ErrorState';
import { LoadingState } from '@/src/components/LoadingState';
import { Notice } from '@/src/components/Notice';
import { NumberTile } from '@/src/components/NumberTile';
import { ContentWidth, Screen, ScreenScroll } from '@/src/components/Screen';
import { SectionHeader } from '@/src/components/SectionHeader';
import { SessionTimer } from '@/src/components/SessionTimer';
import { SuccessMark } from '@/src/components/SuccessMark';
import { clearVoteToken, getVoteToken, type VoteToken } from '@/src/data/preferences';
import { dataSource, repository } from '@/src/data/repository';
import type { Candidate } from '@/src/data/types';
import { useNetworkStatus } from '@/src/hooks/useNetworkStatus';
import { useSessionCountdown } from '@/src/hooks/useSessionCountdown';
import { useVotingData } from '@/src/hooks/useVotingData';
import { colors, fonts, radius, spacing, type } from '@/src/theme';
import {
  electionBlockedMessage,
  electionStatusLabel,
  electionStatusOf,
  electionStatusTitle,
  isVotingOpen,
} from '@/src/utils/election';
import { pad2 } from '@/src/utils/format';

const RESET_SECONDS = 15;

export default function VoteScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const wide = width >= 900;
  const { candidates, election, loading, error, refresh } = useVotingData();
  const { online } = useNetworkStatus();
  const [token, setToken] = useState<VoteToken | null>(null);
  const [checking, setChecking] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [voteError, setVoteError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [resetIn, setResetIn] = useState(RESET_SECONDS);
  const finishedRef = useRef(false);
  const submittingRef = useRef(false);
  const remaining = useSessionCountdown(token?.expiresAt);
  const networkRequired = dataSource === 'supabase';
  const networkBlocked = networkRequired && !online;

  const selectedCandidate = candidates.find((item) => item.id === selectedId) ?? null;

  useEffect(() => {
    let active = true;
    getVoteToken()
      .then(async (value) => {
        if (!active) return;
        if (!value) {
          router.replace('/scan?reason=expired');
          return;
        }
        if (value.expiresAt <= Date.now()) {
          try {
            await repository.recordInvalidVote({
              tokenId: value.id,
              uid: value.uid,
              issuedAt: value.issuedAt,
              expiredAt: value.expiresAt,
              serverToken: value.serverToken,
            });
          } catch {
            // Pencatatan gagal tidak boleh menahan bilik.
          }
          await clearVoteToken();
          if (!active) return;
          router.replace('/scan?reason=expired');
          return;
        }
        setToken(value);
        setChecking(false);
      })
      .catch(() => {
        if (active) router.replace('/scan?reason=expired');
      });
    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    if (!success) return;
    setResetIn(RESET_SECONDS);
    const timer = setInterval(() => {
      setResetIn((value) => Math.max(0, value - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [success]);

  useEffect(() => {
    if (success && resetIn === 0) void finish('done');
  }, [success, resetIn]);

  useEffect(() => {
    if (checking || !token || success) return;
    if (remaining > 0) return;
    void finish('expired');
  }, [checking, token, success, remaining]);

  async function finish(reason: 'done' | 'expired') {
    if (finishedRef.current) return;
    if (reason === 'expired' && submittingRef.current) return;
    finishedRef.current = true;
    if (reason === 'expired' && token) {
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
    }
    await clearVoteToken();
    router.replace(reason === 'expired' ? '/scan?reason=expired' : '/scan?reason=done');
  }

  async function cancel() {
    if (finishedRef.current) return;
    finishedRef.current = true;
    await clearVoteToken();
    router.replace('/scan');
  }

  async function handleConfirmVote() {
    if (!token || !selectedCandidate || submitting || finishedRef.current) return;
    if (networkBlocked) {
      setConfirmVisible(false);
      setVoteError('Tidak ada koneksi internet. Sambungkan kembali lalu coba lagi.');
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    setVoteError(null);
    let recorded = false;
    try {
      const result = await repository.castVote(
        token.uid,
        selectedCandidate.id,
        token.serverToken,
      );
      setConfirmVisible(false);
      if (result.ok) {
        recorded = true;
        setSuccess(true);
        await clearVoteToken();
      } else {
        setVoteError(result.message);
      }
    } catch (voteFailure) {
      setConfirmVisible(false);
      setVoteError(
        voteFailure instanceof Error
          ? voteFailure.message
          : 'Vote gagal dikirim. Coba lagi atau panggil petugas.',
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
      if (!recorded && !finishedRef.current && token.expiresAt <= Date.now()) {
        void finish('expired');
      }
    }
  }

  if (checking) {
    return (
      <Screen>
        <ScreenScroll>
          <LoadingState label="Memeriksa token vote" />
        </ScreenScroll>
      </Screen>
    );
  }

  if (loading && candidates.length === 0) {
    return (
      <Screen>
        <ScreenScroll>
          <AppHeader eyebrow="Memuat" title="Menyiapkan pilihan" />
          <LoadingState label="Membaca daftar kandidat" />
        </ScreenScroll>
      </Screen>
    );
  }

  if (error && candidates.length === 0) {
    return (
      <Screen>
        <ScreenScroll>
          <AppHeader eyebrow="Gagal" title="Data gagal dimuat" />
          <ErrorState message={error} onRetry={() => void refresh()} />
        </ScreenScroll>
      </Screen>
    );
  }

  if (!token) {
    return (
      <Screen>
        <ScreenScroll>
          <LoadingState label="Mengembalikan ke layar tap" />
        </ScreenScroll>
      </Screen>
    );
  }

  if (success) {
    return (
      <Screen>
        <ScreenScroll contentStyle={styles.successContent}>
          <AppHeader
            eyebrow="Selesai"
            title="Suara tercatat."
            subtitle="Terima kasih. Bilik akan kembali ke layar tap otomatis."
          />
          <View style={styles.successMarkWrap}>
            <SuccessMark />
          </View>
          <Card style={styles.successCard}>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Status</Text>
              <Text style={styles.detailValue}>Suara diterima</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Token</Text>
              <Text style={styles.detailValue}>Hangus setelah dipakai</Text>
            </View>
          </Card>
          <Notice
            tone="info"
            title="Pilihan tidak ditampilkan"
            message="Layar ini tidak menampilkan kandidat yang dipilih. Satu kartu hanya bisa dipakai sekali."
          />
          <Text style={styles.resetText} accessibilityLiveRegion="polite">
            Kembali ke layar tap dalam {resetIn} detik.
          </Text>
          <View style={styles.actions}>
            <Button title="Selesai sekarang" onPress={() => void finish('done')} />
          </View>
        </ScreenScroll>
      </Screen>
    );
  }

  if (!isVotingOpen(election)) {
    const status = electionStatusOf(election);
    return (
      <Screen>
        <ScreenScroll>
          <AppHeader
            eyebrow={electionStatusLabel[status]}
            title={electionStatusTitle[status]}
            subtitle={electionBlockedMessage[status === 'open' ? 'closed' : status]}
          />
          <Notice
            tone={status === 'certified' ? 'info' : 'danger'}
            title="Vote tidak bisa dikirim"
            message={
              status === 'certified'
                ? 'Pemilihan sudah berakhir dan hasil telah disahkan. Kembali ke bilik untuk melihat hasil akhir.'
                : 'Kembali ke layar tap sekarang supaya token tidak hangus. Tap ulang kartu setelah pemilihan dibuka.'
            }
          />
          <View style={styles.actions}>
            <Button title="Kembali ke layar tap" onPress={() => void cancel()} />
          </View>
        </ScreenScroll>
      </Screen>
    );
  }

  return (
    <Screen>
      <ContentWidth style={[styles.voteRoot, wide && styles.wideList]}>
        <FlatList
          data={candidates}
          keyExtractor={(item) => item.id}
          style={styles.list}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            <View style={styles.header}>
              <AppHeader
                onBack={() => void cancel()}
                backLabel="Batalkan token"
                eyebrow="Token vote aktif"
                title="Pilih satu kandidat."
                subtitle="Suara tidak bisa diubah setelah dikirim. Token berakhir otomatis dalam 60 detik."
              />

              <Card style={styles.tokenCard}>
                <View style={styles.tokenRow}>
                  <View style={styles.tokenBody}>
                    <Text style={styles.tokenLabel}>Sisa waktu token</Text>
                    <Text style={styles.tokenHint}>
                      Identitas pemilih tidak ditampilkan di layar ini.
                    </Text>
                  </View>
                  <SessionTimer remainingMs={remaining} label="Token" lowThresholdSeconds={15} />
                </View>
              </Card>

              {networkBlocked ? (
                <Notice
                  tone="danger"
                  title="Koneksi terputus"
                  message="Vote tidak bisa dikirim sampai jaringan pulih. Token tetap berjalan, jadi segera hubungi petugas."
                  announce
                />
              ) : null}

              <SectionHeader
                title="Daftar kandidat"
                caption="Pilih tepat satu. Suara tidak bisa diubah setelah dikirim."
              />
            </View>
          }
          renderItem={({ item }) => {
            const checked = item.id === selectedId;
            return (
              <CandidateRow
                candidate={item}
                checked={checked}
                onPress={() => setSelectedId(item.id)}
              />
            );
          }}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListEmptyComponent={
            <EmptyState
              title="Belum ada kandidat"
              description="Admin belum menambahkan kandidat untuk pemilihan ini."
              actionLabel="Kembali ke layar tap"
              onAction={() => void cancel()}
            />
          }
          ListFooterComponent={<View style={styles.listFooter} />}
        />

        <View
          style={[
            styles.footer,
            { paddingBottom: Math.max(spacing.md, insets.bottom + spacing.sm) },
          ]}
        >
          {voteError ? (
            <Text style={styles.footerError} accessibilityLiveRegion="assertive">
              {voteError}
            </Text>
          ) : null}
          <View style={styles.footerInfo}>
            <Text style={styles.footerValue} numberOfLines={1}>
              {selectedCandidate
                ? `Pilihan: ${pad2(selectedCandidate.nomorUrut)} ${'·'} ${selectedCandidate.nama}`
                : 'Pilih satu kandidat di atas.'}
            </Text>
          </View>
          <Button
            title="Kirim Vote"
            onPress={() => {
              if (!networkBlocked) setConfirmVisible(true);
            }}
            disabled={!selectedCandidate || networkBlocked}
            accessibilityHint="Membuka konfirmasi sebelum vote dikirim"
          />
        </View>
      </ContentWidth>

      <ConfirmModal
        visible={confirmVisible}
        title="Kirim vote?"
        message={
          selectedCandidate
            ? `Yakin memilih ${selectedCandidate.nama}? Suara tidak bisa diubah setelah dikirim.`
            : ''
        }
        confirmLabel="Ya, kirim vote"
        cancelLabel="Batal"
        loading={submitting}
        onConfirm={() => void handleConfirmVote()}
        onCancel={() => {
          if (!submitting) setConfirmVisible(false);
        }}
      />
    </Screen>
  );
}

function CandidateRow({
  candidate,
  checked,
  onPress,
}: {
  candidate: Candidate;
  checked: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked }}
      accessibilityLabel={`Nomor ${candidate.nomorUrut}, ${candidate.nama}. ${candidate.visi}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.candidateRow,
        checked && styles.candidateRowChecked,
        pressed && styles.pressed,
      ]}
    >
      <NumberTile value={candidate.nomorUrut} size="sm" tone={checked ? 'solid' : 'outline'} />
      <Avatar
        nama={candidate.nama}
        fotoUrl={candidate.fotoUrl}
        size={44}
        tone={checked ? 'solid' : 'soft'}
      />
      <View style={styles.candidateBody}>
        <Text style={styles.candidateName} numberOfLines={1}>
          {candidate.nama}
        </Text>
        <Text style={styles.candidateVisi} numberOfLines={3}>
          {candidate.visi}
        </Text>
      </View>
      <View style={[styles.radio, checked && styles.radioChecked]}>
        {checked ? <View style={styles.radioDot} /> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  voteRoot: {
    paddingBottom: 0,
  },
  wideList: {
    maxWidth: 860,
  },
  list: {
    flex: 1,
    minHeight: 0,
  },
  listContent: {
    paddingBottom: 8,
  },
  header: {
    gap: spacing.lg,
    paddingBottom: spacing.lg,
  },
  tokenCard: {
    padding: spacing.md,
  },
  tokenRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  tokenBody: {
    flex: 1,
    gap: 2,
  },
  tokenLabel: {
    ...type.label,
    color: colors.muted,
  },
  tokenHint: {
    fontFamily: fonts.regular,
    fontSize: 11,
    lineHeight: 16,
    color: colors.muted,
  },
  candidateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  candidateRowChecked: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  pressed: {
    opacity: 0.8,
  },
  candidateBody: {
    flex: 1,
    gap: 3,
  },
  candidateName: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    lineHeight: 19,
    color: colors.text,
  },
  candidateVisi: {
    fontFamily: fonts.regular,
    fontSize: 11,
    lineHeight: 16,
    color: colors.muted,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioChecked: {
    borderColor: colors.primary,
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
  },
  separator: {
    height: spacing.sm,
  },
  listFooter: {
    height: spacing.md,
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    gap: 6,
  },
  footerInfo: {
    gap: 0,
  },
  footerValue: {
    fontFamily: fonts.medium,
    fontSize: 12,
    lineHeight: 17,
    color: colors.muted,
  },
  footerError: {
    fontFamily: fonts.medium,
    fontSize: 12,
    lineHeight: 17,
    color: colors.dangerInk,
  },
  successContent: {
    paddingTop: spacing.sm,
  },
  successMarkWrap: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
  },
  successCard: {
    gap: spacing.md,
  },
  resetText: {
    marginTop: spacing.md,
    fontFamily: fonts.medium,
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
    color: colors.muted,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  detailLabel: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 17,
    color: colors.muted,
  },
  detailValue: {
    fontFamily: fonts.medium,
    fontSize: 12,
    lineHeight: 17,
    color: colors.text,
    textAlign: 'right',
    flexShrink: 1,
  },
  actions: {
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
});
