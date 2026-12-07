import { StyleSheet, Text, View } from 'react-native';

import { colors, fonts, radius, spacing } from '@/src/theme';

export function CardReaderArt({ scale = 1 }: { scale?: number }) {
  return (
    <View style={[styles.frame, { height: 128 * scale }]}>
      <View
        style={[styles.wrap, { transform: [{ scale }] }]}
        accessibilityRole="image"
        accessibilityLabel="Ilustrasi kartu pelajar ditempelkan ke reader"
      >
        <View style={styles.reader}>
          <View style={styles.readerScreen}>
            <View style={styles.readerDot} />
            <View style={styles.readerLine} />
            <View style={[styles.readerLine, styles.readerLineShort]} />
          </View>
          <View style={styles.readerBase} />
        </View>

        <View style={styles.card}>
          <View style={styles.cardTop}>
            <View style={styles.cardMark}>
              <Text style={styles.cardMarkText}>V</Text>
            </View>
            <Text style={styles.cardLabel}>KARTU PEMILIH</Text>
          </View>
          <View style={styles.chip} />
          <View style={styles.cardNumberRow}>
            <View style={styles.cardNumber} />
            <View style={styles.cardNumber} />
            <View style={styles.cardNumber} />
            <View style={styles.cardNumber} />
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  wrap: {
    width: '100%',
    height: 128,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reader: {
    position: 'absolute',
    bottom: 4,
    width: 132,
    height: 86,
    borderRadius: radius.lg,
    backgroundColor: colors.text,
    padding: 10,
    gap: 6,
    alignItems: 'center',
  },
  readerScreen: {
    width: '100%',
    height: 34,
    borderRadius: radius.sm,
    backgroundColor: '#1E293B',
    paddingHorizontal: 8,
    paddingVertical: 6,
    gap: 4,
    justifyContent: 'center',
  },
  readerDot: {
    position: 'absolute',
    right: 6,
    top: 6,
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.accent,
  },
  readerLine: {
    width: 36,
    height: 2,
    borderRadius: 1,
    backgroundColor: '#475569',
  },
  readerLineShort: {
    width: 22,
  },
  readerBase: {
    width: 60,
    height: 3,
    borderRadius: 2,
    backgroundColor: '#334155',
  },
  card: {
    position: 'absolute',
    top: 2,
    width: 128,
    height: 78,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    borderWidth: 1,
    borderColor: colors.primaryDark,
    padding: 10,
    transform: [{ rotate: '-7deg' }],
    gap: 6,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  cardMark: {
    width: 20,
    height: 20,
    borderRadius: 5,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardMarkText: {
    fontFamily: fonts.extrabold,
    fontSize: 7,
    lineHeight: 10,
    letterSpacing: 0.3,
    color: '#FFFFFF',
  },
  cardLabel: {
    fontFamily: fonts.semibold,
    fontSize: 7,
    lineHeight: 10,
    letterSpacing: 0.8,
    color: '#E0E7FF',
  },
  chip: {
    width: 18,
    height: 13,
    borderRadius: 3,
    backgroundColor: '#C7D2FE',
  },
  cardNumberRow: {
    flexDirection: 'row',
    gap: 4,
  },
  cardNumber: {
    width: 16,
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.5)',
  },
});
