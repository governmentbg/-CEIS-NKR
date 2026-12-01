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
import * as getProcedureModule from "../../application/get-procedure/get-procedure";
import * as updateDraftBasicDataModule from "../../application/update-draft-basic-data/update-draft-basic-data";
import { updateDraftBasicDataAction } from "../../application/update-draft-basic-data/update-draft-basic-data.action";

const revalidatePathMock = vi.mocked(revalidatePath);
let canManageProcedureMock: MockInstance<
    typeof procedureAuthorizationService.canManageProcedure
>;
let getProcedureMock: MockInstance<typeof getProcedureModule.getProcedure>;
let useCaseMock: MockInstance<
    typeof updateDraftBasicDataModule.updateDraftBasicDataUseCase
>;

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const concedentOrganizationId = "019ee082-0000-7000-a92b-00af505a2bb6";
const procedure = { id: procedureId, concedentOrganizationId } as never;
const concessionName = "Концесия за плаж";
const validInput = { procedureId, concessionName };

beforeEach(() => {
    canManageProcedureMock = vi
        .spyOn(procedureAuthorizationService, "canManageProcedure")
        .mockResolvedValue(undefined);
    getProcedureMock = vi.spyOn(getProcedureModule, "getProcedure");
    useCaseMock = vi
        .spyOn(updateDraftBasicDataModule, "updateDraftBasicDataUseCase")
        .mockResolvedValue(success());
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("updateDraftBasicDataAction", () => {
    describe("success", () => {
        it("updates an authorized draft through the use case and revalidates the procedure list", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(procedure);

            // Act
            const result = await updateDraftBasicDataAction(validInput);

            // Assert
            expectSuccessResult(result);
            expect(canManageProcedureMock).toHaveBeenCalledWith(procedure);
            expect(useCaseMock).toHaveBeenCalledWith(
                procedure,
                expect.objectContaining(validInput),
            );
            expect(revalidatePathMock).toHaveBeenCalledWith(
                `/concedent/${concedentOrganizationId}/procedures`,
            );
        });
    });

    describe("failure", () => {
        it("rejects an invalid procedure id without loading the procedure", async () => {
            // Arrange
            const invalidInput = { ...validInput, procedureId: "not-a-uuid" };

            // Act
            const result = await updateDraftBasicDataAction(invalidInput);

            // Assert
            expectFailureResult(result);
            expect(getProcedureMock).not.toHaveBeenCalled();
        });

        it("returns a not-found failure without updating when the procedure does not exist", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(null);

            // Act
            const result = await updateDraftBasicDataAction(validInput);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(useCaseMock).not.toHaveBeenCalled();
        });

        it("returns the use case failure without revalidating", async () => {
            // Arrange
            const refused = failure({
                kind: failureKind.validation,
                messageKeyword: "concessionNameRequired",
            });
            getProcedureMock.mockResolvedValue(procedure);
            useCaseMock.mockResolvedValue(refused);

            // Act
            const result = await updateDraftBasicDataAction(validInput);

            // Assert
            expect(result).toBe(refused);
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
