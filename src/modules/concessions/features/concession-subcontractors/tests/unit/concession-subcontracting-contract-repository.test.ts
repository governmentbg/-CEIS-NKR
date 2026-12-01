import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    activityDeleteMock,
    activityCreateMock,
    activityFindManyMock,
    contractFindManyMock,
    contractFindUniqueMock,
    contractUpdateMock,
} = vi.hoisted(() => ({
    activityDeleteMock: vi.fn(),
    activityCreateMock: vi.fn(),
    activityFindManyMock: vi.fn(),
    contractFindManyMock: vi.fn(),
    contractFindUniqueMock: vi.fn(),
    contractUpdateMock: vi.fn(),
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    getDatabaseClient: () => ({
        concessionSubcontractingContract: {
            findMany: contractFindManyMock,
            findUnique: contractFindUniqueMock,
            update: contractUpdateMock,
        },
        concessionSubcontractingContractActivity: {
            create: activityCreateMock,
            delete: activityDeleteMock,
            findMany: activityFindManyMock,
        },
    }),
}));

import { ConcessionSubcontractingContract } from "../../domain/concession-subcontracting-contract";
import { ConcessionSubcontractingContractStatus } from "../../domain/concession-subcontracting-contract-status";
import { concessionSubcontractingContractRepository } from "../../infrastructure/concession-subcontracting-contract-repository";

const concessionId = "11111111-1111-4111-8111-111111111111";
const contractId = "22222222-2222-4222-8222-222222222222";
const firstActivityId = "33333333-3333-4333-8333-333333333333";
const keptActivityId = "34343434-3434-4343-8434-343434343434";
const addedActivityId = "35353535-3535-4535-8535-353535353535";

function buildContract(): ConcessionSubcontractingContract {
    const result = ConcessionSubcontractingContract.create({
        concessionId,
        status: ConcessionSubcontractingContractStatus.Active,
        contractNumber: "СП-1/2026",
        signedDate: new Date("2026-01-01"),
        providedToConcedentDate: new Date("2026-01-05"),
        effectiveDate: new Date("2026-01-10"),
        termInMonths: 24,
        subcontractorName: "Тест ООД",
        subcontractorCountryCode: "BGR",
        subcontractorRegister: null,
        subcontractorRegistrationNumber: null,
        subcontractorNamedInApplication: null,
        activityIds: [keptActivityId, addedActivityId],
    });

    if (!result.isSuccess) {
        throw new Error("The fixture contract must be valid.");
    }

    return result.value;
}

function buildRow() {
    return {
        id: contractId,
        concessionId,
        status: ConcessionSubcontractingContractStatus.Active,
        contractNumber: "СП-1/2026",
        signedDate: new Date("2026-01-01"),
        providedToConcedentDate: new Date("2026-01-05"),
        effectiveDate: new Date("2026-01-10"),
        termInMonths: 24,
        subcontractorName: "Тест ООД",
        subcontractorCountryCode: "BGR",
        subcontractorRegister: null,
        subcontractorRegistrationNumber: null,
        subcontractorNamedInApplication: null,
        activities: [{ activityId: firstActivityId }],
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    activityFindManyMock.mockResolvedValue([]);
});

describe("concessionSubcontractingContractRepository", () => {
    describe("findById", () => {
        describe("success", () => {
            it("returns null when no contract has the given id", async () => {
                // Arrange
                contractFindUniqueMock.mockResolvedValue(null);

                // Act
                const contract =
                    await concessionSubcontractingContractRepository.findById(
                        contractId,
                    );

                // Assert
                expect(contract).toBeNull();
            });
        });
    });

    describe("findAllByConcessionId", () => {
        describe("success", () => {
            it("maps each contract row to its activity ids in creation order", async () => {
                // Arrange
                contractFindManyMock.mockResolvedValue([buildRow()]);

                // Act
                const contracts =
                    await concessionSubcontractingContractRepository.findAllByConcessionId(
                        concessionId,
                    );

                // Assert
                expect(contractFindManyMock).toHaveBeenCalledWith(
                    expect.objectContaining({
                        where: { concessionId },
                        orderBy: { createdAt: "asc" },
                    }),
                );
                expect(contracts).toHaveLength(1);
                expect(contracts[0]?.id).toBe(contractId);
                expect(contracts[0]?.activityIds).toEqual([firstActivityId]);
            });
        });
    });

    describe("update", () => {
        describe("success", () => {
            it("removes the activities no longer selected and adds the newly selected ones", async () => {
                // Arrange
                const contract = buildContract();
                activityFindManyMock.mockResolvedValue([
                    { id: "row-activity-1", activityId: firstActivityId },
                    { id: "row-activity-2", activityId: keptActivityId },
                ]);

                // Act
                await concessionSubcontractingContractRepository.update(
                    contract,
                );

                // Assert
                expect(contractUpdateMock).toHaveBeenCalledWith(
                    expect.objectContaining({ where: { id: contract.id } }),
                );
                expect(activityDeleteMock).toHaveBeenCalledTimes(1);
                expect(activityDeleteMock).toHaveBeenCalledWith({
                    where: { id: "row-activity-1" },
                });
                expect(activityCreateMock).toHaveBeenCalledTimes(1);
                expect(activityCreateMock).toHaveBeenCalledWith({
                    data: {
                        id: expect.any(String),
                        contractId: contract.id,
                        activityId: addedActivityId,
                    },
                });
            });
        });
    });
});
