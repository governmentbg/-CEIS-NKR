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

import { str } from "@/building-blocks/application/localization";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import * as getProcedureModule from "../../application/get-procedure/get-procedure";
import * as suspendProcedureModule from "../../application/suspend-procedure/suspend-procedure";
import { suspendProcedureAction } from "../../application/suspend-procedure/suspend-procedure.action";

const procedure = {
    id: "019ee082-1de6-7000-a92b-01af505a2bb6",
    concedentOrganizationId: "019ee082-1de6-7000-a92b-01af505a2ba0",
};
const proceduresPath = `/concedent/${procedure.concedentOrganizationId}/procedures`;

let canManageProcedureMock: MockInstance<
    typeof procedureAuthorizationService.canManageProcedure
>;
let getProcedureMock: MockInstance<typeof getProcedureModule.getProcedure>;
let suspendProcedureMock: MockInstance<
    typeof suspendProcedureModule.suspendProcedureUseCase
>;

beforeEach(() => {
    canManageProcedureMock = vi
        .spyOn(procedureAuthorizationService, "canManageProcedure")
        .mockResolvedValue(undefined);
    getProcedureMock = vi
        .spyOn(getProcedureModule, "getProcedure")
        .mockResolvedValue(procedure as never);
    suspendProcedureMock = vi
        .spyOn(suspendProcedureModule, "suspendProcedureUseCase")
        .mockResolvedValue(success());
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("suspendProcedureAction", () => {
    describe("success", () => {
        it("suspends the authorized procedure and revalidates its workspace, management page and the list", async () => {
            // Arrange & Act
            const result = await suspendProcedureAction({
                procedureId: procedure.id,
            });

            // Assert
            expectSuccessResult(result);
            expect(canManageProcedureMock).toHaveBeenCalledWith(procedure);
            expect(suspendProcedureMock).toHaveBeenCalledWith(procedure);
            expect(vi.mocked(revalidatePath).mock.calls).toEqual([
                [`${proceduresPath}/${procedure.id}`, "layout"],
                [`${proceduresPath}/${procedure.id}/management`],
                [proceduresPath],
            ]);
        });
    });

    describe("failure", () => {
        it("rejects an invalid procedure id without loading the procedure", async () => {
            // Arrange
            const invalidInput = { procedureId: "not-a-uuid" };

            // Act
            const result = await suspendProcedureAction(invalidInput);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["procedureId"]],
            });
            expect(getProcedureMock).not.toHaveBeenCalled();
        });

        it("returns not found without authorizing when the procedure does not exist", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(null);

            // Act
            const result = await suspendProcedureAction({
                procedureId: procedure.id,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(canManageProcedureMock).not.toHaveBeenCalled();
            expect(suspendProcedureMock).not.toHaveBeenCalled();
        });

        it("returns the use case failure without revalidating", async () => {
            // Arrange
            const useCaseFailure = failure({
                kind: failureKind.state,
                messageKeyword:
                    str.procedures.errors.procedureSuspensionRequiresOpenStatus,
            });
            suspendProcedureMock.mockResolvedValue(useCaseFailure);

            // Act
            const result = await suspendProcedureAction({
                procedureId: procedure.id,
            });

            // Assert
            expect(result).toBe(useCaseFailure);
            expect(vi.mocked(revalidatePath)).not.toHaveBeenCalled();
        });
    });
});
