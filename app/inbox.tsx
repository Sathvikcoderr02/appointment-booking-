import { useFocusEffect } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuroraBackground } from '@/components/aurora/AuroraBackground';
import { GlassPanel } from '@/components/aurora/GlassPanel';
import { PrimaryButton } from '@/components/aurora/PrimaryButton';
import { BodyText, CaptionText, HeroText, MutedText, TitleText } from '@/components/aurora/ThemedText';
import { useAuth } from '@/context/AuthContext';
import { colors, radii, spacing } from '@/constants/theme';
import type { InboxItem } from '@/lib/api';
import { notificationsApi } from '@/lib/api';

const timeFmt = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export default function InboxScreen() {
  const { token } = useAuth();
  const [items, setItems] = useState<InboxItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyAll, setBusyAll] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    const list = await notificationsApi.list(token);
    setItems(list);
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      (async () => {
        try {
          if (token) await load();
        } finally {
          if (!cancelled) setLoading(false);
        }
      })();
      return () => {
        cancelled = true;
      };
    }, [token, load])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await load();
    } finally {
      setRefreshing(false);
    }
  }, [load]);

  const markRead = async (n: InboxItem) => {
    if (!token || n.read) return;
    try {
      await notificationsApi.markRead(token, n.id);
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
    } catch {
      /* ignore */
    }
  };

  const markAll = async () => {
    if (!token) return;
    setBusyAll(true);
    try {
      await notificationsApi.markAllRead(token);
      void Haptics.selectionAsync();
      setItems((prev) => prev.map((x) => ({ ...x, read: true })));
    } catch (e) {
      /* optional alert */
    } finally {
      setBusyAll(false);
    }
  };

  const unread = items.filter((x) => !x.read).length;

  return (
    <View style={styles.root}>
      <AuroraBackground />
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.topRow}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <CaptionText style={styles.back}>Back</CaptionText>
          </Pressable>
          {unread > 0 && token ? (
            <PrimaryButton title="Mark all read" variant="ghost" loading={busyAll} onPress={markAll} style={styles.markAll} />
          ) : null}
        </View>
        <HeroText style={styles.hero}>Inbox</HeroText>
        <MutedText style={styles.sub}>Updates when you book, cancel, or a waitlisted slot opens. Refreshes when you open this screen.</MutedText>

        <ScrollView
          contentContainerStyle={styles.scroll}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
          showsVerticalScrollIndicator={false}>
          {!token ? (
            <MutedText>Sign in to see messages.</MutedText>
          ) : loading ? (
            <MutedText>Loading…</MutedText>
          ) : items.length === 0 ? (
            <GlassPanel style={styles.empty}>
              <TitleText style={styles.emptyTitle}>All quiet</TitleText>
              <MutedText>Notifications will appear here.</MutedText>
            </GlassPanel>
          ) : (
            items.map((n) => (
              <Pressable
                key={n.id}
                onPress={() => {
                  void markRead(n);
                }}
                style={({ pressed }) => [pressed && { opacity: 0.92 }]}>
                <GlassPanel style={[styles.card, !n.read && styles.cardUnread]}>
                  <View style={styles.cardTop}>
                    <CaptionText style={styles.time}>{timeFmt.format(new Date(n.createdAt))}</CaptionText>
                    {!n.read ? <View style={styles.badge} /> : null}
                  </View>
                  <TitleText style={styles.cardTitle}>{n.title}</TitleText>
                  {n.body ? <BodyText style={styles.cardBody}>{n.body}</BodyText> : null}
                </GlassPanel>
              </Pressable>
            ))
          )}
          <View style={{ height: 100 }} />
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  safe: { flex: 1, paddingHorizontal: spacing.lg },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  back: { color: colors.accent },
  markAll: { alignSelf: 'center', minWidth: 0, paddingHorizontal: spacing.sm },
  hero: { fontFamily: 'Syne_700Bold', marginBottom: spacing.sm },
  sub: { marginBottom: spacing.lg },
  scroll: { paddingBottom: spacing.xl },
  empty: { padding: spacing.lg },
  emptyTitle: { fontFamily: 'Syne_600SemiBold', marginBottom: spacing.sm },
  card: { padding: spacing.md, marginBottom: spacing.md, borderRadius: radii.lg },
  cardUnread: { borderWidth: 1, borderColor: 'rgba(124,240,212,0.35)' },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  time: { color: colors.textDim, fontSize: 12 },
  badge: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.accent },
  cardTitle: { fontFamily: 'Syne_600SemiBold', fontSize: 17, marginBottom: 4 },
  cardBody: { color: colors.textMuted, fontFamily: 'DMSans_400Regular' },
});
