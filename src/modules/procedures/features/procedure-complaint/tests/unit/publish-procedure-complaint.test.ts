import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

const {
    ensureNewDocumentsBelongToComplaintMock,
    fillProcedureComplaintMock,
    loadProcedureComplaintForUpdateMock,
    procedureComplaintRepositoryUpdateMock,
    writeLogMock,
} = vi.hoisted(() => ({
    ensureNewDocumentsBelongToComplaintMock: vi.fn(),
    fillProcedureComplaintMock: vi.fn(),
    loadProcedureComplaintForUpdateMock: vi.fn(),
    procedureComplaintRepositoryUpdateMock: vi.fn(),
    writeLogMock: vi.fn(),
}));

vi.mock("@/building-blocks/application-log", async (original) => ({
    ...(await original<typeof import("@/building-blocks/application-log")>()),
    prepareCurrentUserOperationLog: vi.fn(() => Promise.resolve(writeLogMock)),
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransactionForResult: <T>(work: () => Promise<T>) => work(),
    registerAuditActorSessionResolver: vi.fn(),
}));

vi.mock("../../infrastructure/procedure-complaint-repository", () => ({
    procedureComplaintRepository: {
        update: procedureComplaintRepositoryUpdateMock,
    },
}));

vi.mock(
    "../../application/fill-procedure-complaint/fill-procedure-complaint",
    () => ({
        ensureNewDocumentsBelongToComplaint:
            ensureNewDocumentsBelongToComplaintMock,
        fillProcedureComplaint: fillProcedureComplaintMock,
    }),
);

vi.mock(
    "../../application/load-procedure-complaint-for-update/load-procedure-complaint-for-update",
    () => ({
        loadProcedureComplaintForUpdate: loadProcedureComplaintForUpdateMock,
    }),
);

import { publishProcedureComplaintUseCase } from "../../application/publish-procedure-complaint/publish-procedure-complaint";

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const procedureComplaintId = "019ee082-1de6-7000-a92b-01af505a2bc1";

const input = {} as never;

function buildComplaint() {
    return {
        id: procedureComplaintId,
        publish: vi.fn(() => success()),
    };
}

function buildProcedure() {
    return {
        id: procedureId,
        ensureNotAwaitingEnrichment: () => success(),
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    writeLogMock.mockResolvedValue(undefined);
    fillProcedureComplaintMock.mockReturnValue(
        success({ newAdditionalDocumentIds: [] }),
    );
    ensureNewDocumentsBelongToComplaintMock.mockResolvedValue(success());
    procedureComplaintRepositoryUpdateMock.mockResolvedValue(undefined);
});

describe("publishProcedureComplaintUseCase", () => {
    describe("success", () => {
        it("publishes the complaint and logs the publication without touching the procedure", async () => {
            // Arrange
            const complaint = buildComplaint();
            const procedure = buildProcedure();
            loadProcedureComplaintForUpdateMock.mockResolvedValue(
                success({ procedureComplaint: complaint, procedure }),
            );

            // Act
            const result = await publishProcedureComplaintUseCase(
                complaint as never,
                procedure as never,
                input,
            );

            // Assert
            expectSuccessResult(result);
            expect(complaint.publish).toHaveBeenCalledTimes(1);
            expect(procedureComplaintRepositoryUpdateMock).toHaveBeenCalledWith(
                complaint,
            );
            expect(writeLogMock).toHaveBeenCalledTimes(1);
            expect(writeLogMock).toHaveBeenCalledWith({
                procedureId,
                complaintId: procedureComplaintId,
            });
        });
    });

    describe("failure", () => {
        it("returns the lock failure without filling or publishing the complaint", async () => {
            // Arrange
            const lockFailure = failure({
                kind: failureKind.notFound,
                messageKeyword: str.procedures.errors.notFound,
            });
            loadProcedureComplaintForUpdateMock.mockResolvedValue(lockFailure);
            const complaint = buildComplaint();

            // Act
            const result = await publishProcedureComplaintUseCase(
                complaint as never,
                buildProcedure() as never,
                input,
            );

            // Assert
            expect(result).toBe(lockFailure);
            expect(fillProcedureComplaintMock).not.toHaveBeenCalled();
            expect(complaint.publish).not.toHaveBeenCalled();
        });

        it("returns the attachment failure before the complaint is written", async () => {
            // Arrange
            const complaint = buildComplaint();
            const procedure = buildProcedure();
            loadProcedureComplaintForUpdateMock.mockResolvedValue(
                success({ procedureComplaint: complaint, procedure }),
            );
            const attachFailure = failure({
                kind: failureKind.validation,
                messageKeyword: str.procedures.errors.notFound,
            });
            ensureNewDocumentsBelongToComplaintMock.mockResolvedValue(
                attachFailure,
            );

            // Act
            const result = await publishProcedureComplaintUseCase(
                complaint as never,
                procedure as never,
                input,
            );

            // Assert
            expect(result).toBe(attachFailure);
            expect(
                procedureComplaintRepositoryUpdateMock,
            ).not.toHaveBeenCalled();
            expect(writeLogMock).not.toHaveBeenCalled();
            expectFailureResult(result);
        });
    });
});
