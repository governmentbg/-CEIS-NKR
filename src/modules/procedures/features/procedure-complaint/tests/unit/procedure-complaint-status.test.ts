import { describe, expect, it } from "vitest";

import { isValidProcedureComplaintDecisionType } from "../../domain/procedure-complaint-decision-type";
import {
    isLiveProcedureComplaintStatus,
    isPublicProcedureComplaintStatus,
    liveProcedureComplaintStatuses,
    ProcedureComplaintStatus,
    publicProcedureComplaintStatuses,
} from "../../domain/procedure-complaint-status";

describe("liveProcedureComplaintStatuses", () => {
    describe("success", () => {
        it("holds the statuses of a complaint whose data entry is unfinished", () => {
            // Arrange & Act
            const statuses = liveProcedureComplaintStatuses;

            // Assert
            expect(statuses).toEqual([
                ProcedureComplaintStatus.Draft,
                ProcedureComplaintStatus.Filled,
            ]);
        });
    });
});

describe("isLiveProcedureComplaintStatus", () => {
    describe("success", () => {
        it.each([
            ProcedureComplaintStatus.Draft,
            ProcedureComplaintStatus.Filled,
        ])("returns true for %s", (status) => {
            // Arrange & Act
            const isLive = isLiveProcedureComplaintStatus(status);

            // Assert
            expect(isLive).toBe(true);
        });

        it("returns false for published", () => {
            // Arrange
            const status = ProcedureComplaintStatus.Published;

            // Act
            const isLive = isLiveProcedureComplaintStatus(status);

            // Assert
            expect(isLive).toBe(false);
        });
    });
});

describe("publicProcedureComplaintStatuses", () => {
    describe("success", () => {
        it("holds only the published status", () => {
            // Arrange & Act
            const statuses = publicProcedureComplaintStatuses;

            // Assert
            expect(statuses).toEqual([ProcedureComplaintStatus.Published]);
        });
    });
});

describe("isPublicProcedureComplaintStatus", () => {
    describe("success", () => {
        it("returns true for published", () => {
            // Arrange
            const status = ProcedureComplaintStatus.Published;

            // Act
            const isPublic = isPublicProcedureComplaintStatus(status);

            // Assert
            expect(isPublic).toBe(true);
        });

        it.each([
            ProcedureComplaintStatus.Draft,
            ProcedureComplaintStatus.Filled,
        ])("returns false for %s", (status) => {
            // Arrange & Act
            const isPublic = isPublicProcedureComplaintStatus(status);

            // Assert
            expect(isPublic).toBe(false);
        });
    });
});

describe("isValidProcedureComplaintDecisionType", () => {
    describe("success", () => {
        it.each(["DECISION", "RULING"])("returns true for %s", (value) => {
            // Arrange & Act
            const isValid = isValidProcedureComplaintDecisionType(value);

            // Assert
            expect(isValid).toBe(true);
        });

        it.each(["UPHELD", "PUBLISHED"])("returns false for %s", (value) => {
            // Arrange & Act
            const isValid = isValidProcedureComplaintDecisionType(value);

            // Assert
            expect(isValid).toBe(false);
        });
    });
});
