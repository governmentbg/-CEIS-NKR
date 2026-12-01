import "server-only";

// The TED submit endpoint answers HTTP 201 with this JSON body. `success`
// reports TED's own CVS run: true means the notice is registered and will be
// published; false means it reached the terminal VALIDATION_FAILED status at
// TED and publication is blocked.
interface NoticeSubmitResponseBody {
    readonly success?: boolean;
    readonly validationReportUrl?: string;
}

export interface ParsedNoticeSubmitResponse {
    readonly accepted: boolean;
    readonly rawResponse: unknown;
}

export function parseNoticeSubmitResponse(
    body: string,
): ParsedNoticeSubmitResponse {
    let parsed: NoticeSubmitResponseBody;

    try {
        parsed = JSON.parse(body) as NoticeSubmitResponseBody;
    } catch {
        throw new Error(
            `TED notice submission returned a non-JSON body: ${body.slice(0, 500)}`,
        );
    }

    if (typeof parsed.success !== "boolean") {
        throw new Error(
            `TED notice submission returned a body without a boolean "success" flag: ${body.slice(0, 500)}`,
        );
    }

    return {
        accepted: parsed.success,
        rawResponse: parsed,
    };
}
