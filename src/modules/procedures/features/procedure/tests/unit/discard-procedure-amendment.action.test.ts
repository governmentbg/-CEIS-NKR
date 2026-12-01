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
import * as discardProcedureAmendmentModule from "../../application/discard-procedure-amendment/discard-procedure-amendment";
import { discardProcedureAmendmentAction } from "../../application/discard-procedure-amendment/discard-procedure-amendment.action";
import * as getProcedureModule from "../../application/get-procedure/get-procedure";

let canManageProcedureMock: MockInstance<
    typeof procedureAuthorizationService.canManageProcedure
>;
let getProcedureMock: MockInstance<typeof getProcedureModule.getProcedure>;
let discardAmendmentMock: MockInstance<
    typeof discardProcedureAmendmentModule.discardProcedureAmendmentUseCase
>;

const amendmentId = "019ee082-2000-7000-a92b-02af505a2bb6";

beforeEach(() => {
    canManageProcedureMock = vi
        .spyOn(procedureAuthorizationService, "canManageProcedure")
        .mockResolvedValue(undefined);
    getProcedureMock = vi.spyOn(getProcedureModule, "getProcedure");
    discardAmendmentMock = vi
        .spyOn(
            discardProcedureAmendmentModule,
            "discardProcedureAmendmentUseCase",
        )
        .mockResolvedValue(undefined as never);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("discardProcedureAmendmentAction", () => {
    describe("failure", () => {
        it("rejects an invalid amendment id without loading the amendment", async () => {
            // Arrange
            const invalidInput = { amendmentId: "not-a-uuid" };

            // Act
            const result = await discardProcedureAmendmentAction(invalidInput);

            // Assert
            expectFailureResult(result);
            expect(getProcedureMock).not.toHaveBeenCalled();
        });

        it("returns a not-found failure without discarding anything when the amendment does not exist", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(null);

            // Act
            const result = await discardProcedureAmendmentAction({
                amendmentId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(canManageProcedureMock).not.toHaveBeenCalled();
            expect(discardAmendmentMock).not.toHaveBeenCalled();
        });
    });
});
