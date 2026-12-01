import { describe, expect, it } from "vitest";

import {
    getAllowedAnnouncementTypes,
    OpeningDecisionAnnouncementType,
} from "../../domain/opening-decision-announcement-type";

describe("getAllowedAnnouncementTypes", () => {
    describe("success", () => {
        it("allows the concession and prior-information notices above the european threshold", () => {
            // Arrange
            const isAboveThreshold = true;

            // Act
            const allowed = getAllowedAnnouncementTypes(isAboveThreshold);

            // Assert
            expect(allowed).toEqual([
                OpeningDecisionAnnouncementType.ConcessionNotice,
                OpeningDecisionAnnouncementType.PriorInformation,
            ]);
        });

        it("allows only the national notice below the european threshold", () => {
            // Arrange
            const isAboveThreshold = false;

            // Act
            const allowed = getAllowedAnnouncementTypes(isAboveThreshold);

            // Assert
            expect(allowed).toEqual([OpeningDecisionAnnouncementType.National]);
        });
    });
});
