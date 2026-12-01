import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import * as applicationLog from "@/building-blocks/application-log";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import * as database from "@/building-blocks/infrastructure/database";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { AmendmentDecision } from "../../../amendment-decision/domain/amendment-decision";
import { amendmentDecisionRepository } from "../../../amendment-decision/infrastructure/amendment-decision-repository";
import * as copyProcedureDocumentsToAmendment from "../../../procedure-documents/application/copy-procedure-documents-to-amendment/copy-procedure-documents-to-amendment";
import { createProcedureAmendmentUseCase } from "../../application/create-procedure-amendment/create-procedure-amendment";
import { procedureRepository } from "../../infrastructure/procedure-repository";

const writeLogMock = vi.fn();
let findAmendmentMock: MockInstance<
    typeof procedureRepository.findAmendmentByOriginalId
>;
let buildCopiesMock: MockInstance<
    typeof copyProcedureDocumentsToAmendment.buildAmendmentProcedureDocumentCopies
>;

const originalId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const amendmentId = "019ee082-2000-7000-a92b-02af505a2bb6";

const createAmendmentMock = vi.fn();

function buildOriginal() {
    return { id: originalId, createAmendment: createAmendmentMock } as never;
}

beforeEach(() => {
    vi.spyOn(
        applicationLog,
        "prepareCurrentUserOperationLog",
    ).mockResolvedValue(writeLogMock);
    vi.spyOn(database, "executeInTransaction").mockImplementation(
        async (operation) => operation(),
    );
    vi.spyOn(
        copyProcedureDocumentsToAmendment,
        "saveProcedureDocuments",
    ).mockResolvedValue(undefined as never);
    vi.spyOn(procedureRepository, "create").mockResolvedValue(
        undefined as never,
    );
    vi.spyOn(amendmentDecisionRepository, "create").mockResolvedValue(
        undefined as never,
    );
    findAmendmentMock = vi
        .spyOn(procedureRepository, "findAmendmentByOriginalId")
        .mockResolvedValue(null);
    createAmendmentMock.mockReturnValue(
        success({ amendment: { id: amendmentId } }),
    );
    buildCopiesMock = vi
        .spyOn(
            copyProcedureDocumentsToAmendment,
            "buildAmendmentProcedureDocumentCopies",
        )
        .mockResolvedValue(success({ documents: [] }) as never);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("createProcedureAmendmentUseCase", () => {
    describe("success", () => {
        it("creates the amendment with its decision and document copies and logs it", async () => {
            // Arrange
            const original = buildOriginal();

            // Act
            const result = await createProcedureAmendmentUseCase(original);

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({ amendmentId });
            expect(buildCopiesMock).toHaveBeenCalledWith({
                sourceProcedureId: originalId,
                amendmentProcedureId: amendmentId,
            });
            expect(writeLogMock).toHaveBeenCalledWith({
                procedureId: originalId,
                amendmentId,
            });
        });
    });

    describe("failure", () => {
        it("refuses a second amendment for the same procedure", async () => {
            // Arrange
            findAmendmentMock.mockResolvedValue({ id: amendmentId } as never);

            // Act
            const result = await createProcedureAmendmentUseCase(
                buildOriginal(),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(createAmendmentMock).not.toHaveBeenCalled();
        });

        it("returns the amendment decision failure without copying documents", async () => {
            // Arrange
            const invalidDecision = failure({
                kind: failureKind.validation,
                messageKeyword: "procedureIdInvalid",
            });
            vi.spyOn(AmendmentDecision, "create").mockReturnValue(
                invalidDecision as never,
            );

            // Act
            const result = await createProcedureAmendmentUseCase(
                buildOriginal(),
            );

            // Assert
            expect(result).toBe(invalidDecision);
            expect(buildCopiesMock).not.toHaveBeenCalled();
        });

        it("returns the document copy failure without creating the amendment", async () => {
            // Arrange
            const copyFailure = failure({
                kind: failureKind.state,
                messageKeyword: "documentNotCopyable",
            });
            buildCopiesMock.mockResolvedValue(copyFailure as never);

            // Act
            const result = await createProcedureAmendmentUseCase(
                buildOriginal(),
            );

            // Assert
            expect(result).toBe(copyFailure);
            expect(procedureRepository.create).not.toHaveBeenCalled();
        });
    });
});
