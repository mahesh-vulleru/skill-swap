/**
 * Timezone-aware weekly availability & session slot overlap service.
 *
 * Default Timezone Policy:
 * When a user's `timezone` (and any explicit timezone token in their `availability` string)
 * is missing, empty, or unparseable, `DEFAULT_TIMEZONE` ('UTC') is used deterministically
 * rather than guessing from profile location or host environment timezone.
 */

export const DEFAULT_TIMEZONE = 'UTC';

export const MINUTES_PER_DAY = 24 * 60; // 1440
export const MINUTES_PER_WEEK = 7 * MINUTES_PER_DAY; // 10080

export interface IAvailabilitySlot {
  day: number | string; // 0 (Sun) - 6 (Sat), or weekday name/abbreviation
  startTime: string; // 'HH:mm'
  endTime: string; // 'HH:mm'
  timezone?: string;
}

export interface IAvailabilityProfile {
  availability?: string | null;
  timezone?: string | null;
  availabilitySlots?: IAvailabilitySlot[] | null;
}

export interface WeeklyInterval {
  start: number; // Inclusive minute offset in [0, 10080)
  end: number; // Exclusive minute offset in (0, 10080]
}

export interface OverlappingWindowUtc {
  day: string;
  weekday: number;
  startTime: string;
  endTime: string;
  durationMinutes: number;
}

export interface AvailabilityOverlapResult {
  score: number; // Normalized [0, 1]
  overlapMinutes: number;
  totalMinutesA: number;
  totalMinutesB: number;
  resolvedTimezoneA: string;
  resolvedTimezoneB: string;
  overlappingWindowsUtc: OverlappingWindowUtc[];
}

export interface TimezoneSpec {
  kind: 'iana' | 'fixed';
  timeZone: string;
  offsetMinutes?: number;
  usedDefault: boolean;
}

const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

const DAY_TOKEN_MAP: Record<string, number> = {
  sun: 0,
  sunday: 0,
  mon: 1,
  monday: 1,
  tue: 2,
  tues: 2,
  tuesday: 2,
  wed: 3,
  wednesday: 3,
  thu: 4,
  thur: 4,
  thurs: 4,
  thursday: 4,
  fri: 5,
  friday: 5,
  sat: 6,
  saturday: 6,
};

const FIXED_TZ_OFFSETS: Record<string, number> = {
  UTC: 0,
  GMT: 0,
  Z: 0,
  PST: -480,
  PDT: -420,
  MST: -420,
  MDT: -360,
  CST: -360,
  CDT: -300,
  EST: -300,
  EDT: -240,
  IST: 330,
  CET: 60,
  CEST: 120,
  JST: 540,
  AEST: 600,
  AEDT: 660,
};

const TZ_ALIAS_TO_IANA: Record<string, string> = {
  PT: 'America/Los_Angeles',
  MT: 'America/Denver',
  CT: 'America/Chicago',
  ET: 'America/New_York',
};

const DEFAULT_REFERENCE_DATE = new Date('2026-01-04T12:00:00.000Z'); // Sunday reference week

const formatterCache = new Map<string, Intl.DateTimeFormat>();

const getPartFormatter = (timeZone: string): Intl.DateTimeFormat => {
  let fmt = formatterCache.get(timeZone);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
    formatterCache.set(timeZone, fmt);
  }
  return fmt;
};

export const isValidIanaTimeZone = (timeZone: string): boolean => {
  if (!timeZone || typeof timeZone !== 'string') return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: timeZone.trim() });
    return true;
  } catch {
    return false;
  }
};

const parseNumericUtcOffset = (raw: string): number | null => {
  const match = raw.match(/^(?:UTC|GMT)?\s*([+-])\s*(\d{1,2})(?::?(\d{2}))?$/i);
  if (!match) return null;
  const sign = match[1] === '-' ? -1 : 1;
  const hours = parseInt(match[2], 10);
  const mins = match[3] ? parseInt(match[3], 10) : 0;
  if (!Number.isFinite(hours) || !Number.isFinite(mins) || hours > 14 || mins >= 60) {
    return null;
  }
  return sign * (hours * 60 + mins);
};

