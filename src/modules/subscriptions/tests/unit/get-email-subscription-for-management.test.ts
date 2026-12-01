import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { SubscriptionFilterType } from "../../domain/subscription-filter-type";
import type { EmailSubscriptionManagementRow } from "../../infrastructure/models/subscription-read-models";

const {
    emailSubscriptionReadOnlyRepositoryMock,
    getPubliclyVisibleProcedureMock,
    getPubliclyVisibleConcessionMock,
} = vi.hoisted(() => ({
    emailSubscriptionReadOnlyRepositoryMock: {
        findById: vi.fn(),
    },
    getPubliclyVisibleProcedureMock: vi.fn(),
    getPubliclyVisibleConcessionMock: vi.fn(),
}));

vi.mock("../../infrastructure/email-subscription-read-only-repository", () => ({
    emailSubscriptionReadOnlyRepository:
        emailSubscriptionReadOnlyRepositoryMock,
}));

vi.mock("@/modules/procedures/contract", () => ({
    getPubliclyVisibleProcedure: getPubliclyVisibleProcedureMock,
}));

vi.mock("@/modules/concessions/contract", () => ({
    getPubliclyVisibleConcession: getPubliclyVisibleConcessionMock,
}));

import { getEmailSubscriptionForManagement } from "../../application/get-email-subscription-for-management/get-email-subscription-for-management";

const relatedProcedure = {
    concessionName: "Sunny Beach",
    publicationNumber: "00042-2026-0001",
};
const relatedConcession = {
    concessionName: "Harbour",
    publicationNumber: null,
};

function buildRow(
    filters: EmailSubscriptionManagementRow["filters"],
): EmailSubscriptionManagementRow {
    return {
        id: createUuid(),
        email: "subscriber@example.test",
        locale: "bg",
        filters,
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    getPubliclyVisibleProcedureMock.mockResolvedValue(null);
    getPubliclyVisibleConcessionMock.mockResolvedValue(null);
});

describe("getEmailSubscriptionForManagement", () => {
    describe("success", () => {
        it("returns null when no subscription has the given id", async () => {
            // Arrange
            const id = createUuid();
            emailSubscriptionReadOnlyRepositoryMock.findById.mockResolvedValue(
                null,
            );

            // Act
            const subscription = await getEmailSubscriptionForManagement(id);

            // Assert
            expect(subscription).toBeNull();
            expect(
                emailSubscriptionReadOnlyRepositoryMock.findById,
            ).toHaveBeenCalledWith(id);
        });

        it("attaches the publicly visible procedure to a procedure-changes filter", async () => {
            // Arrange
            const procedureId = createUuid();
            const filterId = createUuid();
            const row = buildRow([
                {
                    id: filterId,
                    type: SubscriptionFilterType.ProcedureChanges,
                    filter: { procedureId },
                    relatedItem: null,
                },
            ]);
            emailSubscriptionReadOnlyRepositoryMock.findById.mockResolvedValue(
                row,
            );
            getPubliclyVisibleProcedureMock.mockResolvedValue(relatedProcedure);

            // Act
            const subscription = await getEmailSubscriptionForManagement(
                row.id,
            );

            // Assert
            expect(getPubliclyVisibleProcedureMock).toHaveBeenCalledWith(
                procedureId,
            );
            expect(subscription?.filters[0]).toEqual({
                id: filterId,
                type: SubscriptionFilterType.ProcedureChanges,
                filter: { procedureId },
                relatedItem: relatedProcedure,
            });
        });

        it("attaches the publicly visible concession to a concession-changes filter", async () => {
            // Arrange
            const concessionId = createUuid();
            const filterId = createUuid();
            const row = buildRow([
                {
                    id: filterId,
                    type: SubscriptionFilterType.ConcessionChanges,
                    filter: { concessionId },
                    relatedItem: null,
                },
            ]);
            emailSubscriptionReadOnlyRepositoryMock.findById.mockResolvedValue(
                row,
            );
            getPubliclyVisibleConcessionMock.mockResolvedValue(
                relatedConcession,
            );

            // Act
            const subscription = await getEmailSubscriptionForManagement(
                row.id,
            );

            // Assert
            expect(getPubliclyVisibleConcessionMock).toHaveBeenCalledWith(
                concessionId,
            );
            expect(subscription?.filters[0].relatedItem).toEqual(
                relatedConcession,
            );
        });

        it("keeps new-procedures and new-concessions filters without a related item", async () => {
            // Arrange
            const newProceduresFilter = {
                id: createUuid(),
                type: SubscriptionFilterType.NewProcedures,
                filter: { concessionName: "Sunny Beach" },
                relatedItem: null,
            };
            const newConcessionsFilter = {
                id: createUuid(),
                type: SubscriptionFilterType.NewConcessions,
                filter: { concessionName: "Harbour" },
                relatedItem: null,
            };
            const row = buildRow([newProceduresFilter, newConcessionsFilter]);
            emailSubscriptionReadOnlyRepositoryMock.findById.mockResolvedValue(
                row,
            );

            // Act
            const subscription = await getEmailSubscriptionForManagement(
                row.id,
            );

            // Assert
            expect(subscription?.filters).toEqual([
                newProceduresFilter,
                newConcessionsFilter,
            ]);
            expect(getPubliclyVisibleProcedureMock).not.toHaveBeenCalled();
            expect(getPubliclyVisibleConcessionMock).not.toHaveBeenCalled();
        });

        it("returns the subscription with its own fields and each filter resolved", async () => {
            // Arrange
            const procedureId = createUuid();
            const row = buildRow([
                {
                    id: createUuid(),
                    type: SubscriptionFilterType.ProcedureChanges,
                    filter: { procedureId },
                    relatedItem: null,
                },
            ]);
            emailSubscriptionReadOnlyRepositoryMock.findById.mockResolvedValue(
                row,
            );
            getPubliclyVisibleProcedureMock.mockResolvedValue(null);

            // Act
            const subscription = await getEmailSubscriptionForManagement(
                row.id,
            );

            // Assert
            expect(subscription).toEqual({
                id: row.id,
                email: row.email,
                locale: row.locale,
                filters: [{ ...row.filters[0], relatedItem: null }],
            });
        });
    });
});
