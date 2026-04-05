import Constants from 'expo-constants';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AuroraBackground } from '@/components/aurora/AuroraBackground';
import { GlassPanel } from '@/components/aurora/GlassPanel';
import { PrimaryButton } from '@/components/aurora/PrimaryButton';
import { BodyText, CaptionText, HeroText, MutedText, TitleText } from '@/components/aurora/ThemedText';
import { useAuth } from '@/context/AuthContext';
import { colors, radii, spacing } from '@/constants/theme';

/** Lifted tab bar in (tabs)/_layout: TAB_BAR_LIFT + bar height + breathing room */
const TAB_BAR_BOTTOM_CLEARANCE = 12 + 56 + spacing.lg;
import type { WaitlistEntry } from '@/lib/api';
import { providersApi, waitlistApi } from '@/lib/api';

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { user, token, signOut, updateName, updateProfile } = useAuth();
  const [nameDraft, setNameDraft] = useState(user?.name ?? '');
  const [phoneDraft, setPhoneDraft] = useState(user?.phone ?? '');
  const [categories, setCategories] = useState<string[]>([]);
  const [selectedCats, setSelectedCats] = useState<string[]>(user?.preferredCategories ?? []);
  const [savingName, setSavingName] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [waitlist, setWaitlist] = useState<WaitlistEntry[]>([]);
  const [waitlistLoading, setWaitlistLoading] = useState(false);
  const [waitBusyId, setWaitBusyId] = useState<string | null>(null);

  useEffect(() => {
    setNameDraft(user?.name ?? '');
    setPhoneDraft(user?.phone ?? '');
    setSelectedCats(user?.preferredCategories ?? []);
  }, [user?.name, user?.phone, user?.preferredCategories]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const list = await providersApi.list();
        if (!alive) return;
        const uniq = [...new Set(list.map((p) => p.category).filter(Boolean))].sort();
        setCategories(uniq);
      } catch {
        if (alive) setCategories([]);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const loadWaitlist = useCallback(async () => {
    if (!token) {
      setWaitlist([]);
      return;
    }
    setWaitlistLoading(true);
    try {
      const list = await waitlistApi.list(token);
      setWaitlist(list);
    } catch {
      setWaitlist([]);
    } finally {
      setWaitlistLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadWaitlist();
  }, [loadWaitlist]);

  const prefsDirty = useMemo(() => {
    const phone = phoneDraft.trim();
    const origPhone = (user?.phone ?? '').trim();
    const cats = [...selectedCats].sort().join('|');
    const origCats = [...(user?.preferredCategories ?? [])].sort().join('|');
    return phone !== origPhone || cats !== origCats;
  }, [phoneDraft, selectedCats, user?.phone, user?.preferredCategories]);

  const toggleCategory = (c: string) => {
    setSelectedCats((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));
  };

  const onSaveName = useCallback(async () => {
    const next = nameDraft.trim();
    if (!next) {
      Alert.alert('Name required', 'Enter a display name.');
      return;
    }
    if (!token) {
      router.push('/(auth)/login');
      return;
    }
    setSavingName(true);
    try {
      await updateName(next);
      Alert.alert('Saved', 'Your display name was updated.');
    } catch (e) {
      Alert.alert('Could not save', e instanceof Error ? e.message : 'Try again');
    } finally {
      setSavingName(false);
    }
  }, [nameDraft, token, updateName]);

  const onSavePrefs = useCallback(async () => {
    if (!token) {
      router.push('/(auth)/login');
      return;
    }
    setSavingPrefs(true);
    try {
      await updateProfile({
        phone: phoneDraft.trim(),
        preferredCategories: selectedCats,
      });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert('Saved', 'Contact and interests were updated.');
    } catch (e) {
      Alert.alert('Could not save', e instanceof Error ? e.message : 'Try again');
    } finally {
      setSavingPrefs(false);
    }
  }, [token, phoneDraft, selectedCats, updateProfile]);

  const leaveWaitlist = async (id: string) => {
    if (!token) return;
    setWaitBusyId(id);
    try {
      await waitlistApi.leave(token, id);
      void Haptics.selectionAsync();
      await loadWaitlist();
    } catch (e) {
      Alert.alert('Could not remove', e instanceof Error ? e.message : 'Try again');
    } finally {
      setWaitBusyId(null);
    }
  };

  const onLogout = () => {
    Alert.alert('Sign out?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: async () => {
          await signOut();
          router.replace('/(auth)/login');
        },
      },
    ]);
  };

  const clock = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

  return (
    <View style={styles.root}>
      <AuroraBackground />
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: insets.bottom + TAB_BAR_BOTTOM_CLEARANCE }}>
          <CaptionText>Profile</CaptionText>
          <HeroText style={styles.heroFont}>You</HeroText>

          <GlassPanel style={styles.card}>
            <CaptionText>Display name</CaptionText>
            {token ? (
              <>
                <TextInput
                  value={nameDraft}
                  onChangeText={setNameDraft}
                  placeholder="Your name"
                  placeholderTextColor={colors.textDim}
                  style={styles.nameInput}
                  autoCapitalize="words"
                  autoCorrect={false}
                  maxLength={80}
                />
                <MutedText style={styles.emailMuted}>{user?.email}</MutedText>
                <PrimaryButton
                  title="Save name"
                  onPress={onSaveName}
                  loading={savingName}
                  disabled={nameDraft.trim() === (user?.name ?? '').trim()}
                  style={styles.saveBtn}
                />
              </>
            ) : (
              <>
                <TitleText style={styles.name}>Guest</TitleText>
                <MutedText>Sign in to set your display name.</MutedText>
                <Pressable onPress={() => router.push('/(auth)/login')} style={styles.signInLink}>
                  <CaptionText style={styles.signInText}>Sign in</CaptionText>
                </Pressable>
              </>
            )}
          </GlassPanel>

          {token ? (
            <GlassPanel style={styles.card}>
              <CaptionText>Contact & interests</CaptionText>
              <MutedText style={styles.fieldHint}>Optional phone and categories you care about (used to tune Discover later).</MutedText>
              <CaptionText style={styles.subLabel}>Phone</CaptionText>
              <TextInput
                value={phoneDraft}
                onChangeText={setPhoneDraft}
                placeholder="Mobile or WhatsApp"
                placeholderTextColor={colors.textDim}
                style={styles.nameInput}
                keyboardType="phone-pad"
                autoCorrect={false}
                maxLength={32}
              />
              <CaptionText style={[styles.subLabel, styles.mt]}>Preferred categories</CaptionText>
              <View style={styles.chipWrap}>
                {categories.length === 0 ? (
                  <MutedText>Loading categories…</MutedText>
                ) : (
                  categories.map((c) => {
                    const on = selectedCats.includes(c);
                    return (
                      <Pressable
                        key={c}
                        onPress={() => toggleCategory(c)}
                        style={[styles.chip, on && styles.chipOn]}>
                        <CaptionText style={on ? styles.chipTextOn : styles.chipText}>{c}</CaptionText>
                      </Pressable>
                    );
                  })
                )}
              </View>
              <PrimaryButton
                title="Save preferences"
                onPress={onSavePrefs}
                loading={savingPrefs}
                disabled={!prefsDirty}
                style={styles.saveBtn}
              />
            </GlassPanel>
          ) : null}

          {token ? (
            <GlassPanel style={styles.card}>
              <CaptionText>Waitlist</CaptionText>
              <MutedText style={styles.fieldHint}>Times you are watching if someone cancels.</MutedText>
              {waitlistLoading ? (
                <ActivityIndicator color={colors.accent} style={styles.waitSpinner} />
              ) : waitlist.length === 0 ? (
                <MutedText>No active waitlist entries.</MutedText>
              ) : (
                waitlist.map((w) => (
                  <View key={w.id} style={styles.waitRow}>
                    <View style={styles.waitBody}>
                      <TitleText style={styles.waitName}>{w.provider?.name ?? 'Provider'}</TitleText>
                      <BodyText style={styles.waitWhen}>{clock.format(new Date(w.startTime))}</BodyText>
                      <CaptionText style={styles.waitStatus}>{w.status === 'notified' ? 'Notified — book soon' : 'Waiting'}</CaptionText>
                    </View>
                    <PrimaryButton
                      title="Leave"
                      variant="ghost"
                      loading={waitBusyId === w.id}
                      onPress={() => leaveWaitlist(w.id)}
                      style={styles.waitLeave}
                    />
                  </View>
                ))
              )}
            </GlassPanel>
          ) : null}

          <GlassPanel style={styles.card}>
            <CaptionText>Build</CaptionText>
            <BodyText>
              {Constants.expoConfig?.name} v{Constants.expoConfig?.version}
            </BodyText>
          </GlassPanel>

          {token ? <PrimaryButton title="Sign out" variant="danger" onPress={onLogout} style={styles.logout} /> : null}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  safe: { flex: 1, paddingHorizontal: spacing.lg },
  heroFont: { fontFamily: 'Syne_700Bold', marginTop: spacing.sm, marginBottom: spacing.lg },
  card: { padding: spacing.lg, marginBottom: spacing.md },
  name: { fontFamily: 'Syne_600SemiBold', marginTop: spacing.sm, marginBottom: 4 },
  nameInput: {
    marginTop: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: Platform.OS === 'ios' ? 14 : 10,
    color: colors.text,
    fontSize: 17,
    fontFamily: 'DMSans_500Medium',
  },
  emailMuted: { marginTop: spacing.md },
  saveBtn: { marginTop: spacing.md },
  signInLink: { marginTop: spacing.md, alignSelf: 'flex-start' },
  signInText: { color: colors.accent },
  logout: { marginTop: spacing.lg },
  fieldHint: { marginTop: spacing.sm, marginBottom: spacing.md },
  subLabel: { marginTop: spacing.sm, color: colors.textMuted },
  mt: { marginTop: spacing.md },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipOn: { borderColor: colors.accent, backgroundColor: 'rgba(124,240,212,0.12)' },
  chipText: { color: colors.textMuted },
  chipTextOn: { color: colors.accent, fontFamily: 'DMSans_700Bold' },
  waitSpinner: { marginVertical: spacing.md },
  waitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  waitBody: { flex: 1 },
  waitName: { fontFamily: 'Syne_600SemiBold', fontSize: 16 },
  waitWhen: { color: colors.textMuted, marginTop: 4 },
  waitStatus: { color: colors.textDim, marginTop: 4 },
  waitLeave: { minWidth: 88 },
});
