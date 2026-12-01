import { describe, expect, it } from "vitest";

import {
    isSignedDecisionKind,
    SignedDecisionKind,
    signedDecisionKinds,
} from "../../domain/signed-decision-kind";

describe("isSignedDecisionKind", () => {
    describe("success", () => {
        it.each(signedDecisionKinds)("returns true for %s", (kind) => {
            // Act
            const result = isSignedDecisionKind(kind);

            // Assert
            expect(result).toBe(true);
        });

        it("returns false for a value that is not a decision kind", () => {
            // Arrange
            const value = "COMPLAINT";

            // Act
            const result = isSignedDecisionKind(value);

            // Assert
            expect(result).toBe(false);
        });

        it("returns false for a lower-cased kind", () => {
            // Arrange
            const value = SignedDecisionKind.Opening.toLowerCase();

            // Act
            const result = isSignedDecisionKind(value);

            // Assert
            expect(result).toBe(false);
        });
    });
});
