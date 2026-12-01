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
import * as getProcedureModule from "../../application/get-procedure/get-procedure";
import * as terminateProcedureModule from "../../application/terminate-procedure/terminate-procedure";
import { terminateProcedureAction } from "../../application/terminate-procedure/terminate-procedure.action";

let canManageProcedureMock: MockInstance<
    typeof procedureAuthorizationService.canManageProcedure
>;
let getProcedureMock: MockInstance<typeof getProcedureModule.getProcedure>;
let terminateProcedureMock: MockInstance<
    typeof terminateProcedureModule.terminateProcedureUseCase
>;

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";

beforeEach(() => {
    canManageProcedureMock = vi
        .spyOn(procedureAuthorizationService, "canManageProcedure")
        .mockResolvedValue(undefined);
    getProcedureMock = vi.spyOn(getProcedureModule, "getProcedure");
    terminateProcedureMock = vi
        .spyOn(terminateProcedureModule, "terminateProcedureUseCase")
        .mockResolvedValue(undefined as never);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("terminateProcedureAction", () => {
    describe("failure", () => {
        it("rejects an invalid procedure id without loading the procedure", async () => {
            // Arrange
            const invalidInput = { procedureId: "not-a-uuid" };

            // Act
            const result = await terminateProcedureAction(invalidInput);

            // Assert
            expectFailureResult(result);
            expect(getProcedureMock).not.toHaveBeenCalled();
        });

        it("returns a not-found failure without terminating anything when the procedure does not exist", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(null);

            // Act
            const result = await terminateProcedureAction({ procedureId });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(canManageProcedureMock).not.toHaveBeenCalled();
            expect(terminateProcedureMock).not.toHaveBeenCalled();
        });
    });
});
