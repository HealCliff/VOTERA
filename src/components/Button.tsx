import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { colors, fonts, layout, radius } from '@/src/theme';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
type ButtonSize = 'md' | 'sm';

type ButtonProps = {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
  children?: ReactNode;
};

const variantStyles: Record<ButtonVariant, ViewStyle> = {
  primary: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  secondary: {
    backgroundColor: colors.surface,
    borderColor: colors.borderStrong,
  },
  ghost: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
  },
  danger: {
    backgroundColor: colors.dangerSoft,
    borderColor: '#FECACA',
  },
};

// RN Web types only auto/pointer, but the DOM accepts the CSS value for disabled controls.
const webDisabledCursor: ViewStyle =
  Platform.OS === 'web' ? { cursor: 'not-allowed' as ViewStyle['cursor'] } : {};

const textColors: Record<ButtonVariant, string> = {
  primary: '#FFFFFF',
  secondary: colors.text,
  ghost: colors.primaryDark,
  danger: colors.dangerInk,
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  fullWidth = true,
  style,
  accessibilityLabel,
  accessibilityHint,
  testID,
}: ButtonProps) {
  const isDisabled = disabled || loading;
  const spinnerColor = variant === 'primary' ? '#FFFFFF' : colors.primaryDark;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      android_ripple={{ color: variant === 'primary' ? 'rgba(255,255,255,0.22)' : colors.primarySoft }}
      disabled={isDisabled}
      onPress={onPress}
      hitSlop={size === 'sm' ? 4 : 0}
      testID={testID}
      style={({ pressed }) => [
        styles.base,
        size === 'sm' ? styles.sm : styles.md,
        variantStyles[variant],
        fullWidth && styles.fullWidth,
        isDisabled ? webDisabledCursor : styles.cursorEnabled,
        pressed && !isDisabled && styles.pressed,
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {loading ? <ActivityIndicator size="small" color={spinnerColor} /> : null}
      <Text
        style={[
          styles.label,
          size === 'sm' && styles.labelSm,
          { color: isDisabled ? colors.muted : textColors[variant] },
        ]}
        numberOfLines={1}
      >
        {title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  md: {
    minHeight: 50,
    paddingHorizontal: 16,
  },
  sm: {
    minHeight: layout.tapTarget,
    paddingHorizontal: 14,
  },
  fullWidth: {
    alignSelf: 'stretch',
  },
  pressed: {
    opacity: 0.86,
  },
  disabled: {
    backgroundColor: colors.border,
    borderColor: colors.border,
  },
  cursorEnabled: {
    cursor: 'pointer',
  },
  label: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    lineHeight: 20,
  },
  labelSm: {
    fontSize: 13,
    lineHeight: 18,
  },
});
