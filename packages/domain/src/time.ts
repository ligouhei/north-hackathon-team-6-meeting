import type { AvailabilityRuleSchedule, LocalPeriod } from './models.ts';

export const BUSINESS_TIMEZONE = 'Asia/Shanghai';

export function parseInstant(value: string): Date {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid instant: ${value}`);
  }
  return date;
}

export function toIso(date: Date): string {
  return date.toISOString();
}

export function toShanghaiDate(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: BUSINESS_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function parseShanghaiDate(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    throw new Error(`Invalid Shanghai date: ${value}`);
  }
  const [, year, month, day] = match;
  return new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
}

export function localDateToInstant(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    throw new Error(`Invalid Shanghai date: ${value}`);
  }
  const [, year, month, day] = match;
  return new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)) - 8 * 60 * 60 * 1000);
}

export function getShanghaiWeekday(date: Date): 0 | 1 | 2 | 3 | 4 | 5 | 6 {
  const weekday = new Intl.DateTimeFormat('en-US', {
    timeZone: BUSINESS_TIMEZONE,
    weekday: 'short',
  }).format(date);

  return ({ Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 })[weekday] as 0 | 1 | 2 | 3 | 4 | 5 | 6;
}

export function parseLocalTime(value: string): number {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) {
    throw new Error(`Invalid local time: ${value}`);
  }
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour === 24 && minute === 0) {
    return 1440;
  }
  if (hour > 23 || minute > 59) {
    throw new Error(`Invalid local time: ${value}`);
  }
  return hour * 60 + minute;
}

export function minutesToIso(date: Date, minutes: number): string {
  return toIso(new Date(date.getTime() + minutes * 60_000));
}

export function intervalMinutes(startAt: string, endAt: string): number {
  return Math.round((parseInstant(endAt).getTime() - parseInstant(startAt).getTime()) / 60_000);
}

export function isValidInterval(startAt: string, endAt: string): boolean {
  return parseInstant(startAt).getTime() < parseInstant(endAt).getTime();
}

export function isSameShanghaiDate(startAt: string, endAt: string): boolean {
  return toShanghaiDate(parseInstant(startAt)) === toShanghaiDate(parseInstant(endAt));
}

export function overlaps(
  leftStart: string,
  leftEnd: string,
  rightStart: string,
  rightEnd: string,
): boolean {
  const aStart = parseInstant(leftStart).getTime();
  const aEnd = parseInstant(leftEnd).getTime();
  const bStart = parseInstant(rightStart).getTime();
  const bEnd = parseInstant(rightEnd).getTime();
  return aStart < bEnd && bStart < aEnd;
}

export function containsInterval(
  rangeStart: string,
  rangeEnd: string,
  intervalStart: string,
  intervalEnd: string,
): boolean {
  const rangeStartMs = parseInstant(rangeStart).getTime();
  const rangeEndMs = parseInstant(rangeEnd).getTime();
  const intervalStartMs = parseInstant(intervalStart).getTime();
  const intervalEndMs = parseInstant(intervalEnd).getTime();
  return rangeStartMs <= intervalStartMs && intervalEndMs <= rangeEndMs;
}

export function periodToRange(date: Date, period: LocalPeriod): { start: string; end: string } {
  const startMinutes = parseLocalTime(period.startLocal);
  const endMinutes = parseLocalTime(period.endLocal);
  if (endMinutes <= startMinutes) {
    throw new Error(`Local period must end after it starts: ${period.startLocal}-${period.endLocal}`);
  }
  const localMidnight = localDateToInstant(toShanghaiDate(date));
  return {
    start: minutesToIso(localMidnight, startMinutes),
    end: minutesToIso(localMidnight, endMinutes),
  };
}

export function schedulePeriods(schedule: AvailabilityRuleSchedule): LocalPeriod[] {
  if ('allDay' in schedule && schedule.allDay) {
    return [{ startLocal: '00:00', endLocal: '24:00' }];
  }
  return schedule.periods;
}

export function scheduleOverlaps(
  date: Date,
  intervalStart: string,
  intervalEnd: string,
  schedule: AvailabilityRuleSchedule,
): boolean {
  const intervalDate = toShanghaiDate(date);
  if ('date' in schedule && schedule.date !== intervalDate) {
    return false;
  }
  if ('weekday' in schedule && schedule.weekday !== getShanghaiWeekday(date)) {
    return false;
  }

  return schedulePeriods(schedule).some((period) => {
    const range = periodToRange(date, period);
    return overlaps(range.start, range.end, intervalStart, intervalEnd);
  });
}
