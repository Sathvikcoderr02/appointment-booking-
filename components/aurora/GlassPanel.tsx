import { BlurView } from 'expo-blur';
import { Platform, StyleSheet, View, type ViewProps } from 'react-native';

import { colors, radii } from '@/constants/theme';

type Props = ViewProps & { intensity?: number };

export function GlassPanel({ style, children, intensity = 40, ...rest }: Props) {
  if (Platform.OS === 'web') {
    return (
      <View style={[styles.fallback, style]} {...rest}>
        {children}
      </View>
    );
  }
  return (
    <BlurView intensity={intensity} tint="dark" style={[styles.blur, style]} {...rest}>
      {children}
    </BlurView>
  );
}

const styles = StyleSheet.create({
  blur: {
    overflow: 'hidden',
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: 'rgba(12,18,36,0.45)',
  },
  fallback: {
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceStrong,
  },
});
