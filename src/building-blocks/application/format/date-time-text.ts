// Publication-form answers store dates as `YYYY-MM-DD` and times as
// `HH:mm[:ss]`, optionally suffixed with a timezone offset on app-stamped
// values. These formatters turn those wire strings into the registry's
// display forms (`dd.MM.yyyy`, 24-hour `HH:mm[:ss]`) without timezone
// conversion: the stored value already names the intended wall-clock reading.

const timezoneSuffixPattern = /(?:Z|[+-]\d{2}:\d{2})$/;
const isoDateTextPattern = /^(\d{4})-(\d{2})-(\d{2})$/;
const timeTextPattern = /^(\d{1,2})(?::(\d{1,2})(?::(\d{1,2}))?)?$/;

function pad(value: number): string {
    return String(value).padStart(2, "0");
}

export function normalizeTimeText(text: string): string | null {
    const match = timeTextPattern.exec(text.trim());

    if (!match) {
        return null;
    }

    const hours = Number(match[1]);
    const minutes = Number(match[2] ?? "0");
    const seconds = Number(match[3] ?? "0");

    if (hours > 23 || minutes > 59 || seconds > 59) {
        return null;
    }

    const hoursAndMinutes = `${pad(hours)}:${pad(minutes)}`;

    return seconds === 0
        ? hoursAndMinutes
        : `${hoursAndMinutes}:${pad(seconds)}`;
}

export function formatTimeText(value: string): string {
    return normalizeTimeText(value.replace(timezoneSuffixPattern, "")) ?? value;
}

export function formatIsoDateText(value: string): string {
    const match = isoDateTextPattern.exec(
        value.replace(timezoneSuffixPattern, ""),
    );

    return match ? `${match[3]}.${match[2]}.${match[1]}` : value;
}
