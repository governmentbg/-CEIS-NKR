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
import { authorizationService } from "@/building-blocks/infrastructure/authorization";
import { expectFailureResult } from "@/tests/default-assertions";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import * as getProcedureModule from "../../application/get-procedure/get-procedure";
import * as publishProcedureAmendmentModule from "../../application/publish-procedure-amendment/publish-procedure-amendment";
import { publishProcedureAmendmentAction } from "../../application/publish-procedure-amendment/publish-procedure-amendment.action";

let canManageProcedureMock: MockInstance<
    typeof procedureAuthorizationService.canManageProcedure
>;
let getProcedureMock: MockInstance<typeof getProcedureModule.getProcedure>;
let publishAmendmentMock: MockInstance<
    typeof publishProcedureAmendmentModule.publishProcedureAmendment
>;

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";

beforeEach(() => {
    vi.spyOn(
        authorizationService,
        "getRequiredCurrentUserContext",
    ).mockResolvedValue({ userId: "user-1" } as never);
    canManageProcedureMock = vi
        .spyOn(procedureAuthorizationService, "canManageProcedure")
        .mockResolvedValue(undefined);
    getProcedureMock = vi.spyOn(getProcedureModule, "getProcedure");
    publishAmendmentMock = vi
        .spyOn(publishProcedureAmendmentModule, "publishProcedureAmendment")
        .mockResolvedValue(undefined as never);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("publishProcedureAmendmentAction", () => {
    describe("failure", () => {
        it("rejects an invalid procedure id without loading the procedure", async () => {
            // Arrange
            const invalidInput = { procedureId: "not-a-uuid" };

            // Act
            const result = await publishProcedureAmendmentAction(invalidInput);

            // Assert
            expectFailureResult(result);
            expect(getProcedureMock).not.toHaveBeenCalled();
        });

        it("returns a not-found failure without publishing when the amendment does not exist", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(null);

            // Act
            const result = await publishProcedureAmendmentAction({
                procedureId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(canManageProcedureMock).not.toHaveBeenCalled();
            expect(publishAmendmentMock).not.toHaveBeenCalled();
        });
    });
});
