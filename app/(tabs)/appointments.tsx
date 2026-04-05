import { useFocusEffect } from '@react-navigation/native';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AgendaMonthGrid } from '@/components/agenda/AgendaMonthGrid';
import { AuroraBackground } from '@/components/aurora/AuroraBackground';
import { GlassPanel } from '@/components/aurora/GlassPanel';
import { PrimaryButton } from '@/components/aurora/PrimaryButton';
import { BodyText, CaptionText, HeroText, MutedText, TitleText } from '@/components/aurora/ThemedText';
import { useAuth } from '@/context/AuthContext';
import { colors, radii, spacing } from '@/constants/theme';
import type { Appointment } from '@/lib/api';
import { appointmentsApi, notificationsApi } from '@/lib/api';
import { dateKeyFromIso, dateKeyLocal, formatDateHeader, formatSlotRange } from '@/lib/format';

type ViewMode = 'list' | 'calendar';

export default function AppointmentsScreen() {
  const { token } = useAuth();
  const [items, setItems] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [visibleMonth, setVisibleMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(() => dateKeyLocal(new Date()));
  const [unreadInbox, setUnreadInbox] = useState(0);

  const load = useCallback(async () => {
    if (!token) return;
    const list = await appointmentsApi.list(token);
    setItems(list);
  }, [token]);

  const loadInboxUnread = useCallback(async () => {
    if (!token) {
      setUnreadInbox(0);
      return;
    }
    try {
      const notes = await notificationsApi.list(token);
      setUnreadInbox(notes.filter((n) => !n.read).length);
    } catch {
      setUnreadInbox(0);
    }
  }, [token]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        if (token) await load();
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [token, load]);

  useFocusEffect(
    useCallback(() => {
      void loadInboxUnread();
    }, [loadInboxUnread])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([load(), loadInboxUnread()]);
    } finally {
      setRefreshing(false);
    }
  }, [load, loadInboxUnread]);

  const upcoming = useMemo(() => {
    const now = Date.now();
    return items.filter((a) => a.status === 'confirmed' && new Date(a.startTime).getTime() >= now);
  }, [items]);

  const past = useMemo(() => {
    const now = Date.now();
    return items.filter((a) => a.status !== 'confirmed' || new Date(a.startTime).getTime() < now);
  }, [items]);

  const appointmentDayKeys = useMemo(() => {
    const s = new Set<string>();
    for (const a of items) {
      s.add(dateKeyFromIso(a.startTime));
    }
    return s;
  }, [items]);

  const dayAppointments = useMemo(() => {
    if (!selectedDayKey) return [];
    return items
      .filter((a) => dateKeyFromIso(a.startTime) === selectedDayKey)
      .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
  }, [items, selectedDayKey]);

  const setCalendarMode = () => {
    setViewMode('calendar');
    const firstUp = upcoming[0];
    if (firstUp) {
      setSelectedDayKey(dateKeyFromIso(firstUp.startTime));
      const d = new Date(firstUp.startTime);
      setVisibleMonth(new Date(d.getFullYear(), d.getMonth(), 1));
    } else {
      const t = new Date();
      setSelectedDayKey(dateKeyLocal(t));
      setVisibleMonth(new Date(t.getFullYear(), t.getMonth(), 1));
    }
  };

  const cancel = (a: Appointment) => {
    if (!token) return;
    Alert.alert('Cancel session?', `Release ${a.provider?.name ?? 'this'} slot?`, [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Cancel booking',
        style: 'destructive',
        onPress: async () => {
          setBusyId(a.id);
          try {
            await appointmentsApi.cancel(token, a.id);
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            await load();
            void loadInboxUnread();
          } catch (e) {
            Alert.alert('Could not cancel', e instanceof Error ? e.message : 'Try again');
          } finally {
            setBusyId(null);
          }
        },
      },
    ]);
  };

  const goPrevMonth = () => {
    setVisibleMonth((m) => new Date(m.getFullYear(), m.getMonth() - 1, 1));
  };

  const goNextMonth = () => {
    setVisibleMonth((m) => new Date(m.getFullYear(), m.getMonth() + 1, 1));
  };

  return (
    <View style={styles.root}>
      <AuroraBackground />
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
          showsVerticalScrollIndicator={false}>
          <View style={styles.titleRow}>
            <View style={styles.titleBlock}>
              <CaptionText>Your timeline</CaptionText>
              <HeroText style={styles.heroFont}>Agenda</HeroText>
            </View>
            {token ? (
              <Pressable
                onPress={() => {
                  void Haptics.selectionAsync();
                  router.push('/inbox');
                }}
                style={styles.inboxHit}
                hitSlop={8}>
                <CaptionText style={styles.inboxLabel}>Inbox</CaptionText>
                {unreadInbox > 0 ? (
                  <View style={styles.inboxBadge}>
                    <CaptionText style={styles.inboxBadgeText}>{unreadInbox > 9 ? '9+' : String(unreadInbox)}</CaptionText>
                  </View>
                ) : null}
              </Pressable>
            ) : null}
          </View>
          <MutedText>Upcoming confirmations stay pinned; cancelled and past visits archive below.</MutedText>

          {token ? (
            <View style={styles.modeRow}>
              <Pressable
                onPress={() => setViewMode('list')}
                style={[styles.modeChip, viewMode === 'list' && styles.modeChipOn]}>
                <CaptionText style={viewMode === 'list' ? styles.modeChipTextOn : styles.modeChipText}>List</CaptionText>
              </Pressable>
              <Pressable onPress={setCalendarMode} style={[styles.modeChip, viewMode === 'calendar' && styles.modeChipOn]}>
                <CaptionText style={viewMode === 'calendar' ? styles.modeChipTextOn : styles.modeChipText}>Calendar</CaptionText>
              </Pressable>
            </View>
          ) : null}

          {viewMode === 'calendar' && token ? (
            <GlassPanel style={styles.calPanel}>
              <AgendaMonthGrid
                visibleMonth={visibleMonth}
                onPrevMonth={goPrevMonth}
                onNextMonth={goNextMonth}
                selectedDayKey={selectedDayKey}
                onSelectDay={(k) => setSelectedDayKey(k)}
                markedDayKeys={appointmentDayKeys}
              />
              <CaptionText style={styles.daySessionsLabel}>
                {selectedDayKey
                  ? `Sessions · ${formatDateHeader(new Date(selectedDayKey + 'T12:00:00').toISOString())}`
                  : 'Pick a day'}
              </CaptionText>
              {dayAppointments.length === 0 ? (
                <MutedText style={styles.dayEmpty}>Nothing scheduled this day.</MutedText>
              ) : (
                dayAppointments.map((a) => (
                  <View key={a.id} style={styles.dayCard}>
                    <BodyText style={styles.dayWhen}>{formatSlotRange(a.startTime, a.endTime)}</BodyText>
                    <TitleText style={styles.dayName}>{a.provider?.name}</TitleText>
                    <CaptionText style={styles.dayCat}>{a.provider?.category}</CaptionText>
                    <CaptionText style={styles.dayStatus}>
                      {a.status === 'confirmed' ? 'Confirmed' : a.status === 'cancelled' ? 'Released' : a.status}
                    </CaptionText>
                  </View>
                ))
              )}
            </GlassPanel>
          ) : null}

          <CaptionText style={styles.sectionLabel}>{viewMode === 'calendar' ? 'Upcoming (list)' : 'Upcoming'}</CaptionText>
          {!token ? (
            <MutedText>Sign in to see appointments.</MutedText>
          ) : loading ? (
            <MutedText>Loading…</MutedText>
          ) : upcoming.length === 0 ? (
            <GlassPanel style={styles.empty}>
              <TitleText style={styles.emptyTitle}>Open horizon</TitleText>
              <MutedText style={styles.emptySub}>Book a provider from Discover — your sessions will orbit here.</MutedText>
            </GlassPanel>
          ) : (
            upcoming.map((a) => (
              <GlassPanel key={a.id} style={styles.card}>
                <View style={styles.row}>
                  {a.provider?.imageUrl ? (
                    <Image source={{ uri: a.provider.imageUrl }} style={styles.avatar} />
                  ) : (
                    <View style={[styles.avatar, styles.avatarPh]} />
                  )}
                  <View style={styles.body}>
                    <CaptionText style={styles.cat}>{a.provider?.category}</CaptionText>
                    <TitleText style={styles.name}>{a.provider?.name}</TitleText>
                    <BodyText style={styles.when}>{formatSlotRange(a.startTime, a.endTime)}</BodyText>
                  </View>
                </View>
                <PrimaryButton
                  title="Reschedule"
                  variant="ghost"
                  onPress={() => router.push(`/reschedule/${a.id}`)}
                  style={styles.rescheduleBtn}
                />
                <PrimaryButton
                  title="Cancel booking"
                  variant="ghost"
                  loading={busyId === a.id}
                  onPress={() => cancel(a)}
                  style={styles.cancelBtn}
                />
              </GlassPanel>
            ))
          )}

          {past.length > 0 ? (
            <>
              <CaptionText style={[styles.sectionLabel, styles.mt]}>History</CaptionText>
              {past.map((a) => (
                <Pressable key={a.id} style={({ pressed }) => [styles.historyPress, pressed && { opacity: 0.85 }]}>
                  <GlassPanel style={styles.historyCard}>
                    <View style={styles.historyRow}>
                      <View>
                        <TitleText style={styles.historyName}>{a.provider?.name}</TitleText>
                        <MutedText>{formatSlotRange(a.startTime, a.endTime)}</MutedText>
                      </View>
                      <CaptionText style={a.status === 'cancelled' ? styles.stCancelled : styles.stDone}>
                        {a.status === 'cancelled' ? 'Released' : a.status === 'completed' ? 'Done' : 'Past'}
                      </CaptionText>
                    </View>
                  </GlassPanel>
                </Pressable>
              ))}
            </>
          ) : null}

          <View style={{ height: 120 }} />
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  safe: { flex: 1 },
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: spacing.md },
  titleBlock: { flex: 1 },
  heroFont: { fontFamily: 'Syne_700Bold', marginTop: spacing.sm, marginBottom: spacing.md },
  inboxHit: {
    marginTop: spacing.sm,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  inboxLabel: { color: colors.accent, fontFamily: 'DMSans_700Bold' },
  inboxBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.coral,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  inboxBadgeText: { color: colors.bg, fontSize: 10, fontFamily: 'DMSans_700Bold' },
  modeRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg, marginBottom: spacing.sm },
  modeChip: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  modeChipOn: { borderColor: colors.accent, backgroundColor: 'rgba(124,240,212,0.12)' },
  modeChipText: { color: colors.textMuted },
  modeChipTextOn: { color: colors.accent, fontFamily: 'DMSans_700Bold' },
  calPanel: { padding: spacing.md, marginBottom: spacing.lg },
  daySessionsLabel: { marginTop: spacing.lg, marginBottom: spacing.sm, color: colors.textMuted },
  dayEmpty: { marginBottom: spacing.sm },
  dayCard: {
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  dayWhen: { color: colors.textMuted, fontFamily: 'DMSans_500Medium' },
  dayName: { fontFamily: 'Syne_600SemiBold', marginTop: 4 },
  dayCat: { color: colors.textDim, marginTop: 2 },
  dayStatus: { marginTop: 4, color: colors.accent },
  sectionLabel: { marginTop: spacing.xl, marginBottom: spacing.sm, color: colors.textMuted },
  mt: { marginTop: spacing.lg },
  empty: { padding: spacing.lg, marginTop: spacing.md },
  emptyTitle: { fontFamily: 'Syne_600SemiBold', marginBottom: spacing.sm },
  emptySub: {},
  card: { padding: spacing.md, marginBottom: spacing.md },
  row: { flexDirection: 'row', gap: spacing.md },
  avatar: { width: 56, height: 56, borderRadius: radii.md, borderWidth: 1, borderColor: colors.border },
  avatarPh: { backgroundColor: colors.surface },
  body: { flex: 1 },
  cat: { color: colors.textDim, marginBottom: 2 },
  name: { fontFamily: 'Syne_600SemiBold', marginBottom: 4 },
  when: { color: colors.textMuted, fontFamily: 'DMSans_500Medium' },
  rescheduleBtn: { marginTop: spacing.md },
  cancelBtn: { marginTop: spacing.sm },
  historyPress: { marginBottom: spacing.sm },
  historyCard: { padding: spacing.md },
  historyRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md },
  historyName: { fontFamily: 'Syne_600SemiBold', fontSize: 17 },
  stCancelled: { color: colors.coral },
  stDone: { color: colors.textDim },
});
