// eForms dates and times are XSD `date`/`time` values that carry a timezone
// offset (e.g. `2024-05-01+03:00`). The notice-header issue date/time and every
// author-entered date field are formatted here so what CVS validates matches
// what would be submitted.

import { TZDate } from "@date-fns/tz";

import { registryTimeZone } from "../../../../../application/format";

function pad(value: number): string {
    return String(value).padStart(2, "0");
}

function offsetSuffix(date: Date): string {
    const offsetMinutes = -date.getTimezoneOffset();
    const sign = offsetMinutes >= 0 ? "+" : "-";
    const absolute = Math.abs(offsetMinutes);

    return `${sign}${pad(Math.floor(absolute / 60))}:${pad(absolute % 60)}`;
}

// An instant is stamped with the wall clock the registry keeps, not the one the
// process happens to run on: production runs UTC, so reading the local clock
// would date a notice issued just after midnight in Sofia to the previous day.
export function formatEformsDate(date: Date): string {
    const zoned = new TZDate(date, registryTimeZone);

    return `${zoned.getFullYear()}-${pad(zoned.getMonth() + 1)}-${pad(zoned.getDate())}${offsetSuffix(zoned)}`;
}

export function formatEformsTime(date: Date): string {
    const zoned = new TZDate(date, registryTimeZone);

    return `${pad(zoned.getHours())}:${pad(zoned.getMinutes())}:${pad(zoned.getSeconds())}${offsetSuffix(zoned)}`;
}

function hasTimezone(value: string): boolean {
    return /[+-]\d{2}:\d{2}$/.test(value) || value.endsWith("Z");
}

function registryOffsetSuffix(on: Date): string {
    return offsetSuffix(new TZDate(on, registryTimeZone));
}

// A date field arrives from the form as a bare `YYYY-MM-DD`; eForms needs the
// day's timezone offset appended. A value that already carries a zone (e.g. the
// notice-header issue date) is returned unchanged so the offset is never doubled.
// The offset is the registry zone's as of that day — not the runtime's, which in
// production (UTC) would stamp every date `+00:00` instead of Sofia's +02/+03.
export function toEformsDateValue(value: string): string {
    if (hasTimezone(value)) {
        return value;
    }

    const parsed = new Date(`${value}T00:00:00Z`);

    if (Number.isNaN(parsed.getTime())) {
        return value;
    }

    return `${value}${registryOffsetSuffix(parsed)}`;
}

// A time field arrives from the form as a bare `HH:mm` or `HH:mm:ss`; eForms
// requires a timezone offset. A deadline is a registry-local wall-clock time, so
// the offset is the registry zone's — not the submitting machine's, which would
// otherwise make the same entered time mean a different instant per user. The
// offset is taken as of the given day so it lands on the right side of DST.
export function toEformsTimeValue(
    value: string,
    on: Date = new Date(),
): string {
    if (hasTimezone(value)) {
        return value;
    }

    const [hours, minutes = "00", seconds = "00"] = value.split(":");

    if (!/^([01]\d|2[0-3])$/.test(hours ?? "")) {
        return value;
    }

    return `${hours}:${minutes}:${seconds}${registryOffsetSuffix(on)}`;
}
