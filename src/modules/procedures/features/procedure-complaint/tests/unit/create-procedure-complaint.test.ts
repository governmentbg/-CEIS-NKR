import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

const { createComplaintMock, writeLogMock } = vi.hoisted(() => ({
    createComplaintMock: vi.fn(),
    writeLogMock: vi.fn(),
}));

vi.mock("@/building-blocks/application-log", async (original) => ({
    ...(await original<typeof import("@/building-blocks/application-log")>()),
    prepareCurrentUserOperationLog: vi.fn(() => Promise.resolve(writeLogMock)),
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransaction: <T>(work: () => Promise<T>) => work(),
    registerAuditActorSessionResolver: vi.fn(),
}));

vi.mock("../../../procedure", async () => {
    const { isLiveProcedureStatus } = await import(
        "../../../procedure/domain/procedure-status"
    );

    return { isLiveProcedureStatus };
});

vi.mock("../../infrastructure/procedure-complaint-repository", () => ({
    procedureComplaintRepository: {
        create: createComplaintMock,
    },
}));

import { ProcedureStatus } from "../../../procedure/domain/procedure-status";
import { createProcedureComplaintUseCase } from "../../application/create-procedure-complaint/create-procedure-complaint";

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";

beforeEach(() => {
    vi.clearAllMocks();
    createComplaintMock.mockResolvedValue(undefined);
    writeLogMock.mockResolvedValue(undefined);
});

describe("createProcedureComplaintUseCase", () => {
    describe("success", () => {
        it.each([ProcedureStatus.Open, ProcedureStatus.Suspended])(
            "registers an empty complaint against a %s procedure",
            async (status) => {
                // Arrange
                const procedure = {
                    id: procedureId,
                    status,
                    ensureNotAwaitingEnrichment: () => success(),
                };

                // Act
                const result = await createProcedureComplaintUseCase(
                    procedure as never,
                );

                // Assert
                expectSuccessResult(result);
                expect(createComplaintMock).toHaveBeenCalledTimes(1);
            },
        );

        it("registers an empty complaint against an open procedure and logs it", async () => {
            // Arrange
            const procedure = {
                id: procedureId,
                status: ProcedureStatus.Open,
                ensureNotAwaitingEnrichment: () => success(),
            };

            // Act
            const result = await createProcedureComplaintUseCase(
                procedure as never,
            );

            // Assert
            expectSuccessResult(result);
            const complaintId = result.value.procedureComplaintId;
            expect(createComplaintMock).toHaveBeenCalledWith(
                expect.objectContaining({ id: complaintId, procedureId }),
            );
            expect(writeLogMock).toHaveBeenCalledWith({
                procedureId,
                complaintId,
            });
        });
    });

    describe("failure", () => {
        it.each([
            ProcedureStatus.Draft,
            ProcedureStatus.PendingPublication,
            ProcedureStatus.Completed,
            ProcedureStatus.Terminated,
        ])(
            "rejects a %s procedure without writing the complaint",
            async (status) => {
                // Arrange
                const procedure = {
                    id: procedureId,
                    status,
                    ensureNotAwaitingEnrichment: () => success(),
                };

                // Act
                const result = await createProcedureComplaintUseCase(
                    procedure as never,
                );

                // Assert
                expectFailureResult(result, { kind: failureKind.state });
                expect(result.error.messageKeyword).toBe(
                    str.procedures.errors.complaintRequiresOpenProcedure,
                );
                expect(createComplaintMock).not.toHaveBeenCalled();
            },
        );

        it("rejects a procedure id that is not a uuid without writing the complaint", async () => {
            // Arrange
            const procedure = {
                id: "not-a-uuid",
                status: ProcedureStatus.Open,
                ensureNotAwaitingEnrichment: () => success(),
            };

            // Act
            const result = await createProcedureComplaintUseCase(
                procedure as never,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(createComplaintMock).not.toHaveBeenCalled();
            expect(writeLogMock).not.toHaveBeenCalled();
        });
    });
});
