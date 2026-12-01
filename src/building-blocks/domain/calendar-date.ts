// A date-only value — a decision date, a contract date, a State Gazette issue —
// is a Bulgarian calendar day, not an instant. It is carried as UTC midnight of
// that day, which is what a `@db.Date` column stores and returns: Prisma keeps
// only the UTC date of whatever instant it is given, so a Sofia midnight
// (21:00 or 22:00 UTC the day before) would be stored a day early.

const registryCalendarDayFormat = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Sofia",
    year: "numeric",
    month: "numeric",
    day: "numeric",
});

const isoCalendarDatePattern =
    /^(\d{4})-(\d{2})-(\d{2})(?:Z|[+-]\d{2}:\d{2})?$/;

// The Bulgarian calendar day an instant falls on. Idempotent: a calendar date
// (UTC midnight) is 02:00 or 03:00 in Sofia, still the same day. Read from the
// formatted parts, since the pattern a locale formats with varies by runtime.
export function toCalendarDate(date: Date): Date {
    const parts = registryCalendarDayFormat.formatToParts(date);
    const part = (type: Intl.DateTimeFormatPartTypes) =>
        Number(parts.find((candidate) => candidate.type === type)?.value);

    return new Date(Date.UTC(part("year"), part("month") - 1, part("day")));
}

export function formatIsoCalendarDate(date: Date): string {
    return toCalendarDate(date).toISOString().slice(0, 10);
}

// Accepts `YYYY-MM-DD`, ignoring the `Z` or `±hh:mm` zone suffix an app-stamped
// value carries; anything else after the date is rejected.
export function parseIsoCalendarDate(value: string): Date | null {
    const match = isoCalendarDatePattern.exec(value);

    if (!match) {
        return null;
    }

    const [, year, month, day] = match.map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));

    return date.getUTCMonth() === month - 1 && date.getUTCDate() === day
        ? date
        : null;
}

// Compared as Bulgarian calendar days rather than instants: today's date entered
// in the first hours of a Sofia day is UTC midnight of a day UTC has not reached.
export function isCalendarDateInFuture(date: Date, now = new Date()): boolean {
    return toCalendarDate(date).getTime() > toCalendarDate(now).getTime();
}