/**
 * Resolves a timezone string (IANA identifier, standard abbreviation, or UTC±HH:MM offset)
 * into a deterministic TimezoneSpec. Falls back explicitly to DEFAULT_TIMEZONE ('UTC')
 * when missing or unparseable.
 */
export const resolveTimezoneSpec = (rawTimezone?: string | null): TimezoneSpec => {
  if (!rawTimezone || typeof rawTimezone !== 'string' || rawTimezone.trim() === '') {
    return { kind: 'fixed', timeZone: DEFAULT_TIMEZONE, offsetMinutes: 0, usedDefault: true };
  }

  const trimmed = rawTimezone.trim();
  const upper = trimmed.toUpperCase();

  if (Object.prototype.hasOwnProperty.call(FIXED_TZ_OFFSETS, upper)) {
    return {
      kind: 'fixed',
      timeZone: upper === 'Z' ? DEFAULT_TIMEZONE : upper,
      offsetMinutes: FIXED_TZ_OFFSETS[upper],
      usedDefault: false,
    };
  }

  if (Object.prototype.hasOwnProperty.call(TZ_ALIAS_TO_IANA, upper)) {
    const iana = TZ_ALIAS_TO_IANA[upper];
    return { kind: 'iana', timeZone: iana, usedDefault: false };
  }

  const numericOffset = parseNumericUtcOffset(trimmed);
  if (numericOffset !== null) {
    const sign = numericOffset >= 0 ? '+' : '-';
    const abs = Math.abs(numericOffset);
    const hh = String(Math.floor(abs / 60)).padStart(2, '0');
    const mm = String(abs % 60).padStart(2, '0');
    return {
      kind: 'fixed',
      timeZone: `UTC${sign}${hh}:${mm}`,
      offsetMinutes: numericOffset,
      usedDefault: false,
    };
  }

  if (trimmed.includes('/') && isValidIanaTimeZone(trimmed)) {
    return { kind: 'iana', timeZone: trimmed, usedDefault: false };
  }

  return { kind: 'fixed', timeZone: DEFAULT_TIMEZONE, offsetMinutes: 0, usedDefault: true };
};

export const resolveTimezone = (rawTimezone?: string | null): string =>
  resolveTimezoneSpec(rawTimezone).timeZone;

/**
 * Computes exact UTC offset in minutes (local - UTC) for a given instant,
 * handling Daylight Saving Time transitions and fractional-hour timezones.
 */
export const getTimeZoneOffsetMinutes = (spec: TimezoneSpec, utcDate: Date): number => {
  if (spec.kind === 'fixed') {
    return spec.offsetMinutes ?? 0;
  }

  const parts = getPartFormatter(spec.timeZone).formatToParts(utcDate);
  const map: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      map[part.type] = parseInt(part.value, 10);
    }
  }

  const localHour = map.hour === 24 ? 0 : map.hour;
  const localAsUtcMs = Date.UTC(
    map.year,
    map.month - 1,
    map.day,
    localHour,
    map.minute,
    map.second
  );
  const utcSecondsMs = Math.floor(utcDate.getTime() / 1000) * 1000;
  return Math.round((localAsUtcMs - utcSecondsMs) / 60000);
};

/**
 * Converts a local calendar date & wall-clock time in a given timezone to UTC epoch ms
 * using two-pass DST offset refinement.
 */
export const localDateTimeToUtcMs = (
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  rawTimezone?: string | null
): number => {
  const spec = resolveTimezoneSpec(rawTimezone);
  const guessUtcMs = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  const offset1 = getTimeZoneOffsetMinutes(spec, new Date(guessUtcMs));
  const candidate1 = guessUtcMs - offset1 * 60000;

  if (spec.kind === 'fixed') {
    return candidate1;
  }

  const offset2 = getTimeZoneOffsetMinutes(spec, new Date(candidate1));
  if (offset2 !== offset1) {
    return guessUtcMs - offset2 * 60000;
  }
  return candidate1;
};

