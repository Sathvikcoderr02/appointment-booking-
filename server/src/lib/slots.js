/**
 * Build slot start times between workStartHour and workEndHour (local server TZ)
 * for the next `numDays` calendar days, respecting activeDays (getDay() values).
 */
export function generateSlotStarts({ fromDate, numDays, workStartHour, workEndHour, slotMinutes, activeDays }) {
  const slots = [];
  const dayMs = 24 * 60 * 60 * 1000;
  const start = new Date(fromDate);
  start.setHours(0, 0, 0, 0);

  for (let d = 0; d < numDays; d++) {
    const day = new Date(start.getTime() + d * dayMs);
    const dow = day.getDay();
    if (!activeDays.includes(dow)) continue;

    const slotMs = slotMinutes * 60 * 1000;
    let cursor = new Date(day);
    cursor.setHours(workStartHour, 0, 0, 0);
    const endLimit = new Date(day);
    endLimit.setHours(workEndHour, 0, 0, 0);

    while (cursor.getTime() + slotMs <= endLimit.getTime()) {
      slots.push(new Date(cursor));
      cursor = new Date(cursor.getTime() + slotMs);
    }
  }

  return slots;
}
