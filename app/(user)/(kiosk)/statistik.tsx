import { useRouter } from 'expo-router';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { AppHeader } from '@/src/components/AppHeader';
import { Badge } from '@/src/components/Badge';
import { BarChart } from '@/src/components/BarChart';
import { Card } from '@/src/components/Card';
import { EmptyState } from '@/src/components/EmptyState';
import { ErrorState } from '@/src/components/ErrorState';
import { LoadingState } from '@/src/components/LoadingState';
import { Notice } from '@/src/components/Notice';
import { NumberTile } from '@/src/components/NumberTile';
import { ProgressBar } from '@/src/components/ProgressBar';
import { Screen, ScreenScroll } from '@/src/components/Screen';
import { SectionHeader } from '@/src/components/SectionHeader';
import { useStats, useVotingData } from '@/src/hooks/useVotingData';
import { colors, fonts, radius, spacing, type } from '@/src/theme';
import {
  electionStatusLabel,
  electionStatusOf,
  electionStatusTone,
  isResultLocked,
} from '@/src/utils/election';
import { formatLongDateTime } from '@/src/utils/format';

export default function StatistikScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const { candidates, voters, election, loading, refreshing, error, refresh } = useVotingData();
  const stats = useStats();
  const status = electionStatusOf(election);
  const certified = isResultLocked(election);

  const aggregateNotice = (
    <Notice
      tone="info"
      title="Statistik agregat"
      message="Dashboard ini tidak menampilkan nama, UID, atau pilihan pemilih. Data per pemilih hanya tersedia di dashboard admin."
    />
  );

  return (
    <Screen>
      <ScreenScroll
        refreshing={refreshing}
        onRefresh={() => void refresh()}
        contentStyle={wide ? styles.wideScroll : undefined}
      >
        <AppHeader
          eyebrow={certified ? 'Hasil resmi' : 'Hasil sementara'}
          title="Statistik pemilihan"
          subtitle={election?.nama ?? 'Rekap suara pemilihan kampus'}
          onBack={() => router.replace('/scan')}
          backLabel="Kembali ke bilik"
        />

        {loading && voters.length === 0 ? (
          <LoadingState label="Menghitung statistik" />
        ) : error && voters.length === 0 ? (
          <ErrorState message={error} onRetry={() => void refresh()} />
        ) : (
          <View style={[styles.content, wide && styles.contentWide]}>
            <View style={[styles.group, wide && styles.groupWide]}>
              {certified ? (
                <Notice
                  tone="success"
                  title="Hasil resmi disahkan"
                  message={`Disahkan oleh ${election?.disahkanOleh ?? 'petugas'} pada ${formatLongDateTime(election?.disahkanPada)}. Rekap suara bersifat final.`}
                />
              ) : election && status !== 'open' ? (
                <Notice
                  tone="warning"
                  title={status === 'draft' ? 'Pemilihan belum dibuka' : 'Pemilihan ditutup'}
                  message={
                    status === 'draft'
                      ? 'Pemungutan suara belum dimulai. Angka di bawah masih nol.'
                      : 'Pemungutan suara sedang ditutup dan menunggu pengesahan hasil.'
                  }
                />
              ) : null}

              <Card tone="primary" style={styles.heroCard}>
                <View style={styles.heroTop}>
                  <Text style={styles.heroLabel}>Partisipasi pemilih</Text>
                  <Badge label={electionStatusLabel[status]} tone={electionStatusTone[status]} />
                </View>
                <View style={styles.heroValueRow}>
                  <Text style={styles.heroValue}>{stats.partisipasi}%</Text>
                  <Text style={styles.heroOf}>dari {stats.totalPemilih} pemilih</Text>
                </View>
                <ProgressBar
                  value={stats.partisipasi}
                  height={10}
                  trackColor="rgba(255,255,255,0.24)"
                  fillColor="#FFFFFF"
                  label="Partisipasi pemilih"
                />
                <Text style={styles.heroMeta}>
                  {stats.sudahVote} sudah memilih {'·'} {stats.belumVote} belum memilih
                </Text>
              </Card>

              <Card padded={false}>
                <View style={styles.statStrip}>
                  <StatCell label="Suara sah" value={stats.totalSuara} />
                  <StatCell label="Kandidat" value={candidates.length} divider />
                  <StatCell label="Tidak sah" value={stats.suaraTidakSah} divider />
                </View>
              </Card>

              {wide ? aggregateNotice : null}
            </View>

            <View style={[styles.group, wide && styles.groupWide]}>
              {stats.teratas ? (
                <Card style={styles.topCard}>
                  <Text style={styles.fieldLabel}>Paling banyak dipilih</Text>
                  <View style={styles.topRow}>
                    <NumberTile value={stats.teratas.nomorUrut} size="lg" tone="solid" />
                    <View style={styles.topBody}>
                      <Text style={styles.topName} numberOfLines={2}>
                        {stats.teratas.nama}
                      </Text>
                      <Text style={styles.topMeta}>
                        {stats.teratas.suara} suara {'·'} {stats.teratas.persentase}% dari total
                      </Text>
                    </View>
                  </View>
                </Card>
              ) : (
                <Notice
                  tone="info"
                  title="Belum ada suara"
                  message="Kandidat dengan suara terbanyak akan muncul di sini setelah vote pertama masuk."
                />
              )}

              <View style={styles.section}>
                <SectionHeader
                  title="Perolehan suara"
                  caption={
                    stats.totalBallot > 0
                      ? 'Diurutkan dari suara terbanyak.'
                      : 'Belum ada surat suara yang masuk.'
                  }
                  right={<LiveTag certified={certified} />}
                />
                {stats.totalBallot > 0 ? (
                  <Card>
                    <BarChart
                      data={stats.hasil}
                      tidakSah={stats.suaraTidakSah}
                      persentaseTidakSah={stats.persentaseTidakSah}
                      totalBallot={stats.totalBallot}
                    />
                  </Card>
                ) : (
                  <Card>
                    <EmptyState
                      tone="compact"
                      title="Grafik masih kosong"
                      description="Statistik akan berubah seketika setelah pemilih pertama mengirim suara."
                      actionLabel="Kembali ke bilik"
                      onAction={() => router.replace('/scan')}
                    />
                  </Card>
                )}
              </View>
            </View>
            {wide ? null : aggregateNotice}
          </View>
        )}
      </ScreenScroll>
    </Screen>
  );
}

