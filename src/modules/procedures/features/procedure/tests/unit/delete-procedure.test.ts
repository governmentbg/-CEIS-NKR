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
import { deleteProcedure } from "../../application/delete-procedure/delete-procedure";
import { ProcedureStatus } from "../../domain/procedure-status";
import { procedureRepository } from "../../infrastructure/procedure-repository";

const writeLogMock = vi.fn();
let updateIfUnchangedMock: MockInstance<
    typeof procedureRepository.updateIfUnchanged
>;

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const deletedAt = new Date("2026-05-20T10:00:00.000Z");

const deleteMock = vi.fn();

function buildProcedure() {
    return {
        id: procedureId,
        status: ProcedureStatus.Draft,
        delete: deleteMock,
    } as never;
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(database, "executeInTransaction").mockImplementation(
        async (operation) => operation(),
    );
    vi.spyOn(
        applicationLog,
        "prepareCurrentUserOperationLog",
    ).mockResolvedValue(writeLogMock);
    deleteMock.mockReturnValue(success());
    updateIfUnchangedMock = vi
        .spyOn(procedureRepository, "updateIfUnchanged")
        .mockResolvedValue(true);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("deleteProcedure", () => {
    describe("success", () => {
        it("soft-deletes the draft against its loaded status and logs the deletion", async () => {
            // Arrange
            const procedure = buildProcedure();

            // Act
            const result = await deleteProcedure(procedure, deletedAt);

            // Assert
            expectSuccessResult(result);
            expect(deleteMock).toHaveBeenCalledWith({ deletedAt });
            expect(updateIfUnchangedMock).toHaveBeenCalledWith(procedure, {
                status: ProcedureStatus.Draft,
            });
            expect(writeLogMock).toHaveBeenCalledWith({ procedureId });
        });
    });

    describe("failure", () => {
        it("returns the domain failure without writing when the procedure cannot be deleted", async () => {
            // Arrange
            const refused = failure({
                kind: failureKind.state,
                messageKeyword: "notDeletable",
            });
            deleteMock.mockReturnValue(refused);

            // Act
            const result = await deleteProcedure(buildProcedure(), deletedAt);

            // Assert
            expect(result).toBe(refused);
            expect(updateIfUnchangedMock).not.toHaveBeenCalled();
        });

        it("returns a state error and logs nothing when the procedure changed since it was loaded", async () => {
            // Arrange
            updateIfUnchangedMock.mockResolvedValue(false);

            // Act
            const result = await deleteProcedure(buildProcedure(), deletedAt);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(writeLogMock).not.toHaveBeenCalled();
        });
    });
});