const parseDayValue = (day: number | string): number | null => {
  if (typeof day === 'number') {
    return Number.isInteger(day) && day >= 0 && day <= 6 ? day : null;
  }
  if (typeof day === 'string') {
    const norm = day.trim().toLowerCase();
    if (/^[0-6]$/.test(norm)) return parseInt(norm, 10);
    return DAY_TOKEN_MAP[norm] ?? null;
  }
  return null;
};

const parseClockToMinutes = (raw: string, allow24 = false): number | null => {
  const match = raw.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i);
  if (!match) return null;

  let hours = parseInt(match[1], 10);
  const minutes = match[2] ? parseInt(match[2], 10) : 0;
  const meridiem = match[3]?.toLowerCase();

  if (!Number.isFinite(hours) || !Number.isFinite(minutes) || minutes < 0 || minutes > 59) {
    return null;
  }

  if (meridiem) {
    if (hours < 1 || hours > 12) return null;
    if (meridiem === 'am') {
      hours = hours === 12 ? 0 : hours;
    } else {
      hours = hours === 12 ? 12 : hours + 12;
    }
  } else {
    if (allow24 && hours === 24 && minutes === 0) {
      return MINUTES_PER_DAY;
    }
    if (hours < 0 || hours > 23) return null;
  }

  return hours * 60 + minutes;
};

const formatMinuteOfDay = (minuteOfDay: number): string => {
  const clamped = Math.max(0, Math.min(MINUTES_PER_DAY, Math.round(minuteOfDay)));
  const hh = String(Math.floor(clamped / 60)).padStart(2, '0');
  const mm = String(clamped % 60).padStart(2, '0');
  return `${hh}:${mm}`;
};

const extractTimezoneFromClause = (clause: string): { cleaned: string; timezone?: string } => {
  // Check for IANA timezone like America/Los_Angeles or Europe/London
  const ianaMatch = clause.match(/\b([A-Za-z_]+\/[A-Za-z0-9_+-]+)\b/);
  if (ianaMatch && isValidIanaTimeZone(ianaMatch[1])) {
    return {
      cleaned: clause.replace(ianaMatch[0], ' ').trim(),
      timezone: ianaMatch[1],
    };
  }

  // Check for numeric UTC/GMT offset like UTC+05:30 or GMT-4
  const offsetMatch = clause.match(/\b((?:UTC|GMT)\s*[+-]\s*\d{1,2}(?::?\d{2})?)\b/i);
  if (offsetMatch && parseNumericUtcOffset(offsetMatch[1]) !== null) {
    return {
      cleaned: clause.replace(offsetMatch[0], ' ').trim(),
      timezone: offsetMatch[1].replace(/\s+/g, ''),
    };
  }

  // Check for known abbreviations (PST, EST, UTC, PT, etc.)
  const abbrMatch = clause.match(/\b(UTC|GMT|PST|PDT|MST|MDT|CST|CDT|EST|EDT|IST|CET|CEST|JST|AEST|AEDT|PT|MT|CT|ET)\b/i);
  if (abbrMatch) {
    return {
      cleaned: clause.replace(abbrMatch[0], ' ').trim(),
      timezone: abbrMatch[1].toUpperCase(),
    };
  }

  return { cleaned: clause };
};

