import { beforeEach, describe, expect, it, vi } from "vitest";

const { contractFindManyMock } = vi.hoisted(() => ({
    contractFindManyMock: vi.fn(),
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    getDatabaseClient: () => ({
        concessionSubcontractingContract: {
            findMany: contractFindManyMock,
        },
    }),
}));

import { concessionSubcontractingReadOnlyRepository } from "../../infrastructure/concession-subcontracting-read-only-repository";

const concessionId = "11111111-1111-4111-8111-111111111111";
const activityId = "33333333-3333-4333-8333-333333333333";

beforeEach(() => {
    contractFindManyMock.mockReset();
    contractFindManyMock.mockResolvedValue([]);
});

describe("concessionSubcontractingReadOnlyRepository", () => {
    describe("findListEntryUsage", () => {
        describe("success", () => {
            it("returns no usages without querying when no activity is selected", async () => {
                // Arrange
                const input = {
                    concessionId,
                    activityIds: [],
                };

                // Act
                const usages =
                    await concessionSubcontractingReadOnlyRepository.findListEntryUsage(
                        input,
                    );

                // Assert
                expect(usages).toEqual([]);
                expect(contractFindManyMock).not.toHaveBeenCalled();
            });

            it("maps the contracts that use a selected activity to their id and number", async () => {
                // Arrange
                const contractId = "55555555-5555-4555-8555-555555555555";
                const contractNumber = "СП-1/2026";
                const input = {
                    concessionId,
                    activityIds: [activityId],
                };
                contractFindManyMock.mockResolvedValue([
                    { id: contractId, contractNumber },
                ]);

                // Act
                const usages =
                    await concessionSubcontractingReadOnlyRepository.findListEntryUsage(
                        input,
                    );

                // Assert
                expect(usages).toEqual([{ contractId, contractNumber }]);
                expect(contractFindManyMock).toHaveBeenCalledWith(
                    expect.objectContaining({
                        where: {
                            concessionId,
                            activities: {
                                some: { activityId: { in: [activityId] } },
                            },
                        },
                    }),
                );
            });
        });
    });
});
