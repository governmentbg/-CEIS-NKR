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
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import * as getConcessionModule from "../../application/get-concession/get-concession";
import * as updateModule from "../../application/update-special-law-concession-basic-data/update-special-law-concession-basic-data";
import { updateSpecialLawConcessionBasicDataAction } from "../../application/update-special-law-concession-basic-data/update-special-law-concession-basic-data.action";
import type { UpdateSpecialLawConcessionBasicDataFormInput } from "../../application/update-special-law-concession-basic-data/update-special-law-concession-basic-data.validation";

const concessionId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const concedentOrganizationId = "11111111-1111-7111-8111-111111111111";
const concession = { id: concessionId, concedentOrganizationId } as never;

const basicDataInput: UpdateSpecialLawConcessionBasicDataFormInput = {
    concessionId,
    concessionName: "Концесия за морски плаж Северен",
    concedentName: "Кмет на община Тестово",
    geoLat: 43.2,
    geoLng: 28.01,
};

let canManageConcessionMock: MockInstance<
    typeof concessionAuthorizationService.canManageConcession
>;
let getConcessionMock: MockInstance<typeof getConcessionModule.getConcession>;
let updateUseCaseMock: MockInstance<
    typeof updateModule.updateSpecialLawConcessionBasicDataUseCase
>;

beforeEach(() => {
    canManageConcessionMock = vi
        .spyOn(concessionAuthorizationService, "canManageConcession")
        .mockResolvedValue(undefined);
    getConcessionMock = vi
        .spyOn(getConcessionModule, "getConcession")
        .mockResolvedValue(concession);
    updateUseCaseMock = vi
        .spyOn(updateModule, "updateSpecialLawConcessionBasicDataUseCase")
        .mockResolvedValue(success());
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("updateSpecialLawConcessionBasicDataAction", () => {
    describe("success", () => {
        it("passes the concession and the validated input to the use case and revalidates the concession list", async () => {
            // Act
            const result =
                await updateSpecialLawConcessionBasicDataAction(basicDataInput);

            // Assert
            expectSuccessResult(result);
            expect(getConcessionMock).toHaveBeenCalledWith(concessionId);
            expect(canManageConcessionMock).toHaveBeenCalledWith(concession);
            expect(updateUseCaseMock).toHaveBeenCalledWith(
                concession,
                basicDataInput,
            );
            expect(vi.mocked(revalidatePath)).toHaveBeenCalledWith(
                `/concedent/${concedentOrganizationId}/concessions`,
            );
        });
    });

    describe("failure", () => {
        it("rejects an input whose concession id is not a UUID before loading the concession", async () => {
            // Arrange
            const input = { ...basicDataInput, concessionId: "not-a-uuid" };

            // Act
            const result =
                await updateSpecialLawConcessionBasicDataAction(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["concessionId"]],
            });
            expect(getConcessionMock).not.toHaveBeenCalled();
            expect(updateUseCaseMock).not.toHaveBeenCalled();
        });

        it("rejects a concession that does not exist", async () => {
            // Arrange
            getConcessionMock.mockResolvedValue(null);

            // Act
            const result =
                await updateSpecialLawConcessionBasicDataAction(basicDataInput);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.notFound,
            );
            expect(canManageConcessionMock).not.toHaveBeenCalled();
            expect(updateUseCaseMock).not.toHaveBeenCalled();
        });

        it("propagates the authorization refusal without updating", async () => {
            // Arrange
            const forbidden = new Error("forbidden");
            canManageConcessionMock.mockRejectedValue(forbidden);

            // Act
            const action =
                updateSpecialLawConcessionBasicDataAction(basicDataInput);

            // Assert
            await expect(action).rejects.toBe(forbidden);
            expect(updateUseCaseMock).not.toHaveBeenCalled();
            expect(vi.mocked(revalidatePath)).not.toHaveBeenCalled();
        });

        it("returns the use case refusal without revalidating any page", async () => {
            // Arrange
            const refusal = failure({
                kind: failureKind.state,
                messageKeyword:
                    str.concessions.errors
                        .specialLawConcessionRequiresDedicatedUpdate,
            });
            updateUseCaseMock.mockResolvedValue(refusal);

            // Act
            const result =
                await updateSpecialLawConcessionBasicDataAction(basicDataInput);

            // Assert
            expect(result).toBe(refusal);
            expect(vi.mocked(revalidatePath)).not.toHaveBeenCalled();
        });
    });
});
