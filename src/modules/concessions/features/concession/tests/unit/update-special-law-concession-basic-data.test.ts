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
import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { ConcessionOrigin } from "@/building-blocks/domain/concession-origin";
import { failureKind } from "@/building-blocks/domain/result";
import * as database from "@/building-blocks/infrastructure/database";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { updateSpecialLawConcessionBasicDataUseCase } from "../../application/update-special-law-concession-basic-data/update-special-law-concession-basic-data";
import type { UpdateSpecialLawConcessionBasicDataInput } from "../../application/update-special-law-concession-basic-data/update-special-law-concession-basic-data.validation";
import { Concession, type ConcessionProps } from "../../domain/concession";
import { ConcessionStatus } from "../../domain/concession-status";
import { ConcessionSubjectType } from "../../domain/concession-subject-type";
import { concessionRepository } from "../../infrastructure/concession-repository";

const concessionId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const concedentOrganizationId = "11111111-1111-7111-8111-111111111111";
const concessionName = "Концесия за морски плаж Централен";
const updatedConcessionName = "Концесия за морски плаж Северен";
const updatedGeoLat = 43.2;
const updatedGeoLng = 28.01;

function buildSpecialLawDraft(
    overrides: Partial<ConcessionProps> = {},
): Concession {
    return new Concession({
        id: concessionId,
        concedentOrganizationId,
        law: ConcessionLaw.Zuchk,
        origin: ConcessionOrigin.SpecialLaw,
        status: ConcessionStatus.Draft,
        deletedAt: null,
        procedureId: null,
        procedurePublicationNumber: null,
        publicationNumber: null,
        concessionName,
        isAboveEuropeanThreshold: null,
        isMigrated: false,
        basicDataEnrichedAt: null,
        legacyOjsNumber: null,
        estimatedValueBgn: null,
        investmentProgramAmountBgn: null,
        minimumConcessionRemunerationBgn: null,
        concessionPaymentsBgn: null,
        contractValueBgn: null,
        hasLegacyProcedureSubject: false,
        concessionSubjectType: ConcessionSubjectType.SeaBeach,
        constructionSubTypes: [],
        servicesSubTypes: [],
        subjectShortDescription: null,
        placesOfPerformance: [],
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
        objectShortDescription: null,
        concessionTerritory: null,
        geoLat: null,
        geoLng: null,
        concessionaireName: null,
        concessionaireRegistrationData: null,
        concessionaireNationality: null,
        concessionaireIsGroup: null,
        concessionaireGroupMembers: null,
        concessionaireGroupRepresentative: null,
        contractValueEur: null,
        contractSignedOn: null,
        contractStartsOn: null,
        contractDurationMonths: null,
        initialContractDurationMonths: null,
        terminatedOn: null,
        concedentName: "Кмет на община Тестово",
        jointConcedents: [],
        amendmentOfConcessionId: null,
        ...overrides,
    });
}

const input: UpdateSpecialLawConcessionBasicDataInput = {
    concessionId,
    concessionName: updatedConcessionName,
    concedentName: "Кмет на община Тестово",
    geoLat: updatedGeoLat,
    geoLng: updatedGeoLng,
};

let findByIdForUpdateSpy: MockInstance<
    typeof concessionRepository.findByIdForUpdate
>;
let updateIfUnchangedSpy: MockInstance<
    typeof concessionRepository.updateIfUnchanged
>;

beforeEach(() => {
    vi.spyOn(database, "executeInTransactionForResult").mockImplementation(
        async (operation) => operation(),
    );
    findByIdForUpdateSpy = vi
        .spyOn(concessionRepository, "findByIdForUpdate")
        .mockResolvedValue(null);
    updateIfUnchangedSpy = vi
        .spyOn(concessionRepository, "updateIfUnchanged")
        .mockResolvedValue(true);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("updateSpecialLawConcessionBasicDataUseCase", () => {
    describe("success", () => {
        it("saves the name and the point on the map on the locked row", async () => {
            // Arrange
            const staleConcession = buildSpecialLawDraft();
            const lockedConcession = buildSpecialLawDraft();
            findByIdForUpdateSpy.mockResolvedValue(lockedConcession);

            // Act
            const result = await updateSpecialLawConcessionBasicDataUseCase(
                staleConcession,
                input,
            );

            // Assert
            expectSuccessResult(result);
            expect(findByIdForUpdateSpy).toHaveBeenCalledWith(concessionId);
            expect(updateIfUnchangedSpy).toHaveBeenCalledWith(
                lockedConcession,
                ConcessionStatus.Draft,
            );
            expect(lockedConcession.concessionName).toBe(updatedConcessionName);
            expect(lockedConcession.geoLat).toBe(updatedGeoLat);
            expect(lockedConcession.geoLng).toBe(updatedGeoLng);
            expect(staleConcession.concessionName).toBe(concessionName);
        });
    });

    describe("failure", () => {
        it("rejects a concession whose locked row is missing", async () => {
            // Arrange
            findByIdForUpdateSpy.mockResolvedValue(null);

            // Act
            const result = await updateSpecialLawConcessionBasicDataUseCase(
                buildSpecialLawDraft(),
                input,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.notFound,
            );
            expect(updateIfUnchangedSpy).not.toHaveBeenCalled();
        });

        it("returns the entity's refusal of a ЗК concession without saving", async () => {
            // Arrange
            const lockedConcession = buildSpecialLawDraft({
                law: ConcessionLaw.Zk,
                origin: ConcessionOrigin.Procedure,
                procedureId: "33333333-3333-7333-8333-333333333333",
                concessionSubjectType: ConcessionSubjectType.Services,
                servicesSubTypes: ["business"],
            });
            findByIdForUpdateSpy.mockResolvedValue(lockedConcession);

            // Act
            const result = await updateSpecialLawConcessionBasicDataUseCase(
                buildSpecialLawDraft(),
                input,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors
                    .specialLawConcessionRequiresDedicatedUpdate,
            );
            expect(lockedConcession.concessionName).toBe(concessionName);
            expect(updateIfUnchangedSpy).not.toHaveBeenCalled();
        });

        it("rejects a save whose row left draft before the conditional update", async () => {
            // Arrange
            const lockedConcession = buildSpecialLawDraft();
            findByIdForUpdateSpy.mockResolvedValue(lockedConcession);
            updateIfUnchangedSpy.mockResolvedValue(false);

            // Act
            const result = await updateSpecialLawConcessionBasicDataUseCase(
                buildSpecialLawDraft(),
                input,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.notInDraftStatus,
            );
            expect(updateIfUnchangedSpy).toHaveBeenCalledWith(
                lockedConcession,
                ConcessionStatus.Draft,
            );
        });
    });
});
