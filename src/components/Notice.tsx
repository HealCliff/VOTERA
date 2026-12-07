import { StyleSheet, Text, View } from 'react-native';

import { colors, fonts, radius, spacing } from '@/src/theme';

export type NoticeTone = 'info' | 'warning' | 'danger' | 'success';

type NoticeProps = {
  tone?: NoticeTone;
  title: string;
  message: string;
  announce?: boolean;
};

const palette: Record<
  NoticeTone,
  { background: string; border: string; markBackground: string; mark: string; title: string; text: string }
> = {
  info: {
    background: colors.primarySoft,
    border: '#C7D2FE',
    markBackground: colors.primary,
    mark: 'i',
    title: colors.primaryDark,
    text: colors.primaryDark,
  },
  warning: {
    background: colors.warningSoft,
    border: '#FDE68A',
    markBackground: colors.warning,
    mark: '!',
    title: colors.warningInk,
    text: colors.warningInk,
  },
  danger: {
    background: colors.dangerSoft,
    border: '#FECACA',
    markBackground: colors.dangerInk,
    mark: '!',
    title: colors.dangerInk,
    text: colors.dangerInk,
  },
  success: {
    background: colors.accentSoft,
    border: '#A7F3D0',
    markBackground: colors.accentDark,
    mark: '✓',
    title: colors.accentDark,
    text: colors.accentDark,
  },
};

export function Notice({ tone = 'info', title, message, announce = false }: NoticeProps) {
  const colorsForTone = palette[tone];
  return (
    <View
      accessibilityRole="summary"
      accessibilityLiveRegion={announce ? 'polite' : 'none'}
      style={[
        styles.wrap,
        { backgroundColor: colorsForTone.background, borderColor: colorsForTone.border },
      ]}
    >
      <View style={[styles.mark, { backgroundColor: colorsForTone.markBackground }]}>
        <Text style={styles.markText}>{colorsForTone.mark}</Text>
      </View>
      <View style={styles.body}>
        <Text style={[styles.title, { color: colorsForTone.title }]}>{title}</Text>
        <Text style={[styles.message, { color: colorsForTone.text }]}>{message}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    gap: spacing.md,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  mark: {
    width: 24,
    height: 24,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  markText: {
    fontFamily: fonts.extrabold,
    fontSize: 13,
    lineHeight: 17,
    color: '#FFFFFF',
  },
  body: {
    flex: 1,
    gap: 3,
  },
  title: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    lineHeight: 18,
  },
  message: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 18,
  },
});
