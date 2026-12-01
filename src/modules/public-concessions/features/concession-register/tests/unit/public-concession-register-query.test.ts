import { describe, expect, it } from "vitest";

import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import {
    ConcessionKind,
    isPublicConcessionLaw,
    publicConcessionLaws,
    toConcessionKind,
} from "../../domain/public-concession-register-query";

describe("isPublicConcessionLaw", () => {
    describe("success", () => {
        it("returns true for a law the register can filter by", () => {
            // Arrange
            const law = publicConcessionLaws[0] as string;

            // Act
            const isLaw = isPublicConcessionLaw(law);

            // Assert
            expect(isLaw).toBe(true);
        });

        it("returns false for a value that is not a register law", () => {
            // Act
            const isLaw = isPublicConcessionLaw("not-a-law");

            // Assert
            expect(isLaw).toBe(false);
        });
    });
});

describe("toConcessionKind", () => {
    describe("success", () => {
        it("presents a jointly granted concession as joint", () => {
            // Act
            const kind = toConcessionKind(ConcedentType.State, true);

            // Assert
            expect(kind).toBe(ConcessionKind.Joint);
        });

        it("presents a single-concedent concession as its concedent type", () => {
            // Act
            const kind = toConcessionKind(ConcedentType.Municipal, false);

            // Assert
            expect(kind).toBe(ConcedentType.Municipal);
        });
    });
});
