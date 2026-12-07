import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Brand } from '@/src/components/Brand';
import { colors, fonts, layout, radius, spacing, type } from '@/src/theme';

type AppHeaderProps = {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  onBack?: () => void;
  backLabel?: string;
  onExit?: () => void | Promise<void>;
  exitLabel?: string;
};

export function AppHeader({
  eyebrow,
  title,
  subtitle,
  onBack,
  backLabel = 'Kembali',
  onExit,
  exitLabel = 'Keluar',
}: AppHeaderProps) {
  return (
    <View style={styles.wrap}>
      <View style={styles.topRow}>
        {onBack ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={backLabel}
            onPress={onBack}
            hitSlop={8}
            style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
          >
            <Text style={styles.backText}>{'‹'} {backLabel}</Text>
          </Pressable>
        ) : (
          <Brand />
        )}
        {onExit ? <ExitButton label={exitLabel} onPress={onExit} /> : null}
      </View>

      <View style={styles.titleBlock}>
        {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
        <Text accessibilityRole="header" style={type.title}>
          {title}
        </Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
    </View>
  );
}

function ExitButton({ label, onPress }: { label: string; onPress: () => void | Promise<void> }) {
  const [busy, setBusy] = useState(false);

  async function handleExit() {
    if (busy) return;
    setBusy(true);
    try {
      await onPress();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: busy }}
      onPress={() => void handleExit()}
      disabled={busy}
      hitSlop={4}
      style={({ pressed }) => [styles.roleButton, pressed && styles.pressed, busy && styles.busy]}
    >
      <Text style={styles.roleText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingTop: spacing.sm,
    gap: spacing.lg,
  },
  topRow: {
    minHeight: layout.tapTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  backButton: {
    minHeight: layout.tapTarget,
    justifyContent: 'center',
    paddingRight: 8,
  },
  backText: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    lineHeight: 20,
    color: colors.primaryDark,
  },
  roleButton: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
  },
  roleText: {
    fontFamily: fonts.semibold,
    fontSize: 12,
    lineHeight: 16,
    color: colors.text,
  },
  pressed: {
    opacity: 0.7,
  },
  busy: {
    opacity: 0.5,
  },
  titleBlock: {
    gap: 6,
  },
  eyebrow: {
    ...type.label,
    color: colors.primaryDark,
  },
  subtitle: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 21,
    color: colors.muted,
    maxWidth: 460,
  },
});
