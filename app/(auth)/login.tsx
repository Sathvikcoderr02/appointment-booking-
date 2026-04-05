import { Link, router } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuroraBackground } from '@/components/aurora/AuroraBackground';
import { GlassPanel } from '@/components/aurora/GlassPanel';
import { PrimaryButton } from '@/components/aurora/PrimaryButton';
import { BodyText, CaptionText, HeroText, MutedText } from '@/components/aurora/ThemedText';
import { useAuth } from '@/context/AuthContext';
import { colors, radii, spacing } from '@/constants/theme';

export default function LoginScreen() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async () => {
    setError(null);
    setLoading(true);
    try {
      await signIn(email.trim(), password);
      router.replace('/(tabs)');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not sign in');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.root}>
      <AuroraBackground />
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.flex}>
          <View style={styles.header}>
            <CaptionText>Welcome back</CaptionText>
            <HeroText style={styles.heroFont}>Sign in to{'\n'}your rhythm</HeroText>
            <MutedText style={styles.sub}>
              Book curated sessions with trusted providers. Your calendar, distilled.
            </MutedText>
          </View>

          <GlassPanel style={styles.card}>
            <CaptionText style={styles.label}>Email</CaptionText>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              placeholderTextColor={colors.textDim}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.input}
            />
            <CaptionText style={[styles.label, styles.mt]}>Password</CaptionText>
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="••••••••"
              placeholderTextColor={colors.textDim}
              secureTextEntry
              style={styles.input}
            />
            {error ? <MutedText style={styles.error}>{error}</MutedText> : null}
            <View style={styles.btnWrap}>
              <PrimaryButton title="Continue" onPress={onSubmit} loading={loading} />
            </View>
          </GlassPanel>

          <View style={styles.footer}>
            <BodyText style={styles.footerText}>New here? </BodyText>
            <Link href="/(auth)/register" asChild>
              <Pressable>
                <BodyText style={styles.link}>Create an account</BodyText>
              </Pressable>
            </Link>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  safe: { flex: 1 },
  flex: { flex: 1, paddingHorizontal: spacing.lg },
  header: { marginTop: spacing.xl, marginBottom: spacing.lg },
  heroFont: { fontFamily: 'Syne_700Bold', marginTop: spacing.sm },
  sub: { marginTop: spacing.md },
  card: { padding: spacing.lg },
  label: { marginBottom: spacing.xs },
  mt: { marginTop: spacing.md },
  input: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: Platform.OS === 'ios' ? 14 : 10,
    color: colors.text,
    fontSize: 16,
    fontFamily: 'DMSans_400Regular',
  },
  error: { color: colors.coral, marginTop: spacing.md },
  btnWrap: { marginTop: spacing.xl },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 'auto',
    paddingVertical: spacing.lg,
  },
  footerText: { color: colors.textMuted, fontFamily: 'DMSans_400Regular' },
  link: { color: colors.accent, fontWeight: '700', fontFamily: 'DMSans_700Bold' },
});
