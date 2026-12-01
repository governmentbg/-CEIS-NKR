import type { Mock } from "vitest";
import { vi } from "vitest";

// Shared TED client test double for the integration tests of every module that
// publishes a notice, which is why it lives here rather than inside one of
// them. mocks.ts routes `getTedENoticeClient` to these mocks for every file.

export const validateMock = vi.fn();
export const submitMock = vi.fn();
export const renderNoticeMock = vi.fn();

const noticeStatusMockInternal = vi.fn();

export function resetTedENoticeClientTestDouble(): void {
    for (const mock of [
        validateMock,
        submitMock,
        renderNoticeMock,
        noticeStatusMockInternal,
    ]) {
        mock.mockReset();
    }
}

// The status mock is deliberately exported without its stubbing methods. A
// `checkPendingPublications` sweep reads every submission the shared database
// holds in `submitted`, so a blanket `mockResolvedValue` would answer one
// test's status for another test's leftover submission and resolve it out from
// under its owner (see `mockNoticeStatusFor`). Callers therefore get only the
// assertion and reset surface; stubbing goes through the per-notice helpers,
// which cannot be bypassed by accident.
type AssertableMock = Pick<
    Mock,
    "mock" | "mockReset" | "mockClear" | "getMockName"
>;

export const noticeStatusMock: AssertableMock = noticeStatusMockInternal;

interface TedApiResponseShape {
    readonly status: number;
    readonly contentType: string | null;
    readonly body: string;
}

export function passingSvrlBody(): TedApiResponseShape {
    return {
        status: 200,
        contentType: "application/xml",
        body: '<svrl:schematron-output xmlns:svrl="http://purl.oclc.org/dsdl/svrl" title="eForms schematron rules" />',
    };
}

export function failingSvrlBody(): TedApiResponseShape {
    return {
        status: 200,
        contentType: "application/xml",
        body: [
            '<svrl:schematron-output xmlns:svrl="http://purl.oclc.org/dsdl/svrl" title="eForms schematron rules">',
            '<svrl:failed-assert role="ERROR" id="BR-TEST-01" location="/*" test="false()">',
            "<svrl:text>The notice violates a test business rule.</svrl:text>",
            "</svrl:failed-assert>",
            "</svrl:schematron-output>",
        ].join(""),
    };
}

export function acceptedSubmitResponse(): TedApiResponseShape {
    return {
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
            success: true,
            validationReportUrl: "https://cvs.test/report/accepted",
        }),
    };
}

export function rejectedSubmitResponse(): TedApiResponseShape {
    return {
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
            success: false,
            validationReportUrl: "https://cvs.test/report/rejected",
        }),
    };
}

export function noticeStatusResponse(
    status: string,
    publicationId?: string,
    publicationDate?: string,
): TedApiResponseShape {
    return {
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
            totalSize: 1,
            content: [
                { versionId: "01", status, publicationId, publicationDate },
            ],
        }),
    };
}

export function mockNoticeStatusFor(
    noticeId: string,
    response: TedApiResponseShape,
): void {
    noticeStatusMockInternal.mockImplementation((input: { noticeId: string }) =>
        Promise.resolve(
            input.noticeId === noticeId
                ? response
                : noticeStatusResponse("SUBMITTED"),
        ),
    );
}

// Same isolation concern for the unreachable-provider case: only the notice
// under test fails, so a leftover submission is not marked failed as a side
// effect of another test's sweep.
export function mockNoticeStatusFailureFor(
    noticeId: string,
    error: Error,
): void {
    noticeStatusMockInternal.mockImplementation(
        (input: { noticeId: string }) =>
            input.noticeId === noticeId
                ? Promise.reject(error)
                : Promise.resolve(noticeStatusResponse("SUBMITTED")),
    );
}
