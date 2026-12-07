import { StyleSheet, Text, View } from 'react-native';

import { NumberTile } from '@/src/components/NumberTile';
import { ProgressBar } from '@/src/components/ProgressBar';
import type { CandidateResult } from '@/src/data/types';
import { colors, fonts, radius } from '@/src/theme';

type BarChartProps = {
  data: CandidateResult[];
  tidakSah?: number;
  persentaseTidakSah?: number;
  totalBallot?: number;
};

export function BarChart({
  data,
  tidakSah,
  persentaseTidakSah,
  totalBallot,
}: BarChartProps) {
  const showInvalid = typeof tidakSah === 'number' && typeof persentaseTidakSah === 'number';
  const max = Math.max(
    data.reduce((highest, item) => Math.max(highest, item.suara), 0),
    showInvalid ? tidakSah : 0,
  );

  return (
    <View style={styles.list}>
      {data.map((item, index) => {
        const isTop = item.peringkat === 1 && item.suara > 0;
        return (
          <View
            key={item.id}
            accessible
            accessibilityLabel={`Peringkat ${item.peringkat}, nomor ${item.nomorUrut}, ${item.nama}, ${item.suara} suara, ${item.persentase} persen`}
            style={[styles.row, index > 0 && styles.rowDivider]}
          >
            <NumberTile value={item.nomorUrut} size="sm" tone={isTop ? 'solid' : 'outline'} />
            <View style={styles.body}>
              <View style={styles.titleRow}>
                <Text style={styles.name} numberOfLines={1}>
                  {item.nama}
                </Text>
                <Text style={styles.percent}>{item.persentase}%</Text>
              </View>
              <ProgressBar
                value={max > 0 ? (item.suara / max) * 100 : 0}
                height={8}
                fillColor={isTop ? colors.primary : colors.primaryMuted}
                label={`Perolehan ${item.nama}`}
              />
              <View style={styles.metaRow}>
                <Text style={styles.meta}>
                  {item.suara} suara
                </Text>
                <Text style={styles.meta}>Peringkat {item.peringkat}</Text>
              </View>
            </View>
          </View>
        );
      })}

      {showInvalid ? (
        <View
          accessible
          accessibilityLabel={`Suara tidak sah, ${tidakSah} suara, ${persentaseTidakSah} persen`}
          style={[styles.row, styles.rowDivider, styles.invalidRow]}
        >
          <View style={styles.invalidTile}>
            <Text style={styles.invalidTileText}>!</Text>
          </View>
          <View style={styles.body}>
            <View style={styles.titleRow}>
              <Text style={[styles.name, styles.invalidText]} numberOfLines={1}>
                Suara tidak sah
              </Text>
              <Text style={[styles.percent, styles.invalidText]}>{persentaseTidakSah}%</Text>
            </View>
            <ProgressBar
              value={max > 0 ? (tidakSah / max) * 100 : 0}
              height={8}
              fillColor={colors.danger}
              label="Suara tidak sah"
            />
            <View style={styles.metaRow}>
              <Text style={[styles.meta, styles.invalidText]}>{tidakSah} suara</Text>
              <Text style={[styles.meta, styles.invalidText]}>Tanpa pilihan</Text>
            </View>
          </View>
        </View>
      ) : null}

      {showInvalid && typeof totalBallot === 'number' ? (
        <Text style={styles.caption}>
          Persentase dihitung dari {totalBallot} surat suara, termasuk suara tidak sah.
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 0,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 12,
  },
  rowDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  body: {
    flex: 1,
    gap: 6,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  name: {
    flex: 1,
    fontFamily: fonts.semibold,
    fontSize: 14,
    lineHeight: 19,
    color: colors.text,
  },
  percent: {
    fontFamily: fonts.bold,
    fontSize: 14,
    lineHeight: 19,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  meta: {
    fontFamily: fonts.medium,
    fontSize: 11,
    lineHeight: 15,
    color: colors.muted,
  },
  invalidRow: {
    marginTop: 2,
    paddingHorizontal: 8,
    borderRadius: radius.sm,
    backgroundColor: colors.dangerSoft,
  },
  invalidTile: {
    width: 30,
    height: 30,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.danger,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  invalidTileText: {
    fontFamily: fonts.extrabold,
    fontSize: 14,
    lineHeight: 18,
    color: colors.dangerInk,
  },
  invalidText: {
    color: colors.dangerInk,
  },
  caption: {
    marginTop: 4,
    fontFamily: fonts.regular,
    fontSize: 11,
    lineHeight: 16,
    color: colors.muted,
  },
});
