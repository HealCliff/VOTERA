import { useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { AdminSessionNotice } from '@/src/components/AdminSessionNotice';
import { AppHeader } from '@/src/components/AppHeader';
import { Avatar } from '@/src/components/Avatar';
import { Badge } from '@/src/components/Badge';
import { BarChart } from '@/src/components/BarChart';
import { Button } from '@/src/components/Button';
import { Card } from '@/src/components/Card';
import { ConfirmModal } from '@/src/components/ConfirmModal';
import { EmptyState } from '@/src/components/EmptyState';
import { ErrorState } from '@/src/components/ErrorState';
import { LoadingState } from '@/src/components/LoadingState';
import { Notice } from '@/src/components/Notice';
import { ProgressBar } from '@/src/components/ProgressBar';
import { Screen, ScreenScroll } from '@/src/components/Screen';
import { SectionHeader } from '@/src/components/SectionHeader';
import { StatTile } from '@/src/components/StatTile';
import { repository } from '@/src/data/repository';
import type { ElectionStatus } from '@/src/data/types';
import { useAdminExit } from '@/src/hooks/useAdminExit';
import { useAdminSession } from '@/src/hooks/useAdminSession';
import { useStats, useVotingData } from '@/src/hooks/useVotingData';
import { colors, fonts, radius, spacing } from '@/src/theme';
import {
  ELECTION_LIFECYCLE,
  electionStatusHint,
  electionStatusLabel,
  electionStatusOf,
  electionStatusTitle,
  electionStatusTone,
  isResultLocked,
} from '@/src/utils/election';
import { formatLongDateTime, formatShortDateTime } from '@/src/utils/format';

type PendingTransition = 'closed' | 'certified' | null;

export default function AdminDashboardScreen() {
  const { voters, candidates, election, loading, refreshing, error, refresh } = useVotingData();
  const stats = useStats();
  const exitAdmin = useAdminExit();
  const adminSession = useAdminSession();
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const [pendingTransition, setPendingTransition] = useState<PendingTransition>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  const status = electionStatusOf(election);
  const locked = isResultLocked(election);
  const currentStepIndex = ELECTION_LIFECYCLE.indexOf(status);

  const candidateNames = new Map(candidates.map((candidate) => [candidate.id, candidate.nama]));
  const recentVotes = [...voters]
    .filter((voter) => voter.sudahVote)
    .sort((a, b) => {
      const first = a.votedAt ? new Date(a.votedAt).getTime() : 0;
      const second = b.votedAt ? new Date(b.votedAt).getTime() : 0;
      return second - first;
    })
    .slice(0, 5);

  async function applyElectionStatus(nextStatus: ElectionStatus) {
    if (updatingStatus) return;
    setUpdatingStatus(true);
    setStatusError(null);
    try {
      await repository.setElectionStatus(
        nextStatus,
        nextStatus === 'certified' ? adminSession?.nama : undefined,
      );
      setPendingTransition(null);
    } catch (updateError) {
      setStatusError(
        updateError instanceof Error ? updateError.message : 'Status pemilihan gagal diubah.',
      );
    } finally {
      setUpdatingStatus(false);
    }
  }

  return (
    <Screen>
      <ScreenScroll
        refreshing={refreshing}
        onRefresh={() => void refresh()}
        contentStyle={wide ? styles.wideScroll : undefined}
      >
        <AppHeader
          eyebrow={adminSession ? `Admin · ${adminSession.nama}` : 'Admin'}
          title="Ringkasan pemilihan"
          subtitle={election?.nama ?? 'Pantau partisipasi dan perolehan suara'}
          onExit={exitAdmin}
          exitLabel="Keluar petugas"
        />

        <AdminSessionNotice />

        {loading && voters.length === 0 ? (
          <LoadingState label="Memuat ringkasan" />
        ) : error && voters.length === 0 ? (
          <ErrorState message={error} onRetry={() => void refresh()} />
        ) : (
          <View style={[styles.content, wide && styles.contentWide]}>
            <View style={[styles.group, wide && styles.groupWide]}>
              {locked ? (
                <Notice
                  tone="info"
                  title="Mode baca saja (read-only)"
                  message={`Hasil resmi telah disahkan oleh ${election?.disahkanOleh ?? 'petugas'} pada ${formatLongDateTime(election?.disahkanPada)}. Data pemilih dan kandidat dikunci permanen.`}
                />
              ) : null}

              <Card style={styles.statusCard}>
                <View style={styles.statusRow}>
                  <View style={styles.statusText}>
                    <Text style={styles.fieldLabel}>Siklus pemilihan</Text>
                    <View style={styles.statusTitleRow}>
                      <Badge label={electionStatusLabel[status]} tone={electionStatusTone[status]} />
                      <Text style={styles.statusTitle}>{electionStatusTitle[status]}</Text>
                    </View>
                  </View>
                </View>

                <View
                  style={styles.lifecycleRow}
                  accessibilityRole="summary"
                  accessibilityLabel={`Tahap pemilihan: ${electionStatusLabel[status]}`}
                >
                  {ELECTION_LIFECYCLE.map((step, index) => {
                    const reached = index <= currentStepIndex;
                    const active = index === currentStepIndex;
                    return (
                      <View key={step} style={styles.lifecycleStep}>
                        <View
                          style={[
                            styles.lifecycleBar,
                            reached && styles.lifecycleBarReached,
                            active && styles.lifecycleBarActive,
                          ]}
                        />
                        <Text
                          style={[
                            styles.lifecycleLabel,
                            active && styles.lifecycleLabelActive,
                          ]}
                          numberOfLines={1}
                        >
                          {electionStatusLabel[step]}
                        </Text>
                      </View>
                    );
                  })}
                </View>

                <Text style={styles.statusHint}>{electionStatusHint[status]}</Text>

                {election?.dibukaPada || election?.ditutupPada || election?.disahkanPada ? (
                  <View style={styles.timelineList}>
                    {election.dibukaPada ? (
                      <Text style={styles.timelineItem}>
                        Dibuka: {formatShortDateTime(election.dibukaPada)}
                      </Text>
                    ) : null}
                    {election.ditutupPada ? (
                      <Text style={styles.timelineItem}>
                        Ditutup: {formatShortDateTime(election.ditutupPada)}
                      </Text>
                    ) : null}
                    {election.disahkanPada ? (
                      <Text style={styles.timelineItem}>
                        Disahkan: {formatLongDateTime(election.disahkanPada)}
                        {election.disahkanOleh ? ` oleh ${election.disahkanOleh}` : ''}
                      </Text>
                    ) : null}
                  </View>
                ) : null}

                {!locked && election ? (
                  <View style={styles.statusActions}>
                    {status === 'draft' ? (
                      <Button
                        title="Buka pemilihan"
                        onPress={() => void applyElectionStatus('open')}
                        loading={updatingStatus}
                        accessibilityHint="Membuka bilik suara agar kartu dapat ditap"
                      />
                    ) : null}
                    {status === 'open' ? (
                      <Button
                        title="Tutup pemilihan"
                        variant="danger"
                        onPress={() => {
                          setStatusError(null);
                          setPendingTransition('closed');
                        }}
                        disabled={updatingStatus}
                        accessibilityHint="Meminta konfirmasi sebelum menghentikan vote baru"
                      />
                    ) : null}
                    {status === 'closed' ? (
                      <>
                        <Button
                          title="Buka kembali"
                          variant="secondary"
                          onPress={() => void applyElectionStatus('open')}
                          disabled={updatingStatus}
                          style={styles.statusActionHalf}
                        />
                        <Button
                          title="Sahkan hasil"
                          onPress={() => {
                            setStatusError(null);
                            setPendingTransition('certified');
                          }}
                          disabled={updatingStatus || !adminSession}
                          style={styles.statusActionHalf}
                          accessibilityHint="Mengunci pemilihan dan hasil secara permanen"
                        />
                      </>
                    ) : null}
                  </View>
                ) : null}

                {statusError && pendingTransition === null ? (
                  <Text style={styles.errorText} accessibilityLiveRegion="assertive">
                    {statusError}
                  </Text>
                ) : null}
              </Card>

              <View style={styles.grid}>
                <StatTile
                  label="Total pemilih"
                  value={voters.length}
                  hint="Kartu terdaftar"
                  style={styles.gridItem}
                />
                <StatTile
                  label="Sudah voting"
                  value={stats.sudahVote}
                  hint={`${stats.partisipasi}% partisipasi`}
                  tone="success"
                  style={styles.gridItem}
                />
                <StatTile
                  label="Belum voting"
                  value={stats.belumVote}
                  hint="Belum mengirim suara"
                  tone="warning"
                  style={styles.gridItem}
                />
                <StatTile
                  label="Suara sah"
                  value={stats.totalSuara}
                  hint={`${stats.totalBallot} surat suara`}
                  tone="primary"
                  style={styles.gridItem}
                />
              </View>

              <Card style={styles.participationCard}>
                <View style={styles.participationHeader}>
                  <Text style={styles.fieldLabel}>Partisipasi</Text>
                  <Text style={styles.participationValue}>{stats.partisipasi}%</Text>
                </View>
                <ProgressBar
                  value={stats.partisipasi}
                  height={10}
                  label="Partisipasi pemilih"
                />
                <Text style={styles.statusHint}>
                  {stats.sudahVote} dari {stats.totalPemilih} pemilih sudah memilih.
                  {stats.suaraTidakSah > 0 ? ` ${stats.suaraTidakSah} suara tidak sah.` : ''}
                </Text>
              </Card>
            </View>

            <View style={[styles.group, wide && styles.groupWide]}>
              <View style={styles.section}>
                <SectionHeader
                  title="Voting terbaru"
                  caption="Lima pemilih terakhir yang memakai hak suara."
                />
                <Card padded={false}>
                  {recentVotes.length === 0 ? (
                    <EmptyState
                      tone="compact"
                      title="Belum ada suara"
                      description="Daftar ini terisi otomatis saat pemilih mengirim vote."
                    />
                  ) : (
                    recentVotes.map((voter, index) => {
                      const pilihan = voter.candidateId
                        ? candidateNames.get(voter.candidateId) ?? 'Kandidat'
                        : 'Suara tidak sah';
                      return (
                        <View
                          key={voter.uid}
                          accessible
                          accessibilityLabel={`${voter.nama}, memilih ${pilihan}, ${formatShortDateTime(
                            voter.votedAt,
                          )}`}
                          style={[styles.recentRow, index > 0 && styles.rowDivider]}
                        >
                          <Avatar nama={voter.nama} size={36} />
                          <View style={styles.recentBody}>
                            <Text style={styles.recentName} numberOfLines={1}>
                              {voter.nama}
                            </Text>
                            <Text style={styles.recentMeta} numberOfLines={1}>
                              {pilihan} {'·'} {formatShortDateTime(voter.votedAt)}
                            </Text>
                          </View>
                        </View>
                      );
                    })
                  )}
                </Card>
              </View>

              <View style={styles.section}>
                <SectionHeader
                  title="Perolehan suara"
                  caption={
                    stats.suaraTidakSah > 0
                      ? `${stats.totalSuara} suara sah, ${stats.suaraTidakSah} suara tidak sah.`
                      : `${stats.totalSuara} suara dari ${candidates.length} kandidat.`
                  }
                />
                <Card>
                  {stats.totalBallot > 0 ? (
                    <BarChart
                      data={stats.hasil}
                      tidakSah={stats.suaraTidakSah}
                      persentaseTidakSah={stats.persentaseTidakSah}
                      totalBallot={stats.totalBallot}
                    />
                  ) : (
                    <EmptyState
                      tone="compact"
                      title="Grafik masih kosong"
                      description="Perolehan suara sah akan muncul setelah vote pertama masuk."
                    />
                  )}
                </Card>
              </View>
            </View>
          </View>
        )}
      </ScreenScroll>

      <ConfirmModal
        visible={pendingTransition === 'closed'}
        title="Tutup pemilihan?"
        message="Pemilih tidak bisa mengirim vote sampai pemilihan dibuka kembali. Data suara yang sudah masuk tetap tersimpan."
        confirmLabel="Ya, tutup pemilihan"
        cancelLabel="Batal"
        tone="danger"
        loading={updatingStatus}
        error={statusError}
        onConfirm={() => void applyElectionStatus('closed')}
        onCancel={() => {
          if (!updatingStatus) {
            setPendingTransition(null);
            setStatusError(null);
          }
        }}
      />

      <ConfirmModal
        visible={pendingTransition === 'certified'}
        title="Sahkan hasil pemilihan?"
        message={`Rekap saat ini: ${stats.totalSuara} suara sah${
          stats.suaraTidakSah > 0 ? `, ${stats.suaraTidakSah} suara tidak sah` : ''
        } dari ${stats.totalPemilih} pemilih. Setelah disahkan, pemilihan tidak bisa dibuka lagi dan seluruh data pemilih serta kandidat terkunci read-only.`}
        confirmLabel="Ya, sahkan hasil"
        cancelLabel="Batal"
        tone="primary"
        loading={updatingStatus}
        error={statusError}
        onConfirm={() => void applyElectionStatus('certified')}
        onCancel={() => {
          if (!updatingStatus) {
            setPendingTransition(null);
            setStatusError(null);
          }
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  wideScroll: {
    maxWidth: 1040,
  },
  content: {
    gap: spacing.lg,
    paddingTop: spacing.lg,
  },
  contentWide: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xl,
  },
  group: {
    gap: spacing.lg,
  },
  groupWide: {
    flex: 1,
    minWidth: 0,
  },
  statusCard: {
    gap: spacing.md,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  statusText: {
    flex: 1,
    gap: 6,
  },
  fieldLabel: {
    fontFamily: fonts.semibold,
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 0.9,
    textTransform: 'uppercase',
    color: colors.muted,
  },
  statusTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  statusTitle: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    lineHeight: 20,
    color: colors.text,
  },
  lifecycleRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  lifecycleStep: {
    flex: 1,
    gap: 6,
    minWidth: 0,
  },
  lifecycleBar: {
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.border,
  },
  lifecycleBarReached: {
    backgroundColor: colors.primaryMuted,
  },
  lifecycleBarActive: {
    backgroundColor: colors.primary,
  },
  lifecycleLabel: {
    fontFamily: fonts.medium,
    fontSize: 10,
    lineHeight: 14,
    color: colors.muted,
  },
  lifecycleLabelActive: {
    fontFamily: fonts.bold,
    color: colors.text,
  },
  statusHint: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 18,
    color: colors.muted,
  },
  timelineList: {
    gap: 4,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  timelineItem: {
    fontFamily: fonts.medium,
    fontSize: 11,
    lineHeight: 16,
    color: colors.muted,
  },
  statusActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  statusActionHalf: {
    flex: 1,
    minWidth: 130,
  },
  errorText: {
    fontFamily: fonts.medium,
    fontSize: 12,
    lineHeight: 17,
    color: colors.dangerInk,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  gridItem: {
    flexBasis: '46%',
    flexGrow: 1,
  },
  participationCard: {
    gap: spacing.sm,
  },
  participationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  participationValue: {
    fontFamily: fonts.extrabold,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.5,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  section: {
    gap: spacing.md,
  },
  recentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
  },
  rowDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  recentBody: {
    flex: 1,
    gap: 2,
  },
  recentName: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    lineHeight: 18,
    color: colors.text,
  },
  recentMeta: {
    fontFamily: fonts.medium,
    fontSize: 11,
    lineHeight: 15,
    color: colors.muted,
  },
});
