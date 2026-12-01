import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    rootCreateMock,
    rootUpdateMock,
    activityCreateMock,
    activityUpdateMock,
    contractUpdateManyMock,
} = vi.hoisted(() => ({
    rootCreateMock: vi.fn(),
    rootUpdateMock: vi.fn(),
    activityCreateMock: vi.fn(),
    activityUpdateMock: vi.fn(),
    contractUpdateManyMock: vi.fn(),
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    getDatabaseClient: () => ({
        concessionSubcontracting: {
            create: rootCreateMock,
            update: rootUpdateMock,
        },
        concessionSubcontractingContract: {
            updateMany: contractUpdateManyMock,
        },
        concessionSubcontractingActivity: {
            create: activityCreateMock,
            delete: vi.fn(),
            update: activityUpdateMock,
        },
    }),
}));

import { expectSuccessResult } from "@/tests/default-assertions";
import { ConcessionSubcontracting } from "../../domain/concession-subcontracting";
import { concessionSubcontractingRepository } from "../../infrastructure/concession-subcontracting-repository";

const concessionId = "11111111-1111-4111-8111-111111111111";
const aggregateId = "22222222-2222-4222-8222-222222222222";

function buildPersistedAggregate(
    activities: { readonly id: string; readonly value: string }[] = [],
): ConcessionSubcontracting {
    return new ConcessionSubcontracting({
        id: aggregateId,
        concessionId,
        conditionsOnSubcontracting: null,
        participantDeclaredSubcontractorsInApplication: null,
        applicationSpecifiesNamedSubcontractors: null,
        subcontractedSharePercentage: null,
        activities: activities.map((activity) => ({
            ...activity,
            concessionSubcontractingId: aggregateId,
        })),
    });
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe("concessionSubcontractingRepository", () => {
    describe("save", () => {
        describe("success", () => {
            it("writes nothing for a persisted aggregate that has no pending changes", async () => {
                // Arrange
                const aggregate = buildPersistedAggregate();

                // Act
                await concessionSubcontractingRepository.save(aggregate);

                // Assert
                expect(rootCreateMock).not.toHaveBeenCalled();
                expect(rootUpdateMock).not.toHaveBeenCalled();
                expect(activityCreateMock).not.toHaveBeenCalled();
                expect(contractUpdateManyMock).not.toHaveBeenCalled();
            });

            it("writes the share percentage with the other root fields", async () => {
                // Arrange
                const aggregate = buildPersistedAggregate();
                const subcontractedSharePercentage = 40.5;
                expectSuccessResult(
                    aggregate.updateInfo({
                        conditionsOnSubcontracting: null,
                        participantDeclaredSubcontractorsInApplication: null,
                        applicationSpecifiesNamedSubcontractors: null,
                        subcontractedSharePercentage,
                        activities: [],
                    }),
                );

                // Act
                await concessionSubcontractingRepository.save(aggregate);

                // Assert
                expect(rootUpdateMock).toHaveBeenCalledWith({
                    data: {
                        conditionsOnSubcontracting: null,
                        participantDeclaredSubcontractorsInApplication: null,
                        applicationSpecifiesNamedSubcontractors: null,
                        subcontractedSharePercentage,
                    },
                    where: { id: aggregateId },
                });
                expect(contractUpdateManyMock).not.toHaveBeenCalled();
            });

            it("writes the edited value of a persisted activity and touches the contracts selecting it", async () => {
                // Arrange
                const activityId = "55555555-5555-4555-8555-555555555555";
                const aggregate = buildPersistedAggregate([
                    { id: activityId, value: "Строителство" },
                ]);
                const updatedValue = "Проектиране";
                aggregate.updateActivity(activityId, updatedValue);

                // Act
                await concessionSubcontractingRepository.save(aggregate);

                // Assert
                expect(activityUpdateMock).toHaveBeenCalledWith({
                    data: { value: updatedValue },
                    where: { id: activityId },
                });
                expect(contractUpdateManyMock).toHaveBeenCalledWith({
                    where: {
                        activities: {
                            some: { activityId: { in: [activityId] } },
                        },
                    },
                    data: { updatedAt: expect.any(Date) },
                });
            });

            it("touches no contract when a persisted activity is resubmitted unchanged", async () => {
                // Arrange
                const activityId = "66666666-6666-4666-8666-666666666666";
                const value = "Строителство";
                const aggregate = buildPersistedAggregate([
                    { id: activityId, value },
                ]);
                aggregate.updateActivity(activityId, value);

                // Act
                await concessionSubcontractingRepository.save(aggregate);

                // Assert
                expect(activityUpdateMock).not.toHaveBeenCalled();
                expect(contractUpdateManyMock).not.toHaveBeenCalled();
            });
        });
    });
});
