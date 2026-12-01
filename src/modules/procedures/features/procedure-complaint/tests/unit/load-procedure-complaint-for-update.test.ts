import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

const { findByIdMock, getProcedureForUpdateMock, lockByProcedureIdMock } =
    vi.hoisted(() => ({
        findByIdMock: vi.fn(),
        getProcedureForUpdateMock: vi.fn(),
        lockByProcedureIdMock: vi.fn(),
    }));

vi.mock("../../../procedure", () => ({
    getProcedureForUpdate: getProcedureForUpdateMock,
}));

vi.mock("../../infrastructure/procedure-complaint-repository", () => ({
    procedureComplaintRepository: {
        findById: findByIdMock,
        lockByProcedureId: lockByProcedureIdMock,
    },
}));

import { loadProcedureComplaintForUpdate } from "../../application/load-procedure-complaint-for-update/load-procedure-complaint-for-update";

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const procedureComplaintId = "019ee082-1de6-7000-a92b-01af505a2bc1";
const procedure = { id: procedureId };
const procedureComplaint = { id: procedureComplaintId };

beforeEach(() => {
    vi.clearAllMocks();
    lockByProcedureIdMock.mockResolvedValue(undefined);
    findByIdMock.mockResolvedValue(procedureComplaint);
    getProcedureForUpdateMock.mockResolvedValue(procedure);
});

describe("loadProcedureComplaintForUpdate", () => {
    describe("success", () => {
        it("locks the procedure and re-reads the complaint and the procedure under that lock", async () => {
            // Arrange
            const request = { procedureComplaintId, procedureId };

            // Act
            const result = await loadProcedureComplaintForUpdate(request);

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({ procedureComplaint, procedure });
            expect(lockByProcedureIdMock).toHaveBeenCalledWith(procedureId);
            expect(findByIdMock).toHaveBeenCalledWith(procedureComplaintId);
            expect(getProcedureForUpdateMock).toHaveBeenCalledWith(procedureId);
        });
    });

    describe("failure", () => {
        it("reports not found when the complaint no longer exists", async () => {
            // Arrange
            findByIdMock.mockResolvedValue(null);

            // Act
            const result = await loadProcedureComplaintForUpdate({
                procedureComplaintId,
                procedureId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
        });
    });
});
