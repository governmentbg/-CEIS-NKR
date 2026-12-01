import "server-only";

// The TED notice search answers HTTP 200 with this JSON body. `content` lists
// the versions of the notice matched by the query; each carries the lifecycle
// status and, once published, the TED publication number (`publicationId`).
interface NoticeStatusResponseBody {
    readonly totalSize?: number;
    readonly content?: readonly NoticeStatusEntry[];
}

interface NoticeStatusEntry {
    readonly id?: string;
    readonly versionId?: string;
    readonly status?: string;
    readonly publicationId?: string;
    // The TED publication date (`publicationDate`, format `date`), per the TED
    // API spec (api.ted.europa.eu, NoticeSearchResponse). It is populated once the
    // notice is PUBLISHED — before then a notice carries only its
    // `expectedPublicationDate`. A PUBLISHED notice missing it is not expected, so
    // the caller falls back to the sweep time (check-pending-publications).
    readonly publicationDate?: string;
}

export interface ParsedNoticeStatusResponse {
    readonly outcome:
        | "published"
        | "pending"
        | "notPublished"
        | "validationFailed";
    readonly publicationNumber: string | null;
    readonly publishedAt: Date | null;
    readonly rawResponse: unknown;
}

function parsePublicationDate(value: string | undefined): Date | null {
    if (!value) {
        return null;
    }

    const parsed = new Date(value);

    return Number.isNaN(parsed.getTime()) ? null : parsed;
}

const validationFailedStatus = "VALIDATION_FAILED";

// End statuses in which the notice will never reach TED publication: stopped
// by the buyer, refused by the Publications Office, failed TED's own CVS run,
// or removed by a front-end user.
const notPublishedStatuses = new Set([
    "STOPPED",
    "NOT_PUBLISHED",
    validationFailedStatus,
    "DELETED",
    "ARCHIVED",
]);

// Interprets the lifecycle of one submitted notice. Every submission attempt
// mints its own notice identifier, so the matched versions all belong to the
// attempt being polled: any published version publishes the attempt; an
// unknown or not-yet-visible notice stays pending so the next run re-checks.
export function parseNoticeStatusResponse(
    body: string,
): ParsedNoticeStatusResponse {
    let parsed: NoticeStatusResponseBody;

    try {
        parsed = JSON.parse(body) as NoticeStatusResponseBody;
    } catch {
        throw new Error(
            `TED notice status query returned a non-JSON body: ${body.slice(0, 500)}`,
        );
    }

    const entries = Array.isArray(parsed.content) ? parsed.content : [];

    const publishedEntry = entries.find(
        (entry) => entry.status === "PUBLISHED",
    );

    if (publishedEntry) {
        return {
            outcome: "published",
            publicationNumber: publishedEntry.publicationId ?? null,
            publishedAt: parsePublicationDate(publishedEntry.publicationDate),
            rawResponse: parsed,
        };
    }

    if (
        entries.length > 0 &&
        entries.every((entry) => notPublishedStatuses.has(entry.status ?? ""))
    ) {
        // A notice refused by TED's own validation is reported separately from
        // the other terminal misses: the answers themselves need fixing, so the
        // caller parks the form in a dedicated failure status.
        const failedTedValidation = entries.every(
            (entry) => entry.status === validationFailedStatus,
        );

        return {
            outcome: failedTedValidation ? "validationFailed" : "notPublished",
            publicationNumber: null,
            publishedAt: null,
            rawResponse: parsed,
        };
    }

    return {
        outcome: "pending",
        publicationNumber: null,
        publishedAt: null,
        rawResponse: parsed,
    };
}