const expandDaysInClause = (clause: string): number[] => {
  const days = new Set<number>();
  const lower = clause.toLowerCase();

  if (/\b(daily|every\s*day|all\s*week|full\s*time|flexible|anytime)\b/.test(lower)) {
    return [0, 1, 2, 3, 4, 5, 6];
  }
  if (/\bweekdays?\b/.test(lower)) {
    [1, 2, 3, 4, 5].forEach((d) => days.add(d));
  }
  if (/\bweekends?\b/.test(lower)) {
    [0, 6].forEach((d) => days.add(d));
  }

  // Day ranges such as Mon-Fri or Saturday to Sunday
  const rangeRegex = /\b(sun(?:day)?|mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?)\s*(?:-|to|through)\s*(sun(?:day)?|mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?)\b/gi;
  let rangeMatch: RegExpExecArray | null;
  while ((rangeMatch = rangeRegex.exec(lower)) !== null) {
    const startDay = DAY_TOKEN_MAP[rangeMatch[1]];
    const endDay = DAY_TOKEN_MAP[rangeMatch[2]];
    if (startDay !== undefined && endDay !== undefined) {
      let cur = startDay;
      for (let i = 0; i < 7; i += 1) {
        days.add(cur);
        if (cur === endDay) break;
        cur = (cur + 1) % 7;
      }
    }
  }

  // Individual day names
  const singleRegex = /\b(sun(?:day)?|mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?)\b/gi;
  let singleMatch: RegExpExecArray | null;
  while ((singleMatch = singleRegex.exec(lower)) !== null) {
    const d = DAY_TOKEN_MAP[singleMatch[1]];
    if (d !== undefined) days.add(d);
  }

  return Array.from(days).sort((a, b) => a - b);
};

const extractTimeWindowFromClause = (
  clause: string
): { startMin: number; endMin: number } | null => {
  const lower = clause.toLowerCase();

  // Explicit time range: "5-8 PM", "10 AM - 4 PM", "10:00-11:00", "09:30 to 17:00"
  const rangeMatch = clause.match(
    /\b(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)\s*(?:-|–|—|to)\s*(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)\b/i
  );
  if (rangeMatch) {
    let rawStart = rangeMatch[1].trim();
    const rawEnd = rangeMatch[2].trim();
    const startHasMeridiem = /(am|pm)$/i.test(rawStart);
    const endMeridiemMatch = rawEnd.match(/(am|pm)$/i);

    // Handle "5-8 PM" where meridiem appears only at end
    if (!startHasMeridiem && endMeridiemMatch) {
      const startHourOnly = parseInt(rawStart.split(':')[0], 10);
      const endMinCandidate = parseClockToMinutes(rawEnd, true);
      const candidateWithMeridiem = parseClockToMinutes(`${rawStart} ${endMeridiemMatch[1]}`, false);
      if (
        Number.isFinite(startHourOnly) &&
        startHourOnly >= 1 &&
        startHourOnly <= 12 &&
        candidateWithMeridiem !== null &&
        endMinCandidate !== null
      ) {
        rawStart = candidateWithMeridiem < endMinCandidate ? `${rawStart} ${endMeridiemMatch[1]}` : `${rawStart} am`;
      }
    }

    const startMin = parseClockToMinutes(rawStart, false);
    const endMin = parseClockToMinutes(rawEnd, true);
    if (startMin !== null && endMin !== null && startMin !== endMin) {
      return { startMin, endMin };
    }
  }

  // Relative phrases: "after 6 PM", "before 12 PM"
  const afterMatch = clause.match(/\bafter\s+(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)\b/i);
  if (afterMatch) {
    const startMin = parseClockToMinutes(afterMatch[1], false);
    if (startMin !== null && startMin < 22 * 60) {
      return { startMin, endMin: 22 * 60 };
    }
    if (startMin !== null && startMin < MINUTES_PER_DAY) {
      return { startMin, endMin: MINUTES_PER_DAY };
    }
  }

  const beforeMatch = clause.match(/\bbefore\s+(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)\b/i);
  if (beforeMatch) {
    const endMin = parseClockToMinutes(beforeMatch[1], false);
    if (endMin !== null && endMin > 8 * 60) {
      return { startMin: 8 * 60, endMin };
    }
    if (endMin !== null && endMin > 0) {
      return { startMin: 0, endMin };
    }
  }

  if (/\bmornings?\b/.test(lower)) return { startMin: 8 * 60, endMin: 12 * 60 };
  if (/\bafternoons?\b/.test(lower)) return { startMin: 12 * 60, endMin: 17 * 60 };
  if (/\bevenings?\b/.test(lower)) return { startMin: 17 * 60, endMin: 21 * 60 };
  if (/\b(full\s*time|flexible|anytime)\b/.test(lower)) return { startMin: 9 * 60, endMin: 18 * 60 };

  return null;
};

