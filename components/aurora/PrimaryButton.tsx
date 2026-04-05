import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { ActivityIndicator, Pressable, StyleSheet, Text, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radii } from '@/constants/theme';

type Props = PressableProps & {
  title: string;
  loading?: boolean;
  variant?: 'primary' | 'ghost' | 'danger';
  style?: StyleProp<ViewStyle>;
};

export function PrimaryButton({ title, loading, variant = 'primary', disabled, onPress, style, ...rest }: Props) {
  const isDisabled = disabled || loading;

  const handlePress: PressableProps['onPress'] = (e) => {
    if (isDisabled) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPress?.(e);
  };

  if (variant === 'ghost') {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={handlePress}
        disabled={isDisabled}
        style={({ pressed }) => [
          styles.ghost,
          pressed && styles.pressedGhost,
          isDisabled && styles.disabled,
          style,
        ]}
        {...rest}>
        {loading ? <ActivityIndicator color={colors.text} /> : <Text style={styles.ghostText}>{title}</Text>}
      </Pressable>
    );
  }

  if (variant === 'danger') {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={handlePress}
        disabled={isDisabled}
        style={({ pressed }) => [pressed && { opacity: 0.92 }, isDisabled && styles.disabled, style]}
        {...rest}>
        <LinearGradient
          colors={['#FF6B7A', '#FF8B7A']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.gradient}>
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>{title}</Text>}
        </LinearGradient>
      </Pressable>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      onPress={handlePress}
      disabled={isDisabled}
      style={({ pressed }) => [pressed && { opacity: 0.94 }, isDisabled && styles.disabled, style]}
      {...rest}>
      <LinearGradient
        colors={['#7CF0D4', '#5EEAD4', '#2DD4BF']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.gradient}>
        {loading ? <ActivityIndicator color="#06221A" /> : <Text style={styles.primaryTextDark}>{title}</Text>}
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  gradient: {
    paddingVertical: 16,
    paddingHorizontal: 22,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 54,
  },
  primaryTextDark: {
    color: '#06221A',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  primaryText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  ghost: {
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    minHeight: 52,
    justifyContent: 'center',
  },
  pressedGhost: {
    backgroundColor: colors.surfaceStrong,
  },
  ghostText: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  disabled: {
    opacity: 0.45,
  },
});
