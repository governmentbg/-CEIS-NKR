import { beforeEach, describe, expect, it, vi } from "vitest";

import { keywords } from "@/building-blocks/domain/domain-keywords";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

const { findAllActiveByProcedureIdMock } = vi.hoisted(() => ({
    findAllActiveByProcedureIdMock: vi.fn(),
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransaction: <T>(work: () => Promise<T>) => work(),
}));

vi.mock("../../infrastructure/procedure-document-repository", () => ({
    procedureDocumentRepository: {
        findAllActiveByProcedureId: findAllActiveByProcedureIdMock,
    },
}));

import { buildAmendmentProcedureDocumentCopies } from "../../application/copy-procedure-documents-to-amendment/copy-procedure-documents-to-amendment";
import { ProcedureDocument } from "../../domain/procedure-document";
import { ProcedureDocumentType } from "../../domain/procedure-document-type";

const sourceProcedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const amendmentProcedureId = "019ee082-1de6-7000-a92b-01af505a2bb7";

function buildSource(): ProcedureDocument {
    const result = ProcedureDocument.create({
        procedureId: sourceProcedureId,
        type: ProcedureDocumentType.AmendedDocumentation,
        description: "Documentation",
        documentId: createUuid(),
    });
    expectSuccessResult(result);

    return result.value;
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe("buildAmendmentProcedureDocumentCopies", () => {
    describe("success", () => {
        it("copies every active document of the source procedure onto the amendment", async () => {
            // Arrange
            const first = buildSource();
            const second = buildSource();
            findAllActiveByProcedureIdMock.mockResolvedValue([first, second]);

            // Act
            const result = await buildAmendmentProcedureDocumentCopies({
                sourceProcedureId,
                amendmentProcedureId,
            });

            // Assert
            expectSuccessResult(result);
            expect(findAllActiveByProcedureIdMock).toHaveBeenCalledWith(
                sourceProcedureId,
            );
            expect(
                result.value.documents.map((document) => [
                    document.procedureId,
                    document.sourceProcedureDocumentId,
                ]),
            ).toEqual([
                [amendmentProcedureId, first.id],
                [amendmentProcedureId, second.id],
            ]);
        });
    });

    describe("failure", () => {
        it("returns the copy failure of a document that cannot be copied", async () => {
            // Arrange
            const deletedSource = buildSource();
            deletedSource.delete();
            findAllActiveByProcedureIdMock.mockResolvedValue([
                buildSource(),
                deletedSource,
            ]);

            // Act
            const result = await buildAmendmentProcedureDocumentCopies({
                sourceProcedureId,
                amendmentProcedureId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.procedureDocumentDeleted,
            );
        });
    });
});
