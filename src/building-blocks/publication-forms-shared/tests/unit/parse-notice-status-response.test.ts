import { describe, expect, it } from "vitest";
import { parseNoticeStatusResponse } from "../../application/providers/eforms/parse-notice-status-response";

describe("parseNoticeStatusResponse", () => {
    describe("success", () => {
        it("returns published with the publication number for a published notice", () => {
            // Arrange
            const publicationNumber = "00123456-2026";
            const body = JSON.stringify({
                totalSize: 1,
                content: [
                    {
                        id: "4039abd1-af19-42cf-bce0-7c55806601e8",
                        versionId: "01",
                        status: "PUBLISHED",
                        publicationId: publicationNumber,
                    },
                ],
            });

            // Act
            const parsed = parseNoticeStatusResponse(body);

            // Assert
            expect(parsed.outcome).toBe("published");
            expect(parsed.publicationNumber).toBe(publicationNumber);
        });

        it("returns the publication date for a published notice", () => {
            // Arrange
            const publicationDate = "2025-07-11";
            const body = JSON.stringify({
                totalSize: 1,
                content: [
                    {
                        versionId: "01",
                        status: "PUBLISHED",
                        publicationId: "00123456-2026",
                        publicationDate,
                    },
                ],
            });

            // Act
            const parsed = parseNoticeStatusResponse(body);

            // Assert
            expect(parsed.outcome).toBe("published");
            expect(parsed.publishedAt).toEqual(new Date(publicationDate));
        });

        it("returns a null publication date when the published notice omits it", () => {
            // Arrange
            const body = JSON.stringify({
                totalSize: 1,
                content: [
                    {
                        versionId: "01",
                        status: "PUBLISHED",
                        publicationId: "00123456-2026",
                    },
                ],
            });

            // Act
            const parsed = parseNoticeStatusResponse(body);

            // Assert
            expect(parsed.outcome).toBe("published");
            expect(parsed.publishedAt).toBeNull();
        });

        it("returns pending while the notice still awaits publication", () => {
            // Arrange
            const body = JSON.stringify({
                totalSize: 1,
                content: [{ versionId: "01", status: "PUBLISHING" }],
            });

            // Act
            const parsed = parseNoticeStatusResponse(body);

            // Assert
            expect(parsed.outcome).toBe("pending");
            expect(parsed.publicationNumber).toBeNull();
        });

        it("returns pending for a notice the publisher does not list yet", () => {
            // Arrange
            const body = JSON.stringify({ totalSize: 0, content: [] });

            // Act
            const parsed = parseNoticeStatusResponse(body);

            // Assert
            expect(parsed.outcome).toBe("pending");
        });

        it("returns notPublished when every version terminally missed publication", () => {
            // Arrange
            const body = JSON.stringify({
                totalSize: 1,
                content: [{ versionId: "01", status: "STOPPED" }],
            });

            // Act
            const parsed = parseNoticeStatusResponse(body);

            // Assert
            expect(parsed.outcome).toBe("notPublished");
            expect(parsed.publicationNumber).toBeNull();
        });

        it("returns validationFailed when every version failed TED's validation", () => {
            // Arrange
            const body = JSON.stringify({
                totalSize: 1,
                content: [{ versionId: "01", status: "VALIDATION_FAILED" }],
            });

            // Act
            const parsed = parseNoticeStatusResponse(body);

            // Assert
            expect(parsed.outcome).toBe("validationFailed");
            expect(parsed.publicationNumber).toBeNull();
        });

        it("returns notPublished when a validation failure mixes with other terminal statuses", () => {
            // Arrange
            const body = JSON.stringify({
                totalSize: 2,
                content: [
                    { versionId: "01", status: "VALIDATION_FAILED" },
                    { versionId: "02", status: "STOPPED" },
                ],
            });

            // Act
            const parsed = parseNoticeStatusResponse(body);

            // Assert
            expect(parsed.outcome).toBe("notPublished");
        });

        it("returns a null publication date when the published notice carries an unparseable date", () => {
            // Arrange
            const body = JSON.stringify({
                content: [
                    {
                        status: "PUBLISHED",
                        publicationId: "00123456-2026",
                        publicationDate: "not-a-date",
                    },
                ],
            });

            // Act
            const parsed = parseNoticeStatusResponse(body);

            // Assert
            expect(parsed.outcome).toBe("published");
            expect(parsed.publishedAt).toBeNull();
        });

        it("returns pending for a response without a content list", () => {
            // Arrange
            const body = JSON.stringify({ totalSize: 0 });

            // Act
            const parsed = parseNoticeStatusResponse(body);

            // Assert
            expect(parsed.outcome).toBe("pending");
        });

        it("returns pending when an entry carries no status", () => {
            // Arrange
            const body = JSON.stringify({
                content: [{ id: "4039abd1-af19-42cf-bce0-7c55806601e8" }],
            });

            // Act
            const parsed = parseNoticeStatusResponse(body);

            // Assert
            expect(parsed.outcome).toBe("pending");
        });
    });

    describe("failure", () => {
        it("throws on a non-JSON body", () => {
            // Act + Assert
            expect(() =>
                parseNoticeStatusResponse("<html>oops</html>"),
            ).toThrow(/non-JSON/);
        });
    });
});
