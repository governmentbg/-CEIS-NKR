import { revalidatePath } from "next/cache";
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import * as deleteProcedureModule from "../../application/delete-procedure/delete-procedure";
import { deleteProcedureAction } from "../../application/delete-procedure/delete-procedure.action";
import * as getProcedureModule from "../../application/get-procedure/get-procedure";

const revalidatePathMock = vi.mocked(revalidatePath);
let canManageProcedureMock: MockInstance<
    typeof procedureAuthorizationService.canManageProcedure
>;
let getProcedureMock: MockInstance<typeof getProcedureModule.getProcedure>;
let deleteProcedureMock: MockInstance<
    typeof deleteProcedureModule.deleteProcedure
>;

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const concedentOrganizationId = "019ee082-0000-7000-a92b-00af505a2bb6";
const procedure = { id: procedureId, concedentOrganizationId } as never;

beforeEach(() => {
    canManageProcedureMock = vi
        .spyOn(procedureAuthorizationService, "canManageProcedure")
        .mockResolvedValue(undefined);
    getProcedureMock = vi.spyOn(getProcedureModule, "getProcedure");
    deleteProcedureMock = vi.spyOn(deleteProcedureModule, "deleteProcedure");
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("deleteProcedureAction", () => {
    describe("success", () => {
        it("soft-deletes an authorized draft and revalidates the procedure and its listing", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(procedure);
            deleteProcedureMock.mockResolvedValue(success());

            // Act
            const result = await deleteProcedureAction({ procedureId });

            // Assert
            expectSuccessResult(result);
            expect(canManageProcedureMock).toHaveBeenCalledWith(procedure);
            expect(deleteProcedureMock).toHaveBeenCalledWith(procedure);
            expect(revalidatePathMock).toHaveBeenCalledWith(
                `/concedent/${concedentOrganizationId}/procedures/${procedureId}`,
                "layout",
            );
            expect(revalidatePathMock).toHaveBeenCalledWith(
                `/concedent/${concedentOrganizationId}/procedures`,
            );
        });
    });

    describe("failure", () => {
        it("rejects an invalid procedure id without loading the procedure", async () => {
            // Arrange
            const invalidInput = { procedureId: "not-a-uuid" };

            // Act
            const result = await deleteProcedureAction(invalidInput);

            // Assert
            expectFailureResult(result);
            expect(getProcedureMock).not.toHaveBeenCalled();
        });

        it("returns a not-found failure without deleting anything when the procedure does not exist", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(null);

            // Act
            const result = await deleteProcedureAction({ procedureId });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(deleteProcedureMock).not.toHaveBeenCalled();
        });

        it("returns the deletion failure without revalidating the pages", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(procedure);
            const notDraft = failure({
                kind: failureKind.state,
                messageKeyword: "notInDraftStatus",
            });
            deleteProcedureMock.mockResolvedValue(notDraft);

            // Act
            const result = await deleteProcedureAction({ procedureId });

            // Assert
            expect(result).toBe(notDraft);
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
