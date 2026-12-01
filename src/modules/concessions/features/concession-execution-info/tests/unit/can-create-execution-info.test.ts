import { describe, expect, it } from "vitest";

import { ConcessionStatus } from "../../../concession/domain/concession-status";
import { canCreateExecutionInfo } from "../../application/can-create-execution-info";

describe("canCreateExecutionInfo", () => {
    describe("success", () => {
        it.each([ConcessionStatus.Open, ConcessionStatus.Terminated])(
            "returns true for an original concession in %s",
            (status) => {
                // Act
                const result = canCreateExecutionInfo({
                    status,
                    isAmendment: false,
                });

                // Assert
                expect(result).toBe(true);
            },
        );

        it.each([
            ConcessionStatus.Draft,
            ConcessionStatus.PendingPublication,
            ConcessionStatus.Deleted,
        ])("returns false for an original concession in %s", (status) => {
            // Act
            const result = canCreateExecutionInfo({
                status,
                isAmendment: false,
            });

            // Assert
            expect(result).toBe(false);
        });

        it("returns false for an amendment working copy whatever its status", () => {
            // Arrange
            const status = ConcessionStatus.Open;

            // Act
            const result = canCreateExecutionInfo({
                status,
                isAmendment: true,
            });

            // Assert
            expect(result).toBe(false);
        });
    });
});
