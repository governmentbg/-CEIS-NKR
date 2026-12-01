import { tz } from "@date-fns/tz";
import { format, isValid, toDate } from "date-fns";

type DateInput = Date | string | number | null | undefined;

// The registry operates nationally in Bulgaria, so dates and times are always
// presented and interpreted in Bulgarian time regardless of where the code
// runs (browser zone on the client, process zone on the server). Pinning the
// zone keeps output deterministic and avoids server/client hydration
// mismatches, and ensures a picked wall-clock time maps to the same instant
// no matter the user's browser zone.
export const registryTimeZone = "Europe/Sofia";

const dateFormat = "dd.MM.yyyy";
const dateTimeFormat = "dd.MM.yyyy HH:mm";
const dateTimeWithSecondsFormat = "dd.MM.yyyy HH:mm:ss";

export function formatDate(value: DateInput): string {
    const date = toValidDate(value);

    return date ? format(date, dateFormat, { in: tz(registryTimeZone) }) : "";
}

export function formatDateTime(value: DateInput): string {
    const date = toValidDate(value);

    return date
        ? format(date, dateTimeFormat, { in: tz(registryTimeZone) })
        : "";
}

// Audit and log timestamps are compared and correlated at second precision, so
// they keep the seconds that `formatDateTime` drops for ordinary display dates.
export function formatDateTimeWithSeconds(value: DateInput): string {
    const date = toValidDate(value);

    return date
        ? format(date, dateTimeWithSecondsFormat, { in: tz(registryTimeZone) })
        : "";
}

function toValidDate(value: DateInput): Date | null {
    if (value === null || value === undefined) {
        return null;
    }

    const date = toDate(value);

    return isValid(date) ? date : null;
}
