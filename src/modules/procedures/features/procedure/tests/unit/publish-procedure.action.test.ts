import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import { authorizationService } from "@/building-blocks/infrastructure/authorization";
import { expectFailureResult } from "@/tests/default-assertions";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import * as getProcedureModule from "../../application/get-procedure/get-procedure";
import * as publishProcedureModule from "../../application/publish-procedure/publish-procedure";
import { publishProcedureAction } from "../../application/publish-procedure/publish-procedure.action";

let canManageProcedureMock: MockInstance<
    typeof procedureAuthorizationService.canManageProcedure
>;
let getProcedureMock: MockInstance<typeof getProcedureModule.getProcedure>;
let publishProcedureMock: MockInstance<
    typeof publishProcedureModule.publishProcedure
>;

beforeEach(() => {
    vi.spyOn(
        authorizationService,
        "getRequiredCurrentUserContext",
    ).mockResolvedValue({ userId: "user-1" } as never);
    canManageProcedureMock = vi
        .spyOn(procedureAuthorizationService, "canManageProcedure")
        .mockResolvedValue(undefined);
    getProcedureMock = vi.spyOn(getProcedureModule, "getProcedure");
    publishProcedureMock = vi.spyOn(publishProcedureModule, "publishProcedure");
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("publishProcedureAction", () => {
    describe("failure", () => {
        it("rejects an invalid procedure id without loading the procedure", async () => {
            // Arrange
            const invalidInput = { procedureId: "not-a-uuid" };

            // Act
            const result = await publishProcedureAction(invalidInput);

            // Assert
            expectFailureResult(result);
            expect(getProcedureMock).not.toHaveBeenCalled();
            expect(canManageProcedureMock).not.toHaveBeenCalled();
            expect(publishProcedureMock).not.toHaveBeenCalled();
        });
    });
});
