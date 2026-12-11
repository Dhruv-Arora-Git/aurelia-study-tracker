export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function toLocalDateString(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function parseLocalDateString(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0);
}

/**
 * Returns the study date (YYYY-MM-DD) for a given epoch timestamp.
 * With default dayBoundaryHour = 4, 00:00–03:59 belongs to the previous calendar day.
 */
export function getStudyDateForTimestamp(
  timestampMs: number,
  dayBoundaryHour = 4
): string {
  const shifted = new Date(timestampMs - dayBoundaryHour * 3600 * 1000);
  return toLocalDateString(shifted);
}

export function getStudyDayBounds(
  studyDate: string,
  dayBoundaryHour = 4
): { startMs: number; endMs: number } {
  const base = parseLocalDateString(studyDate);
  const start = new Date(
    base.getFullYear(),
    base.getMonth(),
    base.getDate(),
    dayBoundaryHour,
    0,
    0,
    0
  );
  const end = new Date(
    base.getFullYear(),
    base.getMonth(),
    base.getDate() + 1,
    dayBoundaryHour,
    0,
    0,
    0
  );
  return {
    startMs: start.getTime(),
    endMs: end.getTime() - 1,
  };
}

export interface SplitDaySegment {
  studyDate: string;
  startedAt: number;
  endedAt: number;
  durationMs: number;
}

/**
 * Splits a completed session across study-day boundaries (e.g. 4:00 AM) if it spans midnight/4AM.
 * Distributes active duration proportionally when paused segments existed.
 */
export function splitIntervalByStudyDay(
  startedAt: number,
  endedAt: number,
  activeDurationMs: number,
  dayBoundaryHour = 4
): SplitDaySegment[] {
  if (endedAt <= startedAt || activeDurationMs <= 0) {
    return [];
  }

  const startDay = getStudyDateForTimestamp(startedAt, dayBoundaryHour);
  const endDay = getStudyDateForTimestamp(endedAt, dayBoundaryHour);

  if (startDay === endDay) {
    return [
      {
        studyDate: startDay,
        startedAt,
        endedAt,
        durationMs: activeDurationMs,
      },
    ];
  }

  const totalWallMs = endedAt - startedAt;
  const segments: { studyDate: string; startedAt: number; endedAt: number; wallMs: number }[] = [];
  let cursor = startedAt;

  while (cursor <= endedAt) {
    const day = getStudyDateForTimestamp(cursor, dayBoundaryHour);
    const { endMs } = getStudyDayBounds(day, dayBoundaryHour);
    const segEnd = Math.min(endedAt, endMs);
    const wallMs = Math.max(1, segEnd - cursor);
    segments.push({
      studyDate: day,
      startedAt: cursor,
      endedAt: segEnd,
      wallMs,
    });
    if (segEnd >= endedAt) break;
    cursor = endMs + 1;
  }

  const sumWall = segments.reduce((acc, s) => acc + s.wallMs, 0) || totalWallMs;
  let remainingDuration = activeDurationMs;

  return segments.map((seg, idx) => {
    const isLast = idx === segments.length - 1;
    const portion = isLast
      ? remainingDuration
      : Math.round((seg.wallMs / sumWall) * activeDurationMs);
    remainingDuration = Math.max(0, remainingDuration - portion);
    return {
      studyDate: seg.studyDate,
      startedAt: seg.startedAt,
      endedAt: seg.endedAt,
      durationMs: Math.max(0, portion),
    };
  }).filter((s) => s.durationMs > 0);
}

export function addDays(dateStr: string, delta: number): string {
  const d = parseLocalDateString(dateStr);
  d.setDate(d.getDate() + delta);
  return toLocalDateString(d);
}

export function compareStudyDates(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

export function getDateRangeList(startDate: string, endDate: string): string[] {
  if (startDate > endDate) return [];
  const result: string[] = [];
  let cur = startDate;
  let guard = 0;
  while (cur <= endDate && guard < 2000) {
    result.push(cur);
    cur = addDays(cur, 1);
    guard++;
  }
  return result;
}

/**
 * Returns Monday..Sunday bounds containing studyDate.
 */
export function getWeekBounds(studyDate: string): { startDate: string; endDate: string } {
  const d = parseLocalDateString(studyDate);
  const dayOfWeek = d.getDay(); // 0=Sun, 1=Mon..6=Sat
  const diffToMon = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const startDate = addDays(studyDate, diffToMon);
  const endDate = addDays(startDate, 6);
  return { startDate, endDate };
}

export function getMonthBounds(studyDate: string): { startDate: string; endDate: string } {
  const d = parseLocalDateString(studyDate);
  const start = new Date(d.getFullYear(), d.getMonth(), 1);
  const end = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  return {
    startDate: toLocalDateString(start),
    endDate: toLocalDateString(end),
  };
}

export function getYearBounds(studyDate: string): { startDate: string; endDate: string } {
  const d = parseLocalDateString(studyDate);
  return {
    startDate: `${d.getFullYear()}-01-01`,
    endDate: `${d.getFullYear()}-12-31`,
  };
}

export function formatStudyDateLong(studyDate: string): string {
  const d = parseLocalDateString(studyDate);
  return d.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatStudyDateShort(studyDate: string): string {
  const d = parseLocalDateString(studyDate);
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function formatDurationHMS(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;
}

export function formatDurationHM(ms: number): string {
  const totalMinutes = Math.max(0, Math.round(ms / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}

export function formatHoursDecimal(ms: number, decimals = 1): string {
  const hours = Math.max(0, ms) / 3600000;
  return `${hours.toFixed(decimals)}h`;
}

export function msToHours(ms: number): number {
  return Math.max(0, ms) / 3600000;
}

export function formatTime12h(timestampMs: number): string {
  return new Date(timestampMs)
    .toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    })
    .toLowerCase();
}

export function formatTimeRange(startedAt: number, endedAt: number): string {
  return `${formatTime12h(startedAt)} to ${formatTime12h(endedAt)}`;
}