function StatCell({
  label,
  value,
  divider = false,
}: {
  label: string;
  value: number | string;
  divider?: boolean;
}) {
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}`}
      style={[styles.statCell, divider && styles.statCellDivider]}
    >
      <Text style={styles.statLabel} numberOfLines={2}>
        {label}
      </Text>
      <Text style={styles.statValue} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

function LiveTag({ certified }: { certified: boolean }) {
  return (
    <View
      style={[styles.liveTag, certified && styles.finalTag]}
      accessible
      accessibilityLabel={certified ? 'Hasil final disahkan' : 'Statistik diperbarui otomatis'}
    >
      <View style={[styles.liveDot, certified && styles.finalDot]} />
      <Text style={[styles.liveText, certified && styles.finalText]}>
        {certified ? 'Final' : 'Otomatis'}
      </Text>
    </View>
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
  heroCard: {
    gap: spacing.md,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  heroLabel: {
    fontFamily: fonts.semibold,
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 0.9,
    textTransform: 'uppercase',
    color: '#E0E7FF',
  },
  heroValueRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  heroValue: {
    fontFamily: fonts.extrabold,
    fontSize: 44,
    lineHeight: 48,
    letterSpacing: -1.4,
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
  heroOf: {
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 20,
    color: '#E0E7FF',
    paddingBottom: 6,
  },
  heroMeta: {
    fontFamily: fonts.medium,
    fontSize: 12,
    lineHeight: 17,
    color: '#E0E7FF',
  },
  statStrip: {
    flexDirection: 'row',
  },
  statCell: {
    flex: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    gap: 2,
  },
  statCellDivider: {
    borderLeftWidth: 1,
    borderLeftColor: colors.border,
  },
  statLabel: {
    fontFamily: fonts.semibold,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: colors.muted,
  },
  statValue: {
    fontFamily: fonts.extrabold,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.4,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  topCard: {
    gap: spacing.md,
  },
  fieldLabel: {
    ...type.label,
    color: colors.muted,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  topBody: {
    flex: 1,
    gap: 3,
  },
  topName: {
    fontFamily: fonts.bold,
    fontSize: 19,
    lineHeight: 25,
    letterSpacing: -0.3,
    color: colors.text,
  },
  topMeta: {
    fontFamily: fonts.medium,
    fontSize: 12,
    lineHeight: 17,
    color: colors.muted,
  },
  section: {
    gap: spacing.md,
  },
  liveTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.sm,
    backgroundColor: colors.accentSoft,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.accentDark,
  },
  liveText: {
    fontFamily: fonts.semibold,
    fontSize: 10,
    lineHeight: 14,
    color: colors.accentDark,
  },
  finalTag: {
    backgroundColor: colors.primarySoft,
  },
  finalDot: {
    backgroundColor: colors.primaryDark,
  },
  finalText: {
    color: colors.primaryDark,
  },
});
