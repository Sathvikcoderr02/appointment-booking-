import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { colors } from '@/constants/theme';

export function AuroraBackground() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient colors={[colors.bgElevated, colors.bg]} style={StyleSheet.absoluteFill} />
      <LinearGradient
        colors={['rgba(124,240,212,0.12)', 'transparent']}
        style={[styles.orb, { top: -80, right: -60, width: 280, height: 280 }]}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 1, y: 1 }}
      />
      <LinearGradient
        colors={['rgba(183,148,246,0.14)', 'transparent']}
        style={[styles.orb, { top: '38%', left: -100, width: 320, height: 320 }]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
      />
      <LinearGradient
        colors={['rgba(255,139,122,0.1)', 'transparent']}
        style={[styles.orb, { bottom: -40, right: -20, width: 260, height: 260 }]}
        start={{ x: 0.5, y: 1 }}
        end={{ x: 0.5, y: 0 }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  orb: {
    position: 'absolute',
    borderRadius: 999,
    opacity: 1,
  },
});
