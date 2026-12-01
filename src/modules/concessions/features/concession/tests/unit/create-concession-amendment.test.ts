import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../infrastructure/concession-repository", () => ({
    concessionRepository: {
        findAmendmentByOriginalId: vi.fn(),
        findByIdForUpdate: vi.fn(),
        create: vi.fn(),
    },
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransactionForResult: vi.fn(<T>(work: () => Promise<T>) => work()),
}));

const { writeLogMock } = vi.hoisted(() => ({ writeLogMock: vi.fn() }));

vi.mock("@/building-blocks/application-log", () => ({
    applicationLogModuleType: { concession: "concession" },
    applicationLogOperationType: {
        createConcessionAmendment: "create-concession-amendment",
    },
    prepareCurrentUserOperationLog: vi.fn(async () => writeLogMock),
}));

vi.mock(
    "../../../concession-documents/application/copy-concession-documents-to-amendment/copy-concession-documents-to-amendment",
    () => ({
        buildAmendmentConcessionDocumentCopies: vi.fn(),
        saveConcessionDocuments: vi.fn(),
    }),
);

import { str } from "@/building-blocks/application/localization";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";
import {
    buildAmendmentConcessionDocumentCopies,
    saveConcessionDocuments,
} from "../../../concession-documents/application/copy-concession-documents-to-amendment/copy-concession-documents-to-amendment";
import { createConcessionAmendmentUseCase } from "../../application/create-concession-amendment/create-concession-amendment";
import { concessionRepository } from "../../infrastructure/concession-repository";

const findAmendmentByOriginalIdMock = vi.mocked(
    concessionRepository.findAmendmentByOriginalId,
);
const findByIdForUpdateMock = vi.mocked(concessionRepository.findByIdForUpdate);
const createMock = vi.mocked(concessionRepository.create);
const buildDocumentCopiesMock = vi.mocked(
    buildAmendmentConcessionDocumentCopies,
);
const saveDocumentsMock = vi.mocked(saveConcessionDocuments);

const originalConcessionId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const amendmentConcessionId = "019ee082-1de6-7000-a92b-01af505a2bb7";
const copiedDocuments = [{ id: "019ee082-1de6-7000-a92b-01af505a2bb8" }];

function buildOriginal() {
    const amendment = { id: amendmentConcessionId };

    return {
        id: originalConcessionId,
        createAmendment: vi.fn(() => success({ amendment })),
        ensureAmendable: vi.fn(() => success()),
        amendment,
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    findAmendmentByOriginalIdMock.mockResolvedValue(null);
    buildDocumentCopiesMock.mockResolvedValue(
        success({ documents: copiedDocuments }) as never,
    );
});

describe("createConcessionAmendmentUseCase", () => {
    describe("failure", () => {
        it("rejects the amendment without persisting it when its documents cannot be copied", async () => {
            // Arrange
            const original = buildOriginal();
            const copyFailure = failure({
                kind: failureKind.notFound,
                messageKeyword: str.concessions.errors.notFound,
            });
            findByIdForUpdateMock.mockResolvedValue(original as never);
            buildDocumentCopiesMock.mockResolvedValue(copyFailure as never);

            // Act
            const result = await createConcessionAmendmentUseCase(
                original as never,
            );

            // Assert
            expect(result).toBe(copyFailure);
            expect(createMock).not.toHaveBeenCalled();
            expect(saveDocumentsMock).not.toHaveBeenCalled();
        });

        it("builds the document copies only once the original's lock is held", async () => {
            // Arrange
            const original = buildOriginal();
            findByIdForUpdateMock.mockResolvedValue(null);

            // Act
            await createConcessionAmendmentUseCase(original as never);

            // Assert
            expect(findByIdForUpdateMock).toHaveBeenCalledWith(
                originalConcessionId,
            );
            expect(buildDocumentCopiesMock).not.toHaveBeenCalled();
        });

        it("rejects the amendment when the original concession is no longer found under its lock", async () => {
            // Arrange
            const original = buildOriginal();
            findByIdForUpdateMock.mockResolvedValue(null);

            // Act
            const result = await createConcessionAmendmentUseCase(
                original as never,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.notFound,
            );
            expect(createMock).not.toHaveBeenCalled();
            expect(saveDocumentsMock).not.toHaveBeenCalled();
        });

        it("rejects the amendment when a concurrent request created one while the lock was waited for", async () => {
            // Arrange
            const original = buildOriginal();
            findByIdForUpdateMock.mockResolvedValue(original as never);
            findAmendmentByOriginalIdMock
                .mockResolvedValueOnce(null)
                .mockResolvedValueOnce({ id: amendmentConcessionId } as never);

            // Act
            const result = await createConcessionAmendmentUseCase(
                original as never,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.amendmentAlreadyExists,
            );
            expect(createMock).not.toHaveBeenCalled();
            expect(saveDocumentsMock).not.toHaveBeenCalled();
        });
    });
});
