import { describe, expect, it, vi } from "vitest";

vi.mock("@/building-blocks/application-log", () => ({
    applicationLogModuleType: { concedent: "concedent" },
    applicationLogOperationType: { updateConcedent: "updateConcedent" },
    prepareCurrentUserOperationLog: vi.fn(async () => vi.fn()),
}));
vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransaction: <T>(work: () => Promise<T>) => work(),
}));
vi.mock("@/building-blocks/infrastructure/domain-events", () => ({
    queuedDomainEventDispatcher: { dispatchMany: vi.fn() },
}));
vi.mock("../../infrastructure/concedent-repository", () => ({
    concedentRepository: {
        updateContactDetails: vi.fn(),
    },
}));

import { expectFailureResult } from "@/tests/default-assertions";
import { updateConcedentUseCase } from "../../application/update-concedent/update-concedent";
import { concedentRepository } from "../../infrastructure/concedent-repository";

const updateContactDetailsMock = vi.mocked(
    concedentRepository.updateContactDetails,
);

const concedentId = "11111111-1111-7111-8111-111111111111";

function buildConcedent() {
    return {
        id: concedentId,
        registerContactDetailsUpdated: vi.fn(() => ({ domainEvents: [] })),
    };
}

describe("updateConcedentUseCase", () => {
    describe("failure", () => {
        it("returns the contact-details failure and persists nothing", async () => {
            // Arrange
            const concedent = buildConcedent();
            const input = { contactDetails: [{ type: "service" }] } as never;

            // Act
            const result = await updateConcedentUseCase(
                input,
                concedent as never,
                [],
            );

            // Assert
            expectFailureResult(result, {
                kind: "validation",
                issuePaths: [["contactDetails"]],
            });
            expect(
                concedent.registerContactDetailsUpdated,
            ).not.toHaveBeenCalled();
            expect(updateContactDetailsMock).not.toHaveBeenCalled();
        });
    });
});
