import DateTimePicker from '@react-native-community/datetimepicker';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AuroraBackground } from '@/components/aurora/AuroraBackground';
import { GlassPanel } from '@/components/aurora/GlassPanel';
import { PrimaryButton } from '@/components/aurora/PrimaryButton';
import { BodyText, CaptionText, HeroText, MutedText, TitleText } from '@/components/aurora/ThemedText';
import { useAuth } from '@/context/AuthContext';
import { colors, radii, spacing } from '@/constants/theme';
import type { Appointment, ProviderDetail, Slot } from '@/lib/api';
import { appointmentsApi, providersApi } from '@/lib/api';
import { formatDateHeader } from '@/lib/format';

const clock = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });

function dayKeyFromSlot(iso: string) {
  return new Date(iso).toDateString();
}

export default function RescheduleScreen() {
  const { appointmentId } = useLocalSearchParams<{ appointmentId: string }>();
  const { token } = useAuth();
  const insets = useSafeAreaInsets();
  const [appointment, setAppointment] = useState<Appointment | null>(null);
  const [provider, setProvider] = useState<ProviderDetail | null>(null);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(true);
  const [pickerDate, setPickerDate] = useState(() => new Date());
  const [dateLocked, setDateLocked] = useState(false);
  const [androidPickerOpen, setAndroidPickerOpen] = useState(false);
  const [selected, setSelected] = useState<Slot | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!token || !appointmentId) return;
    const appt = await appointmentsApi.get(token, String(appointmentId));
    setAppointment(appt);
    const pid = appt.provider?.id;
    if (!pid) throw new Error('Missing provider');
    const [p, sl] = await Promise.all([
      providersApi.get(pid),
      providersApi.slots(pid, token, { rescheduleAppointmentId: String(appointmentId) }),
    ]);
    setProvider(p);
    setSlots(sl.slots);
    setPickerDate(new Date(appt.startTime));
    setDateLocked(false);
    setSelected(null);
  }, [token, appointmentId]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        if (!token || !appointmentId) return;
        await load();
      } catch (e) {
        Alert.alert('Error', e instanceof Error ? e.message : 'Could not load appointment', [
          { text: 'OK', onPress: () => router.back() },
        ]);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [token, appointmentId, load]);

  const availableSlots = useMemo(() => slots.filter((s) => s.available), [slots]);

  const dayKeysWithSlots = useMemo(() => {
    const set = new Set<string>();
    for (const s of availableSlots) set.add(dayKeyFromSlot(s.startTime));
    return set;
  }, [availableSlots]);

  const sortedDayKeys = useMemo(
    () => Array.from(dayKeysWithSlots).sort((a, b) => new Date(a).getTime() - new Date(b).getTime()),
    [dayKeysWithSlots]
  );

  const minPickerDate = useMemo(() => {
    if (!sortedDayKeys.length) return new Date();
    return new Date(sortedDayKeys[0]!);
  }, [sortedDayKeys]);

  const maxPickerDate = useMemo(() => {
    if (!sortedDayKeys.length) return new Date();
    return new Date(sortedDayKeys[sortedDayKeys.length - 1]!);
  }, [sortedDayKeys]);

  const pickerDayKey = pickerDate.toDateString();
  const hasSlotsThisDay = dayKeysWithSlots.has(pickerDayKey);

  const slotsForPickerDay = useMemo(() => {
    return availableSlots
      .filter((s) => dayKeyFromSlot(s.startTime) === pickerDayKey)
      .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
  }, [availableSlots, pickerDayKey]);

  const showTimeSlots = dateLocked && hasSlotsThisDay;

  const currentStartIso = appointment?.startTime;

  const onIosDateChange = (_: unknown, date?: Date) => {
    if (date) {
      setPickerDate(date);
      setSelected(null);
      setDateLocked(false);
    }
  };

  const onAndroidDateChange = (_: unknown, date?: Date) => {
    setAndroidPickerOpen(false);
    if (date) {
      setPickerDate(date);
      setSelected(null);
      setDateLocked(false);
    }
  };

  const confirmDate = () => {
    if (!hasSlotsThisDay) {
      Alert.alert('No times', 'Pick another date with open slots.');
      return;
    }
    void Haptics.selectionAsync();
    setDateLocked(true);
    setSelected(null);
  };

  const confirm = async () => {
    if (!token || !appointmentId || !selected || !appointment) return;
    if (selected.startTime === currentStartIso) {
      Alert.alert('Same time', 'Choose a different slot to reschedule.');
      return;
    }
    setSaving(true);
    try {
      await appointmentsApi.reschedule(token, String(appointmentId), { startTime: selected.startTime });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert('Updated', 'Your session was moved.', [
        { text: 'OK', onPress: () => router.replace('/(tabs)/appointments') },
      ]);
    } catch (e) {
      Alert.alert('Reschedule failed', e instanceof Error ? e.message : 'Try another slot');
    } finally {
      setSaving(false);
    }
  };

  const keyboardOffset = Platform.OS === 'ios' ? insets.top + 52 : 0;

  const upcoming =
    appointment &&
    appointment.status === 'confirmed' &&
    new Date(appointment.startTime).getTime() >= Date.now() - 60 * 1000;

  return (
    <View style={styles.root}>
      <AuroraBackground />
      <SafeAreaView style={styles.safeTop} edges={['top']}>
        <View style={styles.headerRow}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <CaptionText style={styles.close}>Close</CaptionText>
          </Pressable>
        </View>
        {loading ? (
          <ActivityIndicator color={colors.accent} style={styles.loader} />
        ) : !upcoming ? (
          <GlassPanel style={styles.empty}>
            <TitleText>Cannot reschedule</TitleText>
            <MutedText style={styles.mt}>Only upcoming confirmed bookings can be moved.</MutedText>
            <PrimaryButton title="Back" variant="ghost" onPress={() => router.back()} style={styles.mt} />
          </GlassPanel>
        ) : (
          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            keyboardVerticalOffset={keyboardOffset}>
            <ScrollView
              style={styles.flex}
              contentContainerStyle={styles.scroll}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}>
              <HeroText style={styles.heroFont}>Reschedule</HeroText>
              {provider ? <TitleText style={styles.sub}>{provider.name}</TitleText> : null}
              <MutedText>Pick a new open time. Your previous slot will be released for others.</MutedText>
              {appointment?.notes ? (
                <CaptionText style={styles.noteHint}>Note on file: {appointment.notes}</CaptionText>
              ) : null}

              {sortedDayKeys.length === 0 ? (
                <GlassPanel style={styles.empty}>
                  <BodyText>No open slots in the next two weeks.</BodyText>
                </GlassPanel>
              ) : (
                <>
                  <CaptionText style={styles.sectionLabel}>Date</CaptionText>
                  <GlassPanel style={styles.dateCard}>
                    {Platform.OS === 'android' ? (
                      <>
                        <Pressable onPress={() => setAndroidPickerOpen(true)} style={styles.dateButton}>
                          <BodyText style={styles.dateButtonText}>
                            {new Intl.DateTimeFormat(undefined, {
                              weekday: 'long',
                              month: 'long',
                              day: 'numeric',
                              year: 'numeric',
                            }).format(pickerDate)}
                          </BodyText>
                          <CaptionText style={styles.dateHint}>Tap to change date</CaptionText>
                        </Pressable>
                        {androidPickerOpen ? (
                          <DateTimePicker
                            value={pickerDate}
                            mode="date"
                            display="default"
                            minimumDate={minPickerDate}
                            maximumDate={maxPickerDate}
                            onChange={onAndroidDateChange}
                          />
                        ) : null}
                      </>
                    ) : Platform.OS === 'ios' ? (
                      <DateTimePicker
                        value={pickerDate}
                        mode="date"
                        display="spinner"
                        themeVariant="dark"
                        minimumDate={minPickerDate}
                        maximumDate={maxPickerDate}
                        onChange={onIosDateChange}
                        style={styles.iosPicker}
                      />
                    ) : (
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.webDays}>
                        {sortedDayKeys.map((key) => (
                          <Pressable
                            key={key}
                            onPress={() => {
                              setPickerDate(new Date(key));
                              setDateLocked(false);
                              setSelected(null);
                            }}
                            style={[styles.webChip, pickerDayKey === key && styles.webChipActive]}>
                            <CaptionText style={pickerDayKey === key ? styles.chipTextActive : styles.chipText}>
                              {formatDateHeader(new Date(key).toISOString())}
                            </CaptionText>
                          </Pressable>
                        ))}
                      </ScrollView>
                    )}
                    {!hasSlotsThisDay ? (
                      <MutedText style={styles.warn}>No sessions on this day — pick another date.</MutedText>
                    ) : null}
                    {!dateLocked ? (
                      <View style={styles.dateActions}>
                        <PrimaryButton title="Show times for this day" onPress={confirmDate} />
                      </View>
                    ) : (
                      <Pressable
                        onPress={() => {
                          setDateLocked(false);
                          setSelected(null);
                        }}
                        style={styles.changeDate}>
                        <CaptionText style={styles.changeDateText}>Change date</CaptionText>
                      </Pressable>
                    )}
                  </GlassPanel>

                  {showTimeSlots ? (
                    <>
                      <CaptionText style={styles.sectionLabel}>Available times</CaptionText>
                      <View style={styles.slotGrid}>
                        {slotsForPickerDay.map((s) => {
                          const active = selected?.startTime === s.startTime;
                          const isCurrent = s.startTime === currentStartIso;
                          return (
                            <Pressable
                              key={s.startTime}
                              onPress={() => {
                                void Haptics.selectionAsync();
                                setSelected(s);
                              }}
                              style={[styles.slot, active && styles.slotActive, isCurrent && styles.slotCurrent]}>
                              <BodyText style={[styles.slotText, active && styles.slotTextActive]}>
                                {clock.format(new Date(s.startTime))}
                                {isCurrent ? ' · current' : ''}
                              </BodyText>
                            </Pressable>
                          );
                        })}
                      </View>
                    </>
                  ) : null}
                </>
              )}

              <View style={{ height: insets.bottom + 120 }} />
            </ScrollView>

            <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
              <PrimaryButton
                title={
                  !selected
                    ? 'Select a new time'
                    : selected.startTime === currentStartIso
                      ? 'Pick a different slot'
                      : 'Confirm new time'
                }
                disabled={!selected || selected.startTime === currentStartIso}
                loading={saving}
                onPress={confirm}
              />
            </View>
          </KeyboardAvoidingView>
        )}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  safeTop: { flex: 1, paddingHorizontal: spacing.lg },
  flex: { flex: 1 },
  headerRow: { flexDirection: 'row', justifyContent: 'flex-end', marginBottom: spacing.sm },
  close: { color: colors.accent },
  loader: { marginTop: spacing.xl },
  scroll: { paddingBottom: spacing.md },
  heroFont: { fontFamily: 'Syne_700Bold', marginBottom: spacing.xs },
  sub: { fontFamily: 'Syne_600SemiBold', marginBottom: spacing.md, color: colors.textMuted },
  noteHint: { marginTop: spacing.md, color: colors.textDim },
  empty: { padding: spacing.lg, marginTop: spacing.lg },
  mt: { marginTop: spacing.md },
  sectionLabel: { marginTop: spacing.lg, marginBottom: spacing.sm, color: colors.textMuted },
  dateCard: { padding: spacing.md },
  iosPicker: { alignSelf: 'stretch' },
  dateButton: { paddingVertical: spacing.sm },
  dateButtonText: { fontFamily: 'DMSans_700Bold', fontSize: 18, color: colors.text },
  dateHint: { marginTop: 4, color: colors.textDim },
  warn: { marginTop: spacing.md },
  dateActions: { marginTop: spacing.md },
  changeDate: { marginTop: spacing.md, alignSelf: 'flex-start', paddingVertical: 6 },
  changeDateText: { color: colors.accent },
  slotGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  slot: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  slotActive: {
    borderColor: colors.accent,
    backgroundColor: 'rgba(124,240,212,0.15)',
  },
  slotCurrent: { borderStyle: 'dashed' },
  slotText: { fontFamily: 'DMSans_500Medium', color: colors.text },
  slotTextActive: { color: colors.accent, fontWeight: '700' },
  footer: {
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.bg,
  },
  webDays: { gap: spacing.sm, flexDirection: 'row', paddingVertical: spacing.sm },
  webChip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  webChipActive: {
    borderColor: colors.accent,
    backgroundColor: 'rgba(124,240,212,0.12)',
  },
  chipText: { color: colors.textMuted },
  chipTextActive: { color: colors.accent },
});
