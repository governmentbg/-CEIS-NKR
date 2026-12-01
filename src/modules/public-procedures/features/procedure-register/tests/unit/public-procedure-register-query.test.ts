import { describe, expect, it } from "vitest";

import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import {
    ConcessionKind,
    toConcessionKind,
} from "../../domain/public-procedure-register-query";

describe("toConcessionKind", () => {
    describe("success", () => {
        it("returns the joint kind for a joint concession whatever its concedent type", () => {
            // Arrange
            const concedentType = ConcedentType.Municipal;
            const isJoint = true;

            // Act
            const kind = toConcessionKind(concedentType, isJoint);

            // Assert
            expect(kind).toBe(ConcessionKind.Joint);
        });

        it("returns the concedent type as the kind for a concession with a single concedent", () => {
            // Arrange
            const concedentType = ConcedentType.State;
            const isJoint = false;

            // Act
            const kind = toConcessionKind(concedentType, isJoint);

            // Assert
            expect(kind).toBe(ConcessionKind.State);
        });
    });
});
