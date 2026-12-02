const MINUTES_PER_DAY = 24 * 60;
const TIME_PATTERN = /^(\d{2}):(\d{2})$/;

/** Minutes since midnight for an "HH:MM" string, or null when it is not a valid time. */
export function parseTime(value: string): number | null {
  const match = TIME_PATTERN.exec(value);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

/** "HH:MM" for a number of minutes since midnight, wrapping past midnight. */
export function formatTime(totalMinutes: number): string {
  const wrapped =
    ((totalMinutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const hours = Math.floor(wrapped / 60);
  const minutes = wrapped % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

/**
 * Keeps only digits and inserts the colon after the hours. Idempotent, as the
 * TextField mask contract requires: typing "1050" gives "10:50".
 */
export function maskTime(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}:${digits.slice(2)}` : digits;
}
