import { beforeEach, describe, expect, it, vi } from "vitest";

import { eformsProvider } from "../../application/providers/eforms/eforms-provider";

const submitMock = vi.fn();

vi.mock(
    "../../infrastructure/eforms/ted-enotice-client",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("../../infrastructure/eforms/ted-enotice-client")
        >()),
        getTedENoticeClient: () => ({ submit: submitMock }),
    }),
);

import { TedSubmissionOutcomeUnknownError } from "../../infrastructure/eforms/ted-enotice-client";

const noticeIdentifier = "a1b2c3d4-0000-7000-8000-000000000001";
const storedNoticeXml = `<?xml version="1.0" encoding="UTF-8"?>
<ContractNotice><cbc:ID schemeName="notice-id">${noticeIdentifier}</cbc:ID></ContractNotice>`;
const noticeAuthorEmail = "author@concedent.example.test";

function submit(xml: string, email: string) {
    const submitNotice = eformsProvider.submit;
    if (!submitNotice) {
        throw new Error("Expected the eForms provider to submit notices.");
    }
    return submitNotice(xml, email);
}

function tedSubmitResponse(success: boolean) {
    return {
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
            success,
            validationReportUrl: "https://ted.example.test/report",
        }),
    };
}

beforeEach(() => {
    submitMock.mockReset();
});

describe("eformsProvider.submit", () => {
    describe("success", () => {
        it("sends the stored notice XML and author email to TED unchanged", async () => {
            // Arrange
            submitMock.mockResolvedValue(tedSubmitResponse(true));

            // Act
            await submit(storedNoticeXml, noticeAuthorEmail);

            // Assert
            expect(submitMock).toHaveBeenCalledWith({
                noticeXml: storedNoticeXml,
                noticeAuthorEmail,
            });
        });

        it("reports an accepted notice under the identifier read from its XML", async () => {
            // Arrange
            const response = tedSubmitResponse(true);
            submitMock.mockResolvedValue(response);

            // Act
            const receipt = await submit(storedNoticeXml, noticeAuthorEmail);

            // Assert
            expect(receipt).toEqual({
                outcome: "accepted",
                externalId: noticeIdentifier,
                rawResponse: {
                    success: true,
                    validationReportUrl: "https://ted.example.test/report",
                },
            });
        });

        it("reports a rejected notice when TED's own validation failed", async () => {
            // Arrange
            submitMock.mockResolvedValue(tedSubmitResponse(false));

            // Act
            const receipt = await submit(storedNoticeXml, noticeAuthorEmail);

            // Assert
            expect(receipt.outcome).toBe("rejected");
            expect(receipt.externalId).toBe(noticeIdentifier);
        });

        it("reports no external identifier when the notice XML carries none", async () => {
            // Arrange
            const xmlWithoutIdentifier = "<ContractNotice/>";
            submitMock.mockResolvedValue(tedSubmitResponse(true));

            // Act
            const receipt = await submit(
                xmlWithoutIdentifier,
                noticeAuthorEmail,
            );

            // Assert
            expect(receipt.externalId).toBeNull();
            expect(receipt.outcome).toBe("accepted");
        });

        it("records an unknown outcome with the cause message when the submit outcome is unknown", async () => {
            // Arrange
            const transportError = new Error("socket hang up");
            submitMock.mockRejectedValue(
                new TedSubmissionOutcomeUnknownError(transportError),
            );

            // Act
            const receipt = await submit(storedNoticeXml, noticeAuthorEmail);

            // Assert
            expect(receipt).toEqual({
                outcome: "unknown",
                externalId: noticeIdentifier,
                rawResponse: {
                    submissionOutcomeUnknown: true,
                    reason: "The TED submit request failed without a definitive response; the notice may still have been received.",
                    cause: "socket hang up",
                },
            });
        });

        it("records an unknown outcome with the stringified cause when the cause is not an error", async () => {
            // Arrange
            const abortReason = "request aborted";
            submitMock.mockRejectedValue(
                new TedSubmissionOutcomeUnknownError(abortReason),
            );

            // Act
            const receipt = await submit(storedNoticeXml, noticeAuthorEmail);

            // Assert
            expect(receipt.outcome).toBe("unknown");
            expect(receipt.rawResponse).toMatchObject({
                submissionOutcomeUnknown: true,
                cause: abortReason,
            });
        });
    });

    describe("failure", () => {
        it("rethrows a submission error that is not an unknown outcome", async () => {
            // Arrange
            const transportError = new Error(
                "TED API request failed with status 500.",
            );
            submitMock.mockRejectedValue(transportError);

            // Act
            const submitting = submit(storedNoticeXml, noticeAuthorEmail);

            // Assert
            await expect(submitting).rejects.toThrow(transportError);
        });

        it("throws when TED answers with a body that is not JSON", async () => {
            // Arrange
            submitMock.mockResolvedValue({
                status: 201,
                contentType: "text/html",
                body: "<html>gateway</html>",
            });

            // Act
            const submitting = submit(storedNoticeXml, noticeAuthorEmail);

            // Assert
            await expect(submitting).rejects.toThrow(
                "TED notice submission returned a non-JSON body",
            );
        });
    });
});
