/**
 * Campus timezone helpers so "today" and late-cutoff rules work consistently
 * regardless of whether the Node.js server runs in UTC (Vercel) or local time.
 */

export const DEFAULT_CAMPUS_TIMEZONE = "Asia/Karachi";

export function isValidTimeZone(tz: string): boolean {
  try {
    Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

function getCampusParts(date: Date, timeZone: string) {
  const safeTz = isValidTimeZone(timeZone) ? timeZone : DEFAULT_CAMPUS_TIMEZONE;
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone: safeTz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  const parts: Record<string, number> = {};
  for (const part of dtf.formatToParts(date)) {
    if (part.type !== "literal") {
      parts[part.type] = Number(part.value);
    }
  }

  const hour = parts.hour === 24 ? 0 : parts.hour;
  return {
    year: parts.year,
    month: parts.month,
    day: parts.day,
    hour,
    minute: parts.minute,
    second: parts.second,
  };
}

/** Compute the offset in milliseconds between UTC and the target timezone at `date`. */
function getTimezoneOffsetMs(date: Date, timeZone: string): number {
  const p = getCampusParts(date, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  const actualUtc = Math.floor(date.getTime() / 1000) * 1000;
  return asUtc - actualUtc;
}

/** Returns YYYY-MM-DD in the campus timezone. */
export function formatCampusDateKey(
  date: Date,
  timeZone: string = DEFAULT_CAMPUS_TIMEZONE
): string {
  const p = getCampusParts(date, timeZone);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

/** Returns the campus-clock time as "hh:mm:ss AM/PM". */
export function formatCampusTime(
  date: Date,
  timeZone: string = DEFAULT_CAMPUS_TIMEZONE
): string {
  const p = getCampusParts(date, timeZone);
  const hour12 = p.hour % 12 === 0 ? 12 : p.hour % 12;
  const ampm = p.hour >= 12 ? "PM" : "AM";
  return `${String(hour12).padStart(2, "0")}:${String(p.minute).padStart(2, "0")}:${String(p.second).padStart(2, "0")} ${ampm}`;
}

/**
 * Campus is open every day except Sunday and the 1st Saturday of each month.
 * `dateKey` must be a campus-local YYYY-MM-DD string.
 */
export function isCampusOpenDay(dateKey: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return true;
  const [y, m, d] = dateKey.split("-").map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d, 12)).getUTCDay();
  if (weekday === 0) return false;
  if (weekday === 6 && d <= 7) return false;
  return true;
}

/** Returns exact UTC Date bounds [start, end] for the calendar day of `date` in `timeZone`. */
export function getCampusDayBounds(
  date: Date = new Date(),
  timeZone: string = DEFAULT_CAMPUS_TIMEZONE
): { start: Date; end: Date; dateKey: string } {
  const p = getCampusParts(date, timeZone);
  const offset = getTimezoneOffsetMs(date, timeZone);
  const startUtcMs = Date.UTC(p.year, p.month - 1, p.day, 0, 0, 0, 0) - offset;
  const endUtcMs = Date.UTC(p.year, p.month - 1, p.day, 23, 59, 59, 999) - offset;

  return {
    start: new Date(startUtcMs),
    end: new Date(endUtcMs),
    dateKey: `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`,
  };
}

/** Returns exact UTC Date bounds for a specific YYYY-MM-DD string in `timeZone`. */
export function getCampusDayBoundsForDateKey(
  dateKey: string,
  timeZone: string = DEFAULT_CAMPUS_TIMEZONE
): { start: Date; end: Date } {
  const [y, m, d] = dateKey.split("-").map(Number);
  const probe = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const offset = getTimezoneOffsetMs(probe, timeZone);
  return {
    start: new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0) - offset),
    end: new Date(Date.UTC(y, m - 1, d, 23, 59, 59, 999) - offset),
  };
}

/** Returns true if `date` is strictly past `cutoffHHmm` (e.g. "08:30") in `timeZone`. */
export function isPastCutoff(
  date: Date,
  cutoffHHmm: string,
  timeZone: string = DEFAULT_CAMPUS_TIMEZONE
): boolean {
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(cutoffHHmm.trim());
  if (!match) return false;
  const cutoffMinutes = Number(match[1]) * 60 + Number(match[2]);
  const p = getCampusParts(date, timeZone);
  const currentMinutes = p.hour * 60 + p.minute;
  return currentMinutes > cutoffMinutes;
}
