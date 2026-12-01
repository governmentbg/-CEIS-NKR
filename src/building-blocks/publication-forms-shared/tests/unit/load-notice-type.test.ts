import { describe, expect, it } from "vitest";

import { loadNoticeType } from "../../application/providers/eforms/sdk/load-notice-type";
import { goldenSdkVersion } from "./fixtures/golden-answers";

const noticeId = "19";

describe("loadNoticeType", () => {
    describe("success", () => {
        it("returns the vendored notice type for a notice id", () => {
            // Arrange
            const expectedSdkVersion = goldenSdkVersion;

            // Act
            const notice = loadNoticeType(expectedSdkVersion, noticeId);

            // Assert
            expect(notice).toMatchObject({
                noticeId,
                sdkVersion: expectedSdkVersion,
            });
        });

        it("returns null for a notice id that is not vendored", () => {
            // Arrange
            const unknownNoticeId = "999";

            // Act
            const notice = loadNoticeType(goldenSdkVersion, unknownNoticeId);

            // Assert
            expect(notice).toBeNull();
        });

        it("returns null for an sdk version without vendored notice types", () => {
            // Arrange
            const unvendoredSdkVersion = "0.0.0";

            // Act
            const notice = loadNoticeType(unvendoredSdkVersion, noticeId);

            // Assert
            expect(notice).toBeNull();
        });
    });
});
