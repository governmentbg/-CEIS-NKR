import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../infrastructure/concession-repository", () => ({
    concessionRepository: {
        updateIfUnchanged: vi.fn(),
    },
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransaction: vi.fn(<T>(work: () => Promise<T>) => work()),
}));

const { writeLogMock } = vi.hoisted(() => ({
    writeLogMock: vi.fn(),
}));

vi.mock("@/building-blocks/application-log", () => ({
    applicationLogModuleType: { concession: "concession" },
    applicationLogOperationType: { deleteConcession: "delete-concession" },
    prepareCurrentUserOperationLog: vi.fn(async () => writeLogMock),
}));

import { str } from "@/building-blocks/application/localization";
import { failure, failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { deleteConcession } from "../../application/delete-concession/delete-concession";
import { ConcessionStatus } from "../../domain/concession-status";
import { concessionRepository } from "../../infrastructure/concession-repository";

const updateIfUnchangedMock = vi.mocked(concessionRepository.updateIfUnchanged);

const concessionId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const deletedAt = new Date("2026-10-01T08:00:00.000Z");

function buildDraft(deleteResult: unknown = { isSuccess: true }) {
    return {
        id: concessionId,
        status: ConcessionStatus.Draft,
        delete: vi.fn(() => deleteResult),
    };
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe("deleteConcession", () => {
    describe("success", () => {
        it("soft-deletes the draft against the status it was loaded with and logs the deletion", async () => {
            // Arrange
            const concession = buildDraft();
            updateIfUnchangedMock.mockResolvedValue(true);

            // Act
            const result = await deleteConcession(
                concession as never,
                deletedAt,
            );

            // Assert
            expectSuccessResult(result);
            expect(concession.delete).toHaveBeenCalledWith({ deletedAt });
            expect(updateIfUnchangedMock).toHaveBeenCalledWith(
                concession,
                ConcessionStatus.Draft,
            );
            expect(writeLogMock).toHaveBeenCalledWith({ concessionId });
        });
    });

    describe("failure", () => {
        it("returns the entity's refusal without touching the repository", async () => {
            // Arrange
            const refusal = failure({
                kind: failureKind.state,
                messageKeyword: str.concessions.errors.notInDraftStatus,
            });
            const concession = buildDraft(refusal);

            // Act
            const result = await deleteConcession(
                concession as never,
                deletedAt,
            );

            // Assert
            expect(result).toBe(refusal);
            expect(updateIfUnchangedMock).not.toHaveBeenCalled();
        });

        it("rejects a draft whose status changed concurrently before the write", async () => {
            // Arrange
            const concession = buildDraft();
            updateIfUnchangedMock.mockResolvedValue(false);

            // Act
            const result = await deleteConcession(
                concession as never,
                deletedAt,
            );

            // Assert
            expectFailureResult(result);
            expect(result.error).toEqual(
                expect.objectContaining({
                    kind: failureKind.state,
                    messageKeyword: str.concessions.errors.notInDraftStatus,
                }),
            );
            expect(writeLogMock).not.toHaveBeenCalled();
        });
    });
});