interface LocalSlotMinutes {
  day: number; // 0..6
  startMin: number; // 0..1439
  endMin: number; // 1..1440 (may be <= startMin before overnight split)
  timezone?: string;
}

const parseAvailabilityStringToLocalSlots = (
  availability: string,
  fallbackTimezone?: string | null
): LocalSlotMinutes[] => {
  const trimmed = availability.trim();
  if (!trimmed) return [];

  const rawChunks = trimmed
    .split(/[;,]/)
    .map((c) => c.trim())
    .filter(Boolean);

  const slots: LocalSlotMinutes[] = [];
  let pendingDays: number[] = [];

  for (let i = 0; i < rawChunks.length; i += 1) {
    const { cleaned, timezone } = extractTimezoneFromClause(rawChunks[i]);
    const clauseDays = expandDaysInClause(cleaned);
    const timeWindow = extractTimeWindowFromClause(cleaned);
    const hasMoreChunks = i < rawChunks.length - 1;

    // Carry day-only tokens like "Mon, Wed, Fri 5-8 PM PST" forward to the timed clause
    if (clauseDays.length > 0 && !timeWindow && hasMoreChunks) {
      const nextChunk = rawChunks[i + 1];
      const nextDays = expandDaysInClause(nextChunk);
      const nextTime = extractTimeWindowFromClause(nextChunk);
      if (nextTime || nextDays.length > 0) {
        pendingDays = Array.from(new Set([...pendingDays, ...clauseDays]));
        continue;
      }
    }

    const effectiveDays = Array.from(new Set([...pendingDays, ...clauseDays])).sort((a, b) => a - b);
    pendingDays = [];

    if (!timeWindow && effectiveDays.length === 0) {
      continue;
    }

    const resolvedDays = effectiveDays.length > 0 ? effectiveDays : [0, 1, 2, 3, 4, 5, 6];
    const resolvedWindow = timeWindow ?? { startMin: 9 * 60, endMin: 21 * 60 };
    const slotTz = timezone ?? fallbackTimezone ?? undefined;

    for (const day of resolvedDays) {
      slots.push({
        day,
        startMin: resolvedWindow.startMin,
        endMin: resolvedWindow.endMin,
        timezone: slotTz,
      });
    }
  }

  return slots;
};

const normalizeStructuredSlots = (
  structured: IAvailabilitySlot[],
  fallbackTimezone?: string | null
): LocalSlotMinutes[] => {
  const out: LocalSlotMinutes[] = [];
  for (const slot of structured) {
    if (!slot) continue;
    const day = parseDayValue(slot.day);
    if (day === null) continue;
    const startMin = parseClockToMinutes(slot.startTime, false);
    const endMin = parseClockToMinutes(slot.endTime, true);
    if (startMin === null || endMin === null || startMin === endMin) continue;

    out.push({
      day,
      startMin,
      endMin,
      timezone: slot.timezone ?? fallbackTimezone ?? undefined,
    });
  }
  return out;
};

const addWrappedWeeklyInterval = (target: WeeklyInterval[], rawStart: number, rawEnd: number): void => {
  if (!Number.isFinite(rawStart) || !Number.isFinite(rawEnd) || rawEnd <= rawStart) return;

  // Normalize start into [0, MINUTES_PER_WEEK)
  let start = ((rawStart % MINUTES_PER_WEEK) + MINUTES_PER_WEEK) % MINUTES_PER_WEEK;
  let duration = Math.min(MINUTES_PER_WEEK, rawEnd - rawStart);

  while (duration > 0) {
    const chunk = Math.min(duration, MINUTES_PER_WEEK - start);
    target.push({ start, end: start + chunk });
    duration -= chunk;
    start = 0;
  }
};

