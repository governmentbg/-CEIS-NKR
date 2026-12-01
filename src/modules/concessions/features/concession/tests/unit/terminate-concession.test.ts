import { beforeEach, describe, expect, it, vi } from "vitest";

const { writeLogMock } = vi.hoisted(() => ({ writeLogMock: vi.fn() }));

vi.mock("../../infrastructure/concession-repository", () => ({
    concessionRepository: {
        findByIdForUpdate: vi.fn(),
        findAmendmentByOriginalId: vi.fn(),
        update: vi.fn(),
    },
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransactionForResult: vi.fn(<T>(work: () => Promise<T>) => work()),
}));

vi.mock("@/building-blocks/application-log", () => ({
    applicationLogModuleType: { concession: "concession" },
    applicationLogOperationType: {
        terminateConcession: "terminate-concession",
    },
    prepareCurrentUserOperationLog: vi.fn(async () => writeLogMock),
}));

vi.mock(
    "../../../concession-documents/application/validate-concession-termination-documents/validate-concession-termination-documents",
    () => ({ validateConcessionTerminationDocuments: vi.fn() }),
);

import { str } from "@/building-blocks/application/localization";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";
import { validateConcessionTerminationDocuments } from "../../../concession-documents/application/validate-concession-termination-documents/validate-concession-termination-documents";
import { terminateConcession } from "../../application/terminate-concession/terminate-concession";
import { ConcessionStatus } from "../../domain/concession-status";
import { concessionRepository } from "../../infrastructure/concession-repository";

const findByIdForUpdateMock = vi.mocked(concessionRepository.findByIdForUpdate);
const findAmendmentByOriginalIdMock = vi.mocked(
    concessionRepository.findAmendmentByOriginalId,
);
const updateMock = vi.mocked(concessionRepository.update);
const validateTerminationDocumentsMock = vi.mocked(
    validateConcessionTerminationDocuments,
);

const concessionId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const terminatedOn = new Date("2026-09-30T00:00:00.000Z");

function buildOpenConcession(terminate: () => unknown = () => success()) {
    return {
        id: concessionId,
        status: ConcessionStatus.Open,
        terminate: vi.fn(terminate),
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    findAmendmentByOriginalIdMock.mockResolvedValue(null);
    validateTerminationDocumentsMock.mockResolvedValue(success() as never);
});

describe("terminateConcession", () => {
    describe("failure", () => {
        it("rejects a concession that does not exist", async () => {
            // Arrange
            findByIdForUpdateMock.mockResolvedValue(null);

            // Act
            const result = await terminateConcession(
                concessionId,
                terminatedOn,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.notFound,
            );
            expect(updateMock).not.toHaveBeenCalled();
        });

        it("returns the entity's refusal without persisting the concession", async () => {
            // Arrange
            const refusal = failure({
                kind: failureKind.state,
                messageKeyword: str.concessions.errors.concessionNotTerminable,
            });
            const concession = buildOpenConcession(() => refusal);
            findByIdForUpdateMock.mockResolvedValue(concession as never);

            // Act
            const result = await terminateConcession(
                concessionId,
                terminatedOn,
            );

            // Assert
            expect(result).toBe(refusal);
            expect(concession.terminate).toHaveBeenCalledTimes(1);
            expect(updateMock).not.toHaveBeenCalled();
        });
    });
});
