import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import { str } from "@/building-blocks/application/localization";
import * as applicationLog from "@/building-blocks/application-log";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import * as database from "@/building-blocks/infrastructure/database";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import * as createAmendmentModule from "../../application/create-procedure-amendment/create-procedure-amendment";
import {
    resumeProcedureAmendmentOutcome,
    resumeProcedureWithAmendmentUseCase,
} from "../../application/resume-procedure-from-suspension/resume-procedure-with-amendment";
import { ProcedureStatus } from "../../domain/procedure-status";
import { procedureRepository } from "../../infrastructure/procedure-repository";

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const amendmentId = "019ee082-1de6-7000-a92b-01af505a2bb7";

const writeLogMock = vi.fn();
const resumeMock = vi.fn();

let findByIdForUpdateMock: MockInstance<
    typeof procedureRepository.findByIdForUpdate
>;
let findAmendmentMock: MockInstance<
    typeof procedureRepository.findAmendmentByOriginalId
>;
let updateMock: MockInstance<typeof procedureRepository.update>;
let createAmendmentMock: MockInstance<
    typeof createAmendmentModule.createProcedureAmendmentUseCase
>;

function buildLockedProcedure() {
    return {
        id: procedureId,
        status: ProcedureStatus.Open,
        resumeFromSuspension: resumeMock,
    };
}

function buildAmendment(status: ProcedureStatus) {
    return { id: amendmentId, status };
}

beforeEach(() => {
    vi.spyOn(database, "executeInTransactionForResult").mockImplementation(
        async (work) => work(),
    );
    vi.spyOn(
        applicationLog,
        "prepareCurrentUserOperationLog",
    ).mockResolvedValue(writeLogMock);
    findByIdForUpdateMock = vi
        .spyOn(procedureRepository, "findByIdForUpdate")
        .mockResolvedValue(buildLockedProcedure() as never);
    findAmendmentMock = vi
        .spyOn(procedureRepository, "findAmendmentByOriginalId")
        .mockResolvedValue(null);
    updateMock = vi
        .spyOn(procedureRepository, "update")
        .mockResolvedValue(undefined as never);
    createAmendmentMock = vi
        .spyOn(createAmendmentModule, "createProcedureAmendmentUseCase")
        .mockResolvedValue(success({ amendmentId }));
    writeLogMock.mockResolvedValue(undefined);
    resumeMock.mockReturnValue(success());
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
});

describe("resumeProcedureWithAmendmentUseCase", () => {
    describe("success", () => {
        it("resumes the locked procedure and creates the amendment when there is none", async () => {
            // Arrange
            const procedure = { id: procedureId };

            // Act
            const result = await resumeProcedureWithAmendmentUseCase(
                procedure as never,
            );

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                outcome: resumeProcedureAmendmentOutcome.created,
                amendmentId,
            });
            expect(findByIdForUpdateMock).toHaveBeenCalledWith(procedureId);
            expect(resumeMock).toHaveBeenCalledWith({
                resumptionAt: expect.any(Date),
            });
            expect(updateMock).toHaveBeenCalledTimes(1);
            expect(createAmendmentMock).toHaveBeenCalledTimes(1);
            expect(writeLogMock).toHaveBeenCalledWith({
                procedureId,
                resumedToStatus: ProcedureStatus.Open,
                amendmentId,
                amendmentOutcome: resumeProcedureAmendmentOutcome.created,
            });
        });

        it("reuses an amendment still in draft without creating another", async () => {
            // Arrange
            findAmendmentMock.mockResolvedValue(
                buildAmendment(ProcedureStatus.Draft) as never,
            );

            // Act
            const result = await resumeProcedureWithAmendmentUseCase({
                id: procedureId,
            } as never);

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                outcome: resumeProcedureAmendmentOutcome.reused,
                amendmentId,
            });
            expect(createAmendmentMock).not.toHaveBeenCalled();
        });

        it("creates nothing while an amendment is pending publication", async () => {
            // Arrange
            findAmendmentMock.mockResolvedValue(
                buildAmendment(ProcedureStatus.PendingPublication) as never,
            );

            // Act
            const result = await resumeProcedureWithAmendmentUseCase({
                id: procedureId,
            } as never);

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                outcome: resumeProcedureAmendmentOutcome.pendingPublication,
                amendmentId: null,
            });
            expect(createAmendmentMock).not.toHaveBeenCalled();
            expect(writeLogMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    amendmentId: null,
                    amendmentOutcome:
                        resumeProcedureAmendmentOutcome.pendingPublication,
                }),
            );
        });
    });

    describe("failure", () => {
        it("reports not found when the procedure disappeared", async () => {
            // Arrange
            findByIdForUpdateMock.mockResolvedValue(null);

            // Act
            const result = await resumeProcedureWithAmendmentUseCase({
                id: procedureId,
            } as never);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(updateMock).not.toHaveBeenCalled();
        });

        it("returns the entity failure for a procedure that is not suspended", async () => {
            // Arrange
            const resumeFailure = failure({
                kind: failureKind.state,
                messageKeyword:
                    str.procedures.errors.procedureResumeRequiresSuspension,
            });
            resumeMock.mockReturnValue(resumeFailure);

            // Act
            const result = await resumeProcedureWithAmendmentUseCase({
                id: procedureId,
            } as never);

            // Assert
            expect(result).toBe(resumeFailure);
            expect(updateMock).not.toHaveBeenCalled();
            expect(createAmendmentMock).not.toHaveBeenCalled();
            expect(writeLogMock).not.toHaveBeenCalled();
        });

        it("returns the amendment failure without logging, so the transaction rolls the resume back", async () => {
            // Arrange
            const createFailure = failure({
                kind: failureKind.state,
                messageKeyword: str.procedures.errors.amendmentAlreadyExists,
            });
            createAmendmentMock.mockResolvedValue(createFailure);

            // Act
            const result = await resumeProcedureWithAmendmentUseCase({
                id: procedureId,
            } as never);

            // Assert
            expect(result).toBe(createFailure);
            expect(writeLogMock).not.toHaveBeenCalled();
        });
    });
});
