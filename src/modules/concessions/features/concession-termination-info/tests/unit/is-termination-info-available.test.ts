import { describe, expect, it } from "vitest";

import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { ConcessionStatus } from "../../../concession/domain/concession-status";
import { isTerminationInfoAvailable } from "../../application/is-termination-info-available";

describe("isTerminationInfoAvailable", () => {
    describe("success", () => {
        it.each([
            [ConcessionLaw.Zpb, ConcessionStatus.Open],
            [ConcessionLaw.Zuchk, ConcessionStatus.Terminated],
        ])("returns true for a %s concession at %s", (law, status) => {
            // Arrange
            const concession = { law, status, isAmendment: false };

            // Act
            const result = isTerminationInfoAvailable(concession);

            // Assert
            expect(result).toBe(true);
        });

        it.each([ConcessionLaw.Zk, ConcessionLaw.Zv])(
            "returns false for a %s concession",
            (law) => {
                // Arrange
                const concession = {
                    law,
                    status: ConcessionStatus.Open,
                    isAmendment: false,
                };

                // Act
                const result = isTerminationInfoAvailable(concession);

                // Assert
                expect(result).toBe(false);
            },
        );

        it("returns false for an amendment working copy", () => {
            // Arrange
            const concession = {
                law: ConcessionLaw.Zpb,
                status: ConcessionStatus.Open,
                isAmendment: true,
            };

            // Act
            const result = isTerminationInfoAvailable(concession);

            // Assert
            expect(result).toBe(false);
        });

        it.each([ConcessionStatus.Draft, ConcessionStatus.PendingPublication])(
            "returns false for a concession at %s",
            (status) => {
                // Arrange
                const concession = {
                    law: ConcessionLaw.Zuchk,
                    status,
                    isAmendment: false,
                };

                // Act
                const result = isTerminationInfoAvailable(concession);

                // Assert
                expect(result).toBe(false);
            },
        );
    });
});
