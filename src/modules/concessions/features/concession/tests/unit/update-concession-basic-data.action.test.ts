import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("../../../../concession-authorization-service", () => ({
    concessionAuthorizationService: { canManageConcession: vi.fn() },
}));
vi.mock("../../application/get-concession/get-concession", () => ({
    getConcession: vi.fn(),
}));
vi.mock(
    "../../application/update-concession-basic-data/update-concession-basic-data",
    () => ({ updateConcessionBasicDataUseCase: vi.fn() }),
);

import { revalidatePath } from "next/cache";

import { str } from "@/building-blocks/application/localization";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { getConcession } from "../../application/get-concession/get-concession";
import { updateConcessionBasicDataUseCase } from "../../application/update-concession-basic-data/update-concession-basic-data";
import { updateConcessionBasicDataAction } from "../../application/update-concession-basic-data/update-concession-basic-data.action";
import type { UpdateConcessionBasicDataFormInput } from "../../application/update-concession-basic-data/update-concession-basic-data.validation";

const revalidatePathMock = vi.mocked(revalidatePath);
const canManageConcessionMock = vi.mocked(
    concessionAuthorizationService.canManageConcession,
);
const getConcessionMock = vi.mocked(getConcession);
const updateConcessionBasicDataUseCaseMock = vi.mocked(
    updateConcessionBasicDataUseCase,
);

const concessionId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const concedentOrganizationId = "11111111-1111-7111-8111-111111111111";
const concession = { id: concessionId, concedentOrganizationId } as never;

const basicDataInput: UpdateConcessionBasicDataFormInput = {
    concessionId,
    contractValueEur: null,
    contractSignedOn: null,
    contractStartsOn: null,
    contractDurationMonths: null,
    concessionName: "Концесия за морски плаж",
    concedentName: "Кмет на община Тестово",
    jointConcedentNames: [],
    subjectShortDescription: null,
    objectShortDescription: null,
    concessionTerritory: null,
    placesOfPerformance: [],
    geoLat: null,
    geoLng: null,
    awardDecisionNumber: null,
    awardDecisionDate: null,
    awardedParticipantRank: null,
    awardedParticipantRankOtherExplanation: null,
    mainCpvCode: null,
    additionalCpvCodes: [],
    estimatedValueEur: null,
    worksVolume: null,
    services: [],
    economicActivities: [],
    investmentProgramAmountEur: null,
    minimumConcessionRemunerationEur: null,
    concessionPaymentsEur: null,
    euFundedProject: null,
    euProjectInformation: null,
    concessionaireName: null,
    concessionaireRegistrationData: null,
    concessionaireNationality: null,
    concessionaireIsGroup: null,
    concessionaireGroupMembers: null,
    concessionaireGroupRepresentative: null,
};

beforeEach(() => {
    vi.clearAllMocks();
});

describe("updateConcessionBasicDataAction", () => {
    describe("success", () => {
        it("passes the concession and the validated input to the use case and revalidates the concession list", async () => {
            // Arrange
            getConcessionMock.mockResolvedValue(concession);
            updateConcessionBasicDataUseCaseMock.mockResolvedValue(success());

            // Act
            const result =
                await updateConcessionBasicDataAction(basicDataInput);

            // Assert
            expectSuccessResult(result);
            expect(canManageConcessionMock).toHaveBeenCalledWith(concession);
            expect(updateConcessionBasicDataUseCaseMock).toHaveBeenCalledWith(
                concession,
                expect.objectContaining({ concessionId }),
            );
            expect(
                updateConcessionBasicDataUseCaseMock.mock.calls[0],
            ).toHaveLength(2);
            expect(revalidatePathMock).toHaveBeenCalledWith(
                `/concedent/${concedentOrganizationId}/concessions`,
            );
        });
    });

    describe("failure", () => {
        it("rejects an input whose concession id is not a UUID before loading the concession", async () => {
            // Arrange
            const input = { concessionId: "not-a-uuid" } as never;

            // Act
            const result = await updateConcessionBasicDataAction(input);

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(getConcessionMock).not.toHaveBeenCalled();
            expect(updateConcessionBasicDataUseCaseMock).not.toHaveBeenCalled();
        });

        it("rejects a concession that does not exist", async () => {
            // Arrange
            getConcessionMock.mockResolvedValue(null);

            // Act
            const result =
                await updateConcessionBasicDataAction(basicDataInput);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.notFound,
            );
            expect(canManageConcessionMock).not.toHaveBeenCalled();
            expect(updateConcessionBasicDataUseCaseMock).not.toHaveBeenCalled();
        });

        it("returns the use case refusal without revalidating any page", async () => {
            // Arrange
            getConcessionMock.mockResolvedValue(concession);
            const refusal = failure({
                kind: failureKind.state,
                messageKeyword:
                    str.concessions.errors.subjectLockedByAwardNotice,
            });
            updateConcessionBasicDataUseCaseMock.mockResolvedValue(refusal);

            // Act
            const result =
                await updateConcessionBasicDataAction(basicDataInput);

            // Assert
            expect(result).toBe(refusal);
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
