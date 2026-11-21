// The birth month and year choices shared by sign-up and the profile editor: the ages the app serves, about 12 to 24 (PRD section 2).
const OLDEST_AGE = 24;
const YOUNGEST_AGE = 12;

export const MONTHS = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));

/** Four-digit years, newest first. */
export function birthYears(thisYear: number): string[] {
  return Array.from({ length: OLDEST_AGE - YOUNGEST_AGE + 1 }, (_, i) => String(thisYear - YOUNGEST_AGE - i));
}

/** The month's name in the student's own language. */
export function monthNamer(locale: string): (code: string) => string {
  const format = new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' });
  return (code) => format.format(new Date(`2026-${code}-01T00:00:00Z`));
}