export const mergeWeeklyIntervals = (intervals: WeeklyInterval[]): WeeklyInterval[] => {
  if (intervals.length === 0) return [];
  const sorted = [...intervals].sort((a, b) => a.start - b.start || a.end - b.end);
  const merged: WeeklyInterval[] = [{ ...sorted[0] }];

  for (let i = 1; i < sorted.length; i += 1) {
    const current = sorted[i];
    const last = merged[merged.length - 1];
    if (current.start <= last.end) {
      last.end = Math.max(last.end, current.end);
    } else {
      merged.push({ ...current });
    }
  }

  return merged;
};

const getOffsetForWeekdayInReferenceWeek = (
  spec: TimezoneSpec,
  weekday: number,
  referenceDate: Date
): number => {
  if (spec.kind === 'fixed') {
    return spec.offsetMinutes ?? 0;
  }

  const refUtcDay = referenceDate.getUTCDay();
  const diffDays = weekday - refUtcDay;
  const targetDayUtc = new Date(
    Date.UTC(
      referenceDate.getUTCFullYear(),
      referenceDate.getUTCMonth(),
      referenceDate.getUTCDate() + diffDays,
      12,
      0,
      0
    )
  );
  return getTimeZoneOffsetMinutes(spec, targetDayUtc);
};

/**
 * Converts a user's availability profile (structured slots or legacy display string)
 * into merged UTC weekly intervals in [0, 10080).
 */
export const buildWeeklyUtcIntervals = (
  profile: IAvailabilityProfile,
  referenceDate: Date = DEFAULT_REFERENCE_DATE
): { intervals: WeeklyInterval[]; resolvedTimezone: string } => {
  let localSlots: LocalSlotMinutes[] = [];
  let explicitInlineTz: string | undefined;

  if (Array.isArray(profile.availabilitySlots) && profile.availabilitySlots.length > 0) {
    localSlots = normalizeStructuredSlots(profile.availabilitySlots, profile.timezone);
  } else if (typeof profile.availability === 'string' && profile.availability.trim().length > 0) {
    const extracted = extractTimezoneFromClause(profile.availability);
    explicitInlineTz = extracted.timezone;
    localSlots = parseAvailabilityStringToLocalSlots(profile.availability, profile.timezone);
  }

  const resolvedTimezone = resolveTimezone(profile.timezone ?? explicitInlineTz);
  if (localSlots.length === 0) {
    return { intervals: [], resolvedTimezone };
  }

  const rawUtcIntervals: WeeklyInterval[] = [];

  for (const slot of localSlots) {
    const slotSpec = resolveTimezoneSpec(slot.timezone ?? resolvedTimezone);
    const offsetMinutes = getOffsetForWeekdayInReferenceWeek(slotSpec, slot.day, referenceDate);

    // Handle overnight local slots like 22:00 - 02:00
    const durationMinutes =
      slot.endMin > slot.startMin
        ? slot.endMin - slot.startMin
        : MINUTES_PER_DAY - slot.startMin + slot.endMin;

    const localStartWeekMin = slot.day * MINUTES_PER_DAY + slot.startMin;
    const utcStart = localStartWeekMin - offsetMinutes;
    const utcEnd = utcStart + durationMinutes;

    addWrappedWeeklyInterval(rawUtcIntervals, utcStart, utcEnd);
  }

  return {
    intervals: mergeWeeklyIntervals(rawUtcIntervals),
    resolvedTimezone,
  };
};

const sumIntervalMinutes = (intervals: WeeklyInterval[]): number =>
  intervals.reduce((sum, iv) => sum + Math.max(0, iv.end - iv.start), 0);

const formatUtcWindows = (intervals: WeeklyInterval[]): OverlappingWindowUtc[] => {
  const windows: OverlappingWindowUtc[] = [];
  for (const iv of intervals) {
    let cursor = iv.start;
    while (cursor < iv.end) {
      const weekday = Math.floor(cursor / MINUTES_PER_DAY) % 7;
      const dayEnd = (Math.floor(cursor / MINUTES_PER_DAY) + 1) * MINUTES_PER_DAY;
      const segmentEnd = Math.min(iv.end, dayEnd);
      const startOfDayMin = cursor % MINUTES_PER_DAY;
      const endOfDayMin = segmentEnd === dayEnd ? MINUTES_PER_DAY : segmentEnd % MINUTES_PER_DAY;

      windows.push({
        day: WEEKDAY_NAMES[weekday],
        weekday,
        startTime: formatMinuteOfDay(startOfDayMin),
        endTime: formatMinuteOfDay(endOfDayMin),
        durationMinutes: segmentEnd - cursor,
      });
      cursor = segmentEnd;
    }
  }
  return windows;
};

