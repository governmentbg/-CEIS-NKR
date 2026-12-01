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
import * as createProcedureModule from "../../application/create-procedure/create-procedure";
import { createProcedureAction } from "../../application/create-procedure/create-procedure.action";

let createUseCaseMock: MockInstance<
    typeof createProcedureModule.createProcedureUseCase
>;

beforeEach(() => {
    vi.spyOn(
        authorizationService,
        "getRequiredCurrentActiveOrganization",
    ).mockResolvedValue({
        id: "019ee082-0000-7000-a92b-00af505a2bb6",
    } as never);
    vi.spyOn(authorizationService, "requirePermissions").mockResolvedValue(
        undefined,
    );
    createUseCaseMock = vi.spyOn(
        createProcedureModule,
        "createProcedureUseCase",
    );
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("createProcedureAction", () => {
    describe("failure", () => {
        it("rejects an empty submission without creating a procedure", async () => {
            // Arrange
            const emptySubmission = {} as never;

            // Act
            const result = await createProcedureAction(emptySubmission);

            // Assert
            expectFailureResult(result);
            expect(createUseCaseMock).not.toHaveBeenCalled();
        });
    });
});
