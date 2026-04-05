import { Pressable, StyleSheet, View } from 'react-native';

import { BodyText, CaptionText } from '@/components/aurora/ThemedText';
import { colors, radii, spacing } from '@/constants/theme';
import { dateKeyLocal } from '@/lib/format';

const WEEK_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function daysInMonth(year: number, monthIndex: number) {
  return new Date(year, monthIndex + 1, 0).getDate();
}

function buildCells(year: number, monthIndex: number): (number | null)[] {
  const first = new Date(year, monthIndex, 1);
  const pad = first.getDay();
  const n = daysInMonth(year, monthIndex);
  const cells: (number | null)[] = [];
  for (let i = 0; i < pad; i++) cells.push(null);
  for (let d = 1; d <= n; d++) cells.push(d);
  return cells;
}

type Props = {
  visibleMonth: Date;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  selectedDayKey: string | null;
  onSelectDay: (dayKey: string) => void;
  markedDayKeys: Set<string>;
};

export function AgendaMonthGrid({
  visibleMonth,
  onPrevMonth,
  onNextMonth,
  selectedDayKey,
  onSelectDay,
  markedDayKeys,
}: Props) {
  const y = visibleMonth.getFullYear();
  const m = visibleMonth.getMonth();
  const cells = buildCells(y, m);
  const todayKey = dateKeyLocal(new Date());

  const title = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(visibleMonth);

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Pressable onPress={onPrevMonth} hitSlop={12} style={styles.navHit}>
          <CaptionText style={styles.nav}>‹</CaptionText>
        </Pressable>
        <BodyText style={styles.title}>{title}</BodyText>
        <Pressable onPress={onNextMonth} hitSlop={12} style={styles.navHit}>
          <CaptionText style={styles.nav}>›</CaptionText>
        </Pressable>
      </View>
      <View style={styles.weekRow}>
        {WEEK_LABELS.map((l, i) => (
          <View key={`${l}-${i}`} style={styles.weekCell}>
            <CaptionText style={styles.weekLabel}>{l}</CaptionText>
          </View>
        ))}
      </View>
      <View style={styles.grid}>
        {cells.map((d, idx) => {
          if (d == null) {
            return <View key={`e-${idx}`} style={styles.dayCell} />;
          }
          const dayKey = dateKeyLocal(new Date(y, m, d));
          const marked = markedDayKeys.has(dayKey);
          const selected = selectedDayKey === dayKey;
          const today = dayKey === todayKey;
          return (
            <Pressable
              key={dayKey}
              onPress={() => onSelectDay(dayKey)}
              style={[styles.dayCell, styles.dayHit, selected && styles.daySelected, today && !selected && styles.dayToday]}>
              <CaptionText style={[styles.dayNum, selected && styles.dayNumSelected]}>{d}</CaptionText>
              {marked ? <View style={styles.dot} /> : <View style={styles.dotPlaceholder} />}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: spacing.md },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  navHit: { paddingHorizontal: spacing.sm, paddingVertical: 4 },
  nav: { fontSize: 22, color: colors.accent, fontFamily: 'DMSans_700Bold' },
  title: { fontFamily: 'Syne_600SemiBold', color: colors.text, fontSize: 16 },
  weekRow: { flexDirection: 'row', marginBottom: 4 },
  weekCell: { flex: 1, alignItems: 'center' },
  weekLabel: { color: colors.textDim, fontSize: 11 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCell: {
    width: '14.28%',
    aspectRatio: 1,
    maxHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayHit: {
    borderRadius: radii.md,
  },
  daySelected: {
    backgroundColor: 'rgba(124,240,212,0.2)',
    borderWidth: 1,
    borderColor: colors.accent,
  },
  dayToday: {
    borderWidth: 1,
    borderColor: colors.border,
  },
  dayNum: { color: colors.text, fontFamily: 'DMSans_500Medium' },
  dayNumSelected: { color: colors.accent, fontFamily: 'DMSans_700Bold' },
  dot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.accent,
    marginTop: 2,
  },
  dotPlaceholder: { height: 6, marginTop: 2 },
});
