import { describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization-keywords";
import {
    getConcessionSubcontractingContractStatusBadgeVariant,
    getConcessionSubcontractingContractStatusLabel,
} from "../../components/concession-subcontracting-contract-status-labels";
import { ConcessionSubcontractingContractStatus } from "../../domain/concession-subcontracting-contract-status";

const contractStatus = str.concessions.subcontracting.contractStatus;

describe("getConcessionSubcontractingContractStatusLabel", () => {
    describe("success", () => {
        it.each([
            [
                ConcessionSubcontractingContractStatus.PendingEffective,
                contractStatus.pendingEffective,
            ],
            [
                ConcessionSubcontractingContractStatus.Active,
                contractStatus.active,
            ],
            [
                ConcessionSubcontractingContractStatus.ActivePendingTermination,
                contractStatus.activePendingTermination,
            ],
            [
                ConcessionSubcontractingContractStatus.Fulfilled,
                contractStatus.fulfilled,
            ],
            [
                ConcessionSubcontractingContractStatus.Expired,
                contractStatus.expired,
            ],
            [
                ConcessionSubcontractingContractStatus.Terminated,
                contractStatus.terminated,
            ],
        ])("returns the label keyword for status %s", (status, keyword) => {
            // Arrange
            const expectedKeyword = keyword;

            // Act
            const label =
                getConcessionSubcontractingContractStatusLabel(status);

            // Assert
            expect(label).toBe(expectedKeyword);
        });
    });
});

describe("getConcessionSubcontractingContractStatusBadgeVariant", () => {
    describe("success", () => {
        it.each([
            [
                ConcessionSubcontractingContractStatus.PendingEffective,
                "secondary",
            ],
            [ConcessionSubcontractingContractStatus.Active, "success"],
            [
                ConcessionSubcontractingContractStatus.ActivePendingTermination,
                "warning",
            ],
            [ConcessionSubcontractingContractStatus.Fulfilled, "default"],
            [ConcessionSubcontractingContractStatus.Expired, "outline"],
            [ConcessionSubcontractingContractStatus.Terminated, "destructive"],
        ])("returns the badge variant for status %s", (status, variant) => {
            // Arrange
            const expectedVariant = variant;

            // Act
            const badgeVariant =
                getConcessionSubcontractingContractStatusBadgeVariant(status);

            // Assert
            expect(badgeVariant).toBe(expectedVariant);
        });
    });
});
