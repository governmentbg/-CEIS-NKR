import { keywords } from "@/building-blocks/domain/domain-keywords";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";

const minReportingYear = 1000;
const maxReportingYear = 9999;

// The calendar year in the register's own time zone, so a report filed on New
// Year's Eve in Sofia is judged against Sofia's year rather than the server's.
function calendarYearOf(date: Date): number {
    return Number(
        new Intl.DateTimeFormat("en-GB", {
            timeZone: "Europe/Sofia",
            year: "numeric",
        }).format(date),
    );
}

// A four-digit year, no later than the current calendar year, and no earlier
// than the year the contract was signed when the concession records one. The
// lower bound is the signing year rather than the entry into force because
// obligations — and reports on them — can start with the signature.
export function validateReportingYear(
    year: number,
    contractSignedOn: Date | null,
    today: Date,
): Result {
    const errors = keywords.concessions.executionInfo.errors;

    if (
        !Number.isInteger(year) ||
        year < minReportingYear ||
        year > maxReportingYear
    ) {
        return reportingYearFailure(errors.yearInvalid);
    }

    if (year > calendarYearOf(today)) {
        return reportingYearFailure(errors.yearInFuture);
    }

    if (contractSignedOn !== null && year < contractSignedOn.getUTCFullYear()) {
        return reportingYearFailure(errors.yearBeforeContract);
    }

    return success();
}

function reportingYearFailure(messageKeyword: string): Result {
    return failure({
        kind: failureKind.validation,
        messageKeyword,
        issues: [{ path: ["reportingYear"], messageKeyword }],
    });
}
