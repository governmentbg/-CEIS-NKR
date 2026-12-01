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
import * as subjectLock from "../../../concession-publication/application/is-concession-subject-locked";
import { updateConcessionBasicDataUseCase } from "../../application/update-concession-basic-data/update-concession-basic-data";
import type { UpdateConcessionBasicDataInput } from "../../application/update-concession-basic-data/update-concession-basic-data.validation";
import { Concession, type ConcessionProps } from "../../domain/concession";
import { ConcessionStatus } from "../../domain/concession-status";
import { ConcessionSubjectType } from "../../domain/concession-subject-type";
import { concessionRepository } from "../../infrastructure/concession-repository";

const concessionId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const concedentOrganizationId = "11111111-1111-7111-8111-111111111111";
const concessionName = "Концесия за социални услуги";
const updatedConcessionName = "Концесия за социални и бизнес услуги";
const lockedServicesSubTypes = ["business", "social_annex3"];
const changedServicesSubTypes = ["business"];

function buildAnnex4DraftProps(
    overrides: Partial<ConcessionProps> = {},
): ConcessionProps {
    return {
        id: concessionId,
        concedentOrganizationId,
        law: ConcessionLaw.Zk,
        origin: ConcessionOrigin.Annex4Exception,
        status: ConcessionStatus.Draft,
        deletedAt: null,
        procedureId: null,
        procedurePublicationNumber: null,
        publicationNumber: null,
        concessionName,
        isAboveEuropeanThreshold: true,
        isMigrated: false,
        basicDataEnrichedAt: null,
        legacyOjsNumber: null,
        estimatedValueBgn: null,
        investmentProgramAmountBgn: null,
        minimumConcessionRemunerationBgn: null,
        concessionPaymentsBgn: null,
        contractValueBgn: null,
        hasLegacyProcedureSubject: false,
        concessionSubjectType: ConcessionSubjectType.Services,
        constructionSubTypes: [],
        servicesSubTypes: lockedServicesSubTypes,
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
    };
}

function buildAnnex4Draft(
    overrides: Partial<ConcessionProps> = {},
): Concession {
    return new Concession(buildAnnex4DraftProps(overrides));
}

function buildInput(
    servicesSubTypes: string[],
): UpdateConcessionBasicDataInput {
    return {
        concessionId,
        contractValueEur: null,
        contractSignedOn: null,
        contractStartsOn: null,
        contractDurationMonths: null,
        concessionName: updatedConcessionName,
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
        subject: {
            concessionSubjectType: ConcessionSubjectType.Services,
            constructionSubTypes: [],
            servicesSubTypes,
        },
    };
}

let findByIdForUpdateSpy: MockInstance<
    typeof concessionRepository.findByIdForUpdate
>;
let updateIfUnchangedSpy: MockInstance<
    typeof concessionRepository.updateIfUnchanged
>;
let isSubjectLockedSpy: MockInstance<
    typeof subjectLock.isConcessionSubjectLockedByAwardNotice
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
    isSubjectLockedSpy = vi
        .spyOn(subjectLock, "isConcessionSubjectLockedByAwardNotice")
        .mockResolvedValue(false);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("updateConcessionBasicDataUseCase", () => {
    describe("success", () => {
        it("saves an unchanged subject on the locked row while an award notice locks it", async () => {
            // Arrange
            const staleConcession = buildAnnex4Draft();
            const lockedConcession = buildAnnex4Draft();
            findByIdForUpdateSpy.mockResolvedValue(lockedConcession);
            isSubjectLockedSpy.mockResolvedValue(true);
            const input = buildInput(lockedServicesSubTypes);

            // Act
            const result = await updateConcessionBasicDataUseCase(
                staleConcession,
                input,
            );

            // Assert
            expectSuccessResult(result);
            expect(findByIdForUpdateSpy).toHaveBeenCalledWith(concessionId);
            expect(isSubjectLockedSpy).toHaveBeenCalledWith(lockedConcession);
            expect(updateIfUnchangedSpy).toHaveBeenCalledWith(
                lockedConcession,
                ConcessionStatus.Draft,
            );
            expect(lockedConcession.concessionName).toBe(updatedConcessionName);
            expect(lockedConcession.servicesSubTypes).toEqual(
                lockedServicesSubTypes,
            );
            expect(staleConcession.concessionName).toBe(concessionName);
        });

        it("saves changed sub-types when no award notice locks the subject", async () => {
            // Arrange
            const lockedConcession = buildAnnex4Draft();
            findByIdForUpdateSpy.mockResolvedValue(lockedConcession);
            isSubjectLockedSpy.mockResolvedValue(false);
            const input = buildInput(changedServicesSubTypes);

            // Act
            const result = await updateConcessionBasicDataUseCase(
                buildAnnex4Draft(),
                input,
            );

            // Assert
            expectSuccessResult(result);
            expect(lockedConcession.servicesSubTypes).toEqual(
                changedServicesSubTypes,
            );
            expect(updateIfUnchangedSpy).toHaveBeenCalledWith(
                lockedConcession,
                ConcessionStatus.Draft,
            );
        });
    });

    describe("failure", () => {
        it("refuses changed sub-types when the lock computed on the locked row holds", async () => {
            // Arrange
            const staleConcession = buildAnnex4Draft({
                isAboveEuropeanThreshold: false,
            });
            const lockedConcession = buildAnnex4Draft();
            findByIdForUpdateSpy.mockResolvedValue(lockedConcession);
            isSubjectLockedSpy.mockResolvedValue(true);
            const input = buildInput(changedServicesSubTypes);

            // Act
            const result = await updateConcessionBasicDataUseCase(
                staleConcession,
                input,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.subjectLockedByAwardNotice,
            );
            expect(isSubjectLockedSpy).toHaveBeenCalledWith(lockedConcession);
            expect(lockedConcession.servicesSubTypes).toEqual(
                lockedServicesSubTypes,
            );
            expect(updateIfUnchangedSpy).not.toHaveBeenCalled();
        });

        it("rejects a concession whose locked row is missing", async () => {
            // Arrange
            findByIdForUpdateSpy.mockResolvedValue(null);
            const input = buildInput(lockedServicesSubTypes);

            // Act
            const result = await updateConcessionBasicDataUseCase(
                buildAnnex4Draft(),
                input,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.notFound,
            );
            expect(isSubjectLockedSpy).not.toHaveBeenCalled();
            expect(updateIfUnchangedSpy).not.toHaveBeenCalled();
        });

        it("rejects a save whose row left draft before the conditional update", async () => {
            // Arrange
            const lockedConcession = buildAnnex4Draft();
            findByIdForUpdateSpy.mockResolvedValue(lockedConcession);
            updateIfUnchangedSpy.mockResolvedValue(false);
            const input = buildInput(lockedServicesSubTypes);

            // Act
            const result = await updateConcessionBasicDataUseCase(
                buildAnnex4Draft(),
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
