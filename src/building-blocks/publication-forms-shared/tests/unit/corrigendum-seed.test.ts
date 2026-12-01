import { describe, expect, it } from "vitest";

import { compileNoticeSchema } from "../../application/providers/eforms/compile-notice-schema";
import { loadNoticeType } from "../../application/providers/eforms/sdk/load-notice-type";
import {
    buildCorrigendumChangeValues,
    buyerCorrectionChangeReasonCode,
} from "../../application/providers/eforms/seeds/corrigendum.seed";
import type { PublicationFormAnswers } from "../../domain";
import {
    answerKey,
    selectVisibleRootSections,
    TedPublicationFormKey,
} from "../../domain";

const sdkVersion = "1.14.0";
const formKey = TedPublicationFormKey.ConcessionNotice;
const changeSectionId = "GR-Change";
const changedNoticeVersionIdentifier =
    "4039abd1-af19-42cf-bce0-7c55806601e8-01";

function buildAnswers(
    values: PublicationFormAnswers["values"],
): PublicationFormAnswers {
    return {
        formKey,
        providerVersion: sdkVersion,
        values,
        repeatableInstances: {},
    };
}

describe("buildCorrigendumChangeValues", () => {
    describe("success", () => {
        it("maps the change reference and the provider's own reason code onto the notice-level Change nodes", () => {
            // Act
            const values = buildCorrigendumChangeValues({
                changedNoticeVersionIdentifier,
            });

            // Assert
            expect(values[answerKey("BT-758-notice")]).toBe(
                changedNoticeVersionIdentifier,
            );
            expect(values[answerKey("BT-140-notice")]).toBe(
                buyerCorrectionChangeReasonCode,
            );
        });
    });
});

describe("corrigendum change section visibility", () => {
    describe("success", () => {
        it("reveals the Change section once the change values are seeded", () => {
            // Arrange
            const noticeType = loadNoticeType(sdkVersion, "19");
            if (!noticeType) {
                throw new Error("Expected the vendored notice type to load.");
            }
            const schema = compileNoticeSchema(formKey, noticeType);
            const answers = buildAnswers(
                buildCorrigendumChangeValues({
                    changedNoticeVersionIdentifier,
                }),
            );

            // Act
            const visibleSectionIds = selectVisibleRootSections(
                schema,
                answers,
            ).map((section) => section.id);

            // Assert
            expect(visibleSectionIds).toContain(changeSectionId);
        });

        it("keeps the Change section hidden on a plain notice", () => {
            // Arrange
            const noticeType = loadNoticeType(sdkVersion, "19");
            if (!noticeType) {
                throw new Error("Expected the vendored notice type to load.");
            }
            const schema = compileNoticeSchema(formKey, noticeType);
            const answers = buildAnswers({});

            // Act
            const visibleSectionIds = selectVisibleRootSections(
                schema,
                answers,
            ).map((section) => section.id);

            // Assert
            expect(visibleSectionIds).not.toContain(changeSectionId);
        });
    });
});
