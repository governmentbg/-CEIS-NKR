import { describe, expect, it } from "vitest";

import type { Keyword } from "@/building-blocks/application/localization-client";
import { decisionGenerateAvailability } from "../../decision-generate-availability";

const blockedHint = "procedures.decision.generate.blocked" as Keyword;

describe("decisionGenerateAvailability", () => {
    describe("success", () => {
        it("hides generation once the decision is signed", () => {
            // Arrange
            const isSigned = true;
            const isBlocked = false;

            // Act
            const availability = decisionGenerateAvailability({
                isSigned,
                isBlocked,
                blockedHint,
            });

            // Assert
            expect(availability).toEqual({
                canGenerate: false,
                hideGenerate: true,
            });
        });

        it("offers a temporarily blocked generation with the hint explaining the block", () => {
            // Arrange
            const isSigned = false;
            const isBlocked = true;

            // Act
            const availability = decisionGenerateAvailability({
                isSigned,
                isBlocked,
                blockedHint,
            });

            // Assert
            expect(availability).toEqual({
                canGenerate: false,
                hideGenerate: false,
                blockedHint,
            });
        });

        it("allows generation when the decision is neither signed nor blocked", () => {
            // Arrange
            const isSigned = false;
            const isBlocked = false;

            // Act
            const availability = decisionGenerateAvailability({
                isSigned,
                isBlocked,
                blockedHint,
            });

            // Assert
            expect(availability).toEqual({
                canGenerate: true,
                hideGenerate: false,
            });
        });
    });
});
