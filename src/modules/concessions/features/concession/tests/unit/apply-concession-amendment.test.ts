import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../infrastructure/concession-repository", () => ({
    concessionRepository: {
        findById: vi.fn(),
        updateIfUnchanged: vi.fn(),
        deleteAmendment: vi.fn(),
    },
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransaction: vi.fn(<T>(work: () => Promise<T>) => work()),
}));

vi.mock("@/building-blocks/application-log", () => ({
    applicationLogActorContext: {
        runWithActor: vi.fn(async (_actor: unknown, work: () => unknown) =>
            work(),
        ),
    },
    applicationLogModuleType: { concession: "concession" },
    applicationLogOperationType: {
        applyConcessionAmendment: "apply-concession-amendment",
    },
    logCurrentUserOperation: vi.fn(),
}));

vi.mock(
    "../../../concession-documents/application/apply-amendment-concession-documents/apply-amendment-concession-documents",
    () => ({
        buildAmendmentConcessionDocumentMerge: vi.fn(),
        saveAmendmentConcessionDocumentMerge: vi.fn(),
    }),
);

vi.mock(
    "../../../concession-publication/application/reassign-amendment-concession-notice/reassign-amendment-concession-notice",
    () => ({ reassignAmendmentConcessionNotice: vi.fn() }),
);

import { str } from "@/building-blocks/application/localization";
import {
    applicationLogActorContext,
    logCurrentUserOperation,
} from "@/building-blocks/application-log";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import {
    buildAmendmentConcessionDocumentMerge,
    saveAmendmentConcessionDocumentMerge,
} from "../../../concession-documents/application/apply-amendment-concession-documents/apply-amendment-concession-documents";
import { reassignAmendmentConcessionNotice } from "../../../concession-publication/application/reassign-amendment-concession-notice/reassign-amendment-concession-notice";
import { applyConcessionAmendment } from "../../application/apply-concession-amendment/apply-concession-amendment";
import { ConcessionStatus } from "../../domain/concession-status";
import { concessionRepository } from "../../infrastructure/concession-repository";

const findByIdMock = vi.mocked(concessionRepository.findById);
const updateIfUnchangedMock = vi.mocked(concessionRepository.updateIfUnchanged);
const deleteAmendmentMock = vi.mocked(concessionRepository.deleteAmendment);
const buildMergeMock = vi.mocked(buildAmendmentConcessionDocumentMerge);
const saveMergeMock = vi.mocked(saveAmendmentConcessionDocumentMerge);
const reassignNoticeMock = vi.mocked(reassignAmendmentConcessionNotice);
const logOperationMock = vi.mocked(logCurrentUserOperation);
const runWithActorMock = vi.mocked(applicationLogActorContext.runWithActor);

const amendmentId = "019ee082-1de6-7000-a92b-01af505a2bb7";
const originalConcessionId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const authorUserId = "019ee082-1de6-7000-a92b-01af505a2bbb";
const mergePlan = { documents: [] };

function buildAmendment(updatedByUserId: string | null = authorUserId) {
    return {
        id: amendmentId,
        isAmendment: true,
        amendmentOfConcessionId: originalConcessionId,
        updatedByUserId,
    };
}

function buildOriginal(applyResult: unknown = success()) {
    return {
        id: originalConcessionId,
        status: ConcessionStatus.Open,
        law: "zuchk",
        applyAmendment: vi.fn(() => applyResult),
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    buildMergeMock.mockResolvedValue(success(mergePlan) as never);
    updateIfUnchangedMock.mockResolvedValue(true);
});

describe("applyConcessionAmendment", () => {
    describe("success", () => {
        it("merges the amendment without an audit entry when no author was recorded", async () => {
            // Arrange
            const amendment = buildAmendment(null);
            const original = buildOriginal();
            findByIdMock
                .mockResolvedValueOnce(amendment as never)
                .mockResolvedValueOnce(original as never);

            // Act
            const result = await applyConcessionAmendment(amendmentId);

            // Assert
            expectSuccessResult(result);
            expect(updateIfUnchangedMock).toHaveBeenCalledWith(
                original,
                ConcessionStatus.Open,
            );
            expect(reassignNoticeMock).toHaveBeenCalledWith({
                amendmentId,
                targetConcessionId: originalConcessionId,
            });
            expect(saveMergeMock).toHaveBeenCalledWith({
                merge: mergePlan,
                amendmentConcessionId: amendmentId,
                originalConcessionId,
            });
            expect(deleteAmendmentMock).toHaveBeenCalledWith(amendmentId);
            expect(runWithActorMock).not.toHaveBeenCalled();
            expect(logOperationMock).not.toHaveBeenCalled();
        });
    });

    describe("failure", () => {
        it("rejects an amendment that does not name the concession it amends", async () => {
            // Arrange
            findByIdMock.mockResolvedValueOnce({
                ...buildAmendment(),
                amendmentOfConcessionId: null,
            } as never);

            // Act
            const result = await applyConcessionAmendment(amendmentId);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.notFound,
            );
            expect(updateIfUnchangedMock).not.toHaveBeenCalled();
        });

        it("rejects an amendment whose original concession no longer exists", async () => {
            // Arrange
            findByIdMock
                .mockResolvedValueOnce(buildAmendment() as never)
                .mockResolvedValueOnce(null);

            // Act
            const result = await applyConcessionAmendment(amendmentId);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.notFound,
            );
            expect(updateIfUnchangedMock).not.toHaveBeenCalled();
        });

        it("returns the entity's refusal to apply the amendment without persisting the original", async () => {
            // Arrange
            const refusal = failure({
                kind: failureKind.state,
                messageKeyword: str.concessions.errors.notAnAmendment,
            });
            findByIdMock
                .mockResolvedValueOnce(buildAmendment() as never)
                .mockResolvedValueOnce(buildOriginal(refusal) as never);

            // Act
            const result = await applyConcessionAmendment(amendmentId);

            // Assert
            expect(result).toBe(refusal);
            expect(buildMergeMock).not.toHaveBeenCalled();
            expect(updateIfUnchangedMock).not.toHaveBeenCalled();
        });

        it("rejects the apply when the original changed while it was being prepared", async () => {
            // Arrange
            findByIdMock
                .mockResolvedValueOnce(buildAmendment() as never)
                .mockResolvedValueOnce(buildOriginal() as never);
            updateIfUnchangedMock.mockResolvedValue(false);

            // Act
            const result = await applyConcessionAmendment(amendmentId);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.amendmentOriginalChangedDuringApply,
            );
            expect(reassignNoticeMock).not.toHaveBeenCalled();
            expect(deleteAmendmentMock).not.toHaveBeenCalled();
        });
    });
});
