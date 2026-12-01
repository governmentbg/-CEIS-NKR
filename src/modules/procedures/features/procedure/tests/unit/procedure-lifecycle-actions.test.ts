import { describe, expect, it } from "vitest";

import {
    isProcedureLifecycleActionExecutable,
    resolveProcedureManagementEntry,
} from "../../domain/procedure-lifecycle-actions";
import { ProcedureStatus } from "../../domain/procedure-status";

const allStatuses = Object.values(ProcedureStatus);

describe("isProcedureLifecycleActionExecutable", () => {
    describe("success", () => {
        it.each([ProcedureStatus.Open, ProcedureStatus.Suspended])(
            "returns true for an enriched original in %s, which can always be suspended or resumed",
            (status) => {
                // Act
                const result = isProcedureLifecycleActionExecutable({
                    status,
                    isAmendment: false,
                    isAwaitingEnrichment: false,
                });

                // Assert
                expect(result).toBe(true);
            },
        );

        it.each(
            allStatuses.filter(
                (status) =>
                    status !== ProcedureStatus.Open &&
                    status !== ProcedureStatus.Suspended,
            ),
        )("returns false in %s", (status) => {
            // Act
            const result = isProcedureLifecycleActionExecutable({
                status,
                isAmendment: false,
                isAwaitingEnrichment: false,
            });

            // Assert
            expect(result).toBe(false);
        });

        it("returns false for a migrated procedure awaiting enrichment", () => {
            // Act
            const result = isProcedureLifecycleActionExecutable({
                status: ProcedureStatus.Open,
                isAmendment: false,
                isAwaitingEnrichment: true,
            });

            // Assert
            expect(result).toBe(false);
        });

        it("returns false for an amendment", () => {
            // Act
            const result = isProcedureLifecycleActionExecutable({
                status: ProcedureStatus.Open,
                isAmendment: true,
                isAwaitingEnrichment: false,
            });

            // Assert
            expect(result).toBe(false);
        });
    });
});

describe("resolveProcedureManagementEntry", () => {
    describe("success", () => {
        it.each([ProcedureStatus.Draft, ProcedureStatus.PendingPublication])(
            "returns publication for an original in %s",
            (status) => {
                // Act
                const result = resolveProcedureManagementEntry({
                    status,
                    isAmendment: false,
                });

                // Assert
                expect(result).toBe("publication");
            },
        );

        it.each([
            ProcedureStatus.Open,
            ProcedureStatus.Suspended,
            ProcedureStatus.Completed,
            ProcedureStatus.Terminated,
        ])("returns management for an original in %s", (status) => {
            // Act
            const result = resolveProcedureManagementEntry({
                status,
                isAmendment: false,
            });

            // Assert
            expect(result).toBe("management");
        });

        it.each(allStatuses)(
            "returns publication for an amendment in %s",
            (status) => {
                // Act
                const result = resolveProcedureManagementEntry({
                    status,
                    isAmendment: true,
                });

                // Assert
                expect(result).toBe("publication");
            },
        );
    });
});
