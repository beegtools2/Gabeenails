/**
 * Date Utilities for Peru (America/Lima).
 * Prevents UTC offset shifts when converting between Date objects and "YYYY-MM-DD" strings.
 */

const LIMA_TZ = 'America/Lima';

/** Returns "YYYY-MM-DD" for the given instant in America/Lima (never UTC-shifted). */
export function formatLocalIsoDate(date: Date = new Date()): string {
  // en-CA yields YYYY-MM-DD
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: LIMA_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/** Today's date as YYYY-MM-DD in America/Lima. */
export function getLocalTodayIso(): string {
  return formatLocalIsoDate(new Date());
}

/** Returns tomorrow's date formatted as "YYYY-MM-DD" in America/Lima. */
export function getLocalTomorrowIso(): string {
  // Build from Lima "today" at noon to avoid DST/edge issues, then +1 day.
  const todayIso = getLocalTodayIso();
  const [y, m, d] = todayIso.split('-').map(Number);
  const base = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  base.setUTCDate(base.getUTCDate() + 1);
  const yy = base.getUTCFullYear();
  const mm = String(base.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(base.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/** Normalize a time slot string for exact comparisons (trim + collapse spaces + uppercase AM/PM). */
export function normalizeTimeSlot(value: string | undefined | null): string {
  return String(value || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toUpperCase();
}

/**
 * Safely parses a "YYYY-MM-DD" string into a local Date object without UTC offset shift.
 * Standard `new Date("YYYY-MM-DD")` treats the string as UTC midnight, which in GMT-5
 * results in 7:00 PM the previous day. This function constructs local midnight.
 */
export function parseLocalIsoDate(dateStr: string): Date {
  if (!dateStr) return new Date();
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    if (!isNaN(year) && !isNaN(month) && !isNaN(day)) {
      return new Date(year, month, day);
    }
  }
  return new Date(dateStr);
}

/**
 * Formats a "YYYY-MM-DD" string into a human-readable local date (e.g. "miércoles, 4 de noviembre").
 */
export function formatHumanLocalDate(dateStr: string): string {
  const d = parseLocalIsoDate(dateStr);
  return d.toLocaleDateString('es-PE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}
