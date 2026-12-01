import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../infrastructure/concession-repository", () => ({
    concessionRepository: {
        findById: vi.fn(),
        update: vi.fn(),
    },
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransaction: vi.fn(<T>(work: () => Promise<T>) => work()),
}));

import { str } from "@/building-blocks/application/localization";
import { failure, failureKind } from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { returnConcessionToDraft } from "../../application/return-concession-to-draft/return-concession-to-draft";
import { concessionRepository } from "../../infrastructure/concession-repository";

const findByIdMock = vi.mocked(concessionRepository.findById);
const updateMock = vi.mocked(concessionRepository.update);
const executeInTransactionMock = vi.mocked(executeInTransaction);

const concessionId = "019ee082-1de6-7000-a92b-01af505a2bb6";

function buildConcession(returnToDraft: () => unknown) {
    return { id: concessionId, returnToDraft: vi.fn(returnToDraft) };
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe("returnConcessionToDraft", () => {
    describe("success", () => {
        it("sends the concession back to draft and persists it inside a transaction", async () => {
            // Arrange
            const concession = buildConcession(() => ({ isSuccess: true }));
            findByIdMock.mockResolvedValue(concession as never);

            // Act
            const result = await returnConcessionToDraft(concessionId);

            // Assert
            expectSuccessResult(result);
            expect(concession.returnToDraft).toHaveBeenCalledTimes(1);
            expect(executeInTransactionMock).toHaveBeenCalledTimes(1);
            expect(updateMock).toHaveBeenCalledWith(concession);
        });
    });

    describe("failure", () => {
        it("rejects a concession that does not exist", async () => {
            // Arrange
            findByIdMock.mockResolvedValue(null);

            // Act
            const result = await returnConcessionToDraft(concessionId);

            // Assert
            expectFailureResult(result);
            expect(result.error).toEqual(
                expect.objectContaining({
                    kind: failureKind.notFound,
                    messageKeyword: str.concessions.errors.notFound,
                }),
            );
            expect(updateMock).not.toHaveBeenCalled();
        });

        it("returns the entity's failure without persisting the concession", async () => {
            // Arrange
            const refusal = failure({
                kind: failureKind.state,
                messageKeyword: str.concessions.errors.notFound,
            });
            const concession = buildConcession(() => refusal);
            findByIdMock.mockResolvedValue(concession as never);

            // Act
            const result = await returnConcessionToDraft(concessionId);

            // Assert
            expect(result).toBe(refusal);
            expect(executeInTransactionMock).not.toHaveBeenCalled();
            expect(updateMock).not.toHaveBeenCalled();
        });
    });
});
