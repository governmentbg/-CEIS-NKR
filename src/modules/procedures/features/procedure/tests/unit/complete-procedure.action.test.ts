import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import { failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import * as completeProcedureModule from "../../application/complete-procedure/complete-procedure";
import { completeProcedureAction } from "../../application/complete-procedure/complete-procedure.action";
import * as getProcedureModule from "../../application/get-procedure/get-procedure";

let canManageProcedureMock: MockInstance<
    typeof procedureAuthorizationService.canManageProcedure
>;
let getProcedureMock: MockInstance<typeof getProcedureModule.getProcedure>;
let completeProcedureMock: MockInstance<
    typeof completeProcedureModule.completeProcedureUseCase
>;

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";

beforeEach(() => {
    canManageProcedureMock = vi
        .spyOn(procedureAuthorizationService, "canManageProcedure")
        .mockResolvedValue(undefined);
    getProcedureMock = vi.spyOn(getProcedureModule, "getProcedure");
    completeProcedureMock = vi
        .spyOn(completeProcedureModule, "completeProcedureUseCase")
        .mockResolvedValue(undefined as never);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("completeProcedureAction", () => {
    describe("failure", () => {
        it("rejects an invalid procedure id without loading the procedure", async () => {
            // Arrange
            const invalidInput = { procedureId: "not-a-uuid" };

            // Act
            const result = await completeProcedureAction(invalidInput);

            // Assert
            expectFailureResult(result);
            expect(getProcedureMock).not.toHaveBeenCalled();
        });

        it("returns a not-found failure without completing anything when the procedure does not exist", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(null);

            // Act
            const result = await completeProcedureAction({ procedureId });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(canManageProcedureMock).not.toHaveBeenCalled();
            expect(completeProcedureMock).not.toHaveBeenCalled();
        });
    });
});