/**
 * Computes exact recurring weekly overlap between two availability profiles across weekdays
 * and timezones. Adjacent boundaries (e.g., 10:00-11:00 vs 11:00-12:00) return 0 overlap.
 */
export const computeAvailabilityOverlap = (
  profileA?: IAvailabilityProfile | null,
  profileB?: IAvailabilityProfile | null,
  referenceDate: Date = DEFAULT_REFERENCE_DATE
): AvailabilityOverlapResult => {
  const resolvedA = buildWeeklyUtcIntervals(profileA ?? {}, referenceDate);
  const resolvedB = buildWeeklyUtcIntervals(profileB ?? {}, referenceDate);

  const totalMinutesA = sumIntervalMinutes(resolvedA.intervals);
  const totalMinutesB = sumIntervalMinutes(resolvedB.intervals);

  if (totalMinutesA === 0 || totalMinutesB === 0) {
    return {
      score: 0,
      overlapMinutes: 0,
      totalMinutesA,
      totalMinutesB,
      resolvedTimezoneA: resolvedA.resolvedTimezone,
      resolvedTimezoneB: resolvedB.resolvedTimezone,
      overlappingWindowsUtc: [],
    };
  }

  const overlaps: WeeklyInterval[] = [];
  let i = 0;
  let j = 0;

  while (i < resolvedA.intervals.length && j < resolvedB.intervals.length) {
    const a = resolvedA.intervals[i];
    const b = resolvedB.intervals[j];

    const start = Math.max(a.start, b.start);
    const end = Math.min(a.end, b.end);

    if (end > start) {
      overlaps.push({ start, end });
    }

    if (a.end < b.end) {
      i += 1;
    } else {
      j += 1;
    }
  }

  const mergedOverlaps = mergeWeeklyIntervals(overlaps);
  const overlapMinutes = sumIntervalMinutes(mergedOverlaps);
  const denominator = Math.min(totalMinutesA, totalMinutesB);
  const score = denominator > 0 ? Math.min(1, Math.max(0, overlapMinutes / denominator)) : 0;

  return {
    score,
    overlapMinutes,
    totalMinutesA,
    totalMinutesB,
    resolvedTimezoneA: resolvedA.resolvedTimezone,
    resolvedTimezoneB: resolvedB.resolvedTimezone,
    overlappingWindowsUtc: formatUtcWindows(mergedOverlaps),
  };
};

export interface UtcSessionInterval {
  startMs: number;
  endMs: number;
  resolvedTimezone: string;
}

/**
 * Converts a session date ('YYYY-MM-DD'), time ('HH:mm'), durationMinutes, and optional timezone
 * into an exact UTC epoch interval [startMs, endMs) using DST-safe local-to-UTC resolution.
 */
export const toUtcSessionInterval = (
  date: string,
  time: string,
  durationMinutes: number,
  rawTimezone?: string | null
): UtcSessionInterval | null => {
  if (typeof date !== 'string' || typeof time !== 'string') return null;
  const dateMatch = date.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const timeMatch = time.trim().match(/^(\d{2}):(\d{2})$/);
  if (!dateMatch || !timeMatch) return null;

  const year = parseInt(dateMatch[1], 10);
  const month = parseInt(dateMatch[2], 10);
  const day = parseInt(dateMatch[3], 10);
  const hour = parseInt(timeMatch[1], 10);
  const minute = parseInt(timeMatch[2], 10);

  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59 ||
    !Number.isFinite(durationMinutes) ||
    durationMinutes <= 0
  ) {
    return null;
  }

  const checkDate = new Date(Date.UTC(year, month - 1, day));
  if (
    checkDate.getUTCFullYear() !== year ||
    checkDate.getUTCMonth() !== month - 1 ||
    checkDate.getUTCDate() !== day
  ) {
    return null;
  }

  const spec = resolveTimezoneSpec(rawTimezone);
  const startMs = localDateTimeToUtcMs(year, month, day, hour, minute, rawTimezone);
  const endMs = startMs + durationMinutes * 60000;

  return {
    startMs,
    endMs,
    resolvedTimezone: spec.timeZone,
  };
};

