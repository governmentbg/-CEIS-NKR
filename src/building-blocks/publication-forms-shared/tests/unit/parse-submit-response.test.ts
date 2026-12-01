import { describe, expect, it } from "vitest";
import { extractNoticeIdentifier } from "../../application/providers/eforms/notice-identifier";
import { parseNoticeSubmitResponse } from "../../application/providers/eforms/parse-submit-response";

describe("parseNoticeSubmitResponse", () => {
    describe("success", () => {
        it("reads an accepted submission from the success flag", () => {
            // Arrange
            const body = JSON.stringify({
                success: true,
                validationReportUrl: "https://api.example/report/1",
            });

            // Act
            const parsed = parseNoticeSubmitResponse(body);

            // Assert
            expect(parsed.accepted).toBe(true);
            expect(parsed.rawResponse).toEqual({
                success: true,
                validationReportUrl: "https://api.example/report/1",
            });
        });

        it("reads a rejected submission from the success flag", () => {
            // Arrange
            const body = JSON.stringify({
                success: false,
                validationReportUrl: "https://api.example/report/2",
            });

            // Act
            const parsed = parseNoticeSubmitResponse(body);

            // Assert
            expect(parsed.accepted).toBe(false);
        });
    });

    describe("failure", () => {
        it("throws on a non-JSON body", () => {
            // Act + Assert
            expect(() =>
                parseNoticeSubmitResponse("<html>oops</html>"),
            ).toThrow(/non-JSON/);
        });

        it("throws on a body without a boolean success flag", () => {
            // Act + Assert
            expect(() =>
                parseNoticeSubmitResponse(JSON.stringify({ other: 1 })),
            ).toThrow(/success/);
        });
    });
});

describe("extractNoticeIdentifier", () => {
    describe("success", () => {
        it("reads the notice id the serializer emitted", () => {
            // Arrange
            const noticeId = "4039abd1-af19-42cf-bce0-7c55806601e8";
            const noticeXml = `<ContractNotice><cbc:ID schemeName="notice-id">${noticeId}</cbc:ID></ContractNotice>`;

            // Act
            const extracted = extractNoticeIdentifier(noticeXml);

            // Assert
            expect(extracted).toBe(noticeId);
        });

        it("returns null when the notice id element is absent", () => {
            // Act
            const extracted = extractNoticeIdentifier("<ContractNotice/>");

            // Assert
            expect(extracted).toBeNull();
        });
    });
});
