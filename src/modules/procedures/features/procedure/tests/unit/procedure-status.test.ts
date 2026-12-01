import { describe, expect, it } from "vitest";

import {
    isAmendableProcedureStatus,
    isEndedProcedureStatus,
    isLiveProcedureStatus,
    isPublishedProcedureStatus,
    isValidProcedureStatus,
    ProcedureStatus,
} from "../../domain/procedure-status";

describe("isValidProcedureStatus", () => {
    describe("success", () => {
        it("returns true for a known procedure status", () => {
            // Arrange
            const status = ProcedureStatus.Draft;

            // Act
            const isValid = isValidProcedureStatus(status);

            // Assert
            expect(isValid).toBe(true);
        });

        it("returns false for a value that is not a procedure status", () => {
            // Arrange
            const status = "ARCHIVED";

            // Act
            const isValid = isValidProcedureStatus(status);

            // Assert
            expect(isValid).toBe(false);
        });
    });
});

describe("isPublishedProcedureStatus", () => {
    describe("success", () => {
        it.each([
            ProcedureStatus.Open,
            ProcedureStatus.Suspended,
            ProcedureStatus.Completed,
            ProcedureStatus.Terminated,
        ])("returns true for the published status %s", (status) => {
            // Act
            const result = isPublishedProcedureStatus(status);

            // Assert
            expect(result).toBe(true);
        });

        it.each([ProcedureStatus.Draft, ProcedureStatus.PendingPublication])(
            "returns false for the pre-publication status %s",
            (status) => {
                // Act
                const result = isPublishedProcedureStatus(status);

                // Assert
                expect(result).toBe(false);
            },
        );
    });
});

describe("isAmendableProcedureStatus", () => {
    describe("success", () => {
        it.each([ProcedureStatus.Open, ProcedureStatus.Suspended])(
            "returns true for the live status %s",
            (status) => {
                // Act
                const result = isAmendableProcedureStatus(status);

                // Assert
                expect(result).toBe(true);
            },
        );

        it.each([
            ProcedureStatus.Draft,
            ProcedureStatus.PendingPublication,
            ProcedureStatus.Completed,
            ProcedureStatus.Terminated,
        ])("returns false for the status %s", (status) => {
            // Act
            const result = isAmendableProcedureStatus(status);

            // Assert
            expect(result).toBe(false);
        });
    });
});

describe("isEndedProcedureStatus", () => {
    describe("success", () => {
        it.each([ProcedureStatus.Completed, ProcedureStatus.Terminated])(
            "returns true for the terminal status %s",
            (status) => {
                // Act
                const result = isEndedProcedureStatus(status);

                // Assert
                expect(result).toBe(true);
            },
        );

        it.each([
            ProcedureStatus.Draft,
            ProcedureStatus.PendingPublication,
            ProcedureStatus.Open,
            ProcedureStatus.Suspended,
        ])("returns false for the running status %s", (status) => {
            // Act
            const result = isEndedProcedureStatus(status);

            // Assert
            expect(result).toBe(false);
        });
    });
});

describe("isLiveProcedureStatus", () => {
    describe("success", () => {
        it.each([ProcedureStatus.Open, ProcedureStatus.Suspended])(
            "returns true for the live status %s",
            (status) => {
                // Act
                const result = isLiveProcedureStatus(status);

                // Assert
                expect(result).toBe(true);
            },
        );

        it.each([
            ProcedureStatus.Draft,
            ProcedureStatus.PendingPublication,
            ProcedureStatus.Completed,
            ProcedureStatus.Terminated,
        ])("returns false for the status %s", (status) => {
            // Act
            const result = isLiveProcedureStatus(status);

            // Assert
            expect(result).toBe(false);
        });
    });
});