/**
 * Half-open UTC interval overlap check: adjacent intervals [t0, t1) and [t1, t2) do NOT overlap.
 */
export const doUtcIntervalsOverlap = (
  aStartMs: number,
  aEndMs: number,
  bStartMs: number,
  bEndMs: number
): boolean => aStartMs < bEndMs && bStartMs < aEndMs;

export interface SessionAvailabilityCheck {
  valid: boolean;
  sessionUtc: UtcSessionInterval | null;
  partnerAvailable: boolean;
  userAvailable: boolean;
  overlapWithPartnerMinutes: number;
  reason?: string;
}

/**
 * Validates whether a specific booked session window overlaps with the partner's (and caller's)
 * recurring weekly availability on the session's exact calendar date (DST-safe).
 */
export const validateSessionAgainstAvailability = (params: {
  date: string;
  time: string;
  durationMinutes: number;
  timezone?: string | null;
  partnerProfile?: IAvailabilityProfile | null;
  userProfile?: IAvailabilityProfile | null;
}): SessionAvailabilityCheck => {
  const sessionUtc = toUtcSessionInterval(
    params.date,
    params.time,
    params.durationMinutes,
    params.timezone
  );

  if (!sessionUtc) {
    return {
      valid: false,
      sessionUtc: null,
      partnerAvailable: false,
      userAvailable: false,
      overlapWithPartnerMinutes: 0,
      reason: 'Invalid session date, time, or duration.',
    };
  }

  const startDate = new Date(sessionUtc.startMs);
  const startWeekMinute =
    startDate.getUTCDay() * MINUTES_PER_DAY +
    startDate.getUTCHours() * 60 +
    startDate.getUTCMinutes();

  const sessionWeeklyIntervals: WeeklyInterval[] = [];
  addWrappedWeeklyInterval(
    sessionWeeklyIntervals,
    startWeekMinute,
    startWeekMinute + params.durationMinutes
  );

  const partnerWeekly = buildWeeklyUtcIntervals(params.partnerProfile ?? {}, startDate);
  const userWeekly = buildWeeklyUtcIntervals(params.userProfile ?? {}, startDate);

  const measureFit = (targetIntervals: WeeklyInterval[]): number => {
    let matched = 0;
    for (const s of sessionWeeklyIntervals) {
      for (const t of targetIntervals) {
        const overlap = Math.min(s.end, t.end) - Math.max(s.start, t.start);
        if (overlap > 0) matched += overlap;
      }
    }
    return matched;
  };

  const partnerOverlapMin =
    partnerWeekly.intervals.length === 0 ? params.durationMinutes : measureFit(partnerWeekly.intervals);
  const userOverlapMin =
    userWeekly.intervals.length === 0 ? params.durationMinutes : measureFit(userWeekly.intervals);

  const partnerAvailable =
    partnerWeekly.intervals.length === 0 || partnerOverlapMin >= params.durationMinutes;
  const userAvailable =
    userWeekly.intervals.length === 0 || userOverlapMin >= params.durationMinutes;

  return {
    valid: partnerAvailable,
    sessionUtc,
    partnerAvailable,
    userAvailable,
    overlapWithPartnerMinutes: partnerOverlapMin,
    ...(partnerAvailable
      ? {}
      : {
          reason: `Requested slot (${params.date} ${params.time} ${sessionUtc.resolvedTimezone}) falls outside the partner's available hours.`,
        }),
  };
};
