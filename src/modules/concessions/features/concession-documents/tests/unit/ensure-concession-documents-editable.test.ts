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
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

import {
    Concession,
    ConcessionStatus,
    ConcessionSubjectType,
} from "../../../concession";
import { concessionRepository } from "../../../concession/infrastructure/concession-repository";
import {
    ensureConcessionDocumentsEditable,
    ensureConcessionDocumentsEditableIgnoringEnrichment,
    findConcessionDocumentEditableUnderLock,
} from "../../application/ensure-concession-documents-editable/ensure-concession-documents-editable";
import { ConcessionDocument } from "../../domain/concession-document";
import { ConcessionDocumentStatus } from "../../domain/concession-document-status";
import { ConcessionDocumentType } from "../../domain/concession-document-type";
import { concessionDocumentRepository } from "../../infrastructure/concession-document-repository";

let findAmendmentMock: MockInstance<
    typeof concessionRepository.findAmendmentByOriginalId
>;

const originalConcessionId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const amendmentConcessionId = "019ee082-1de6-7000-a92b-01af505a2bb7";

const registryTypes = [
    ConcessionDocumentType.ContractOriginal,
    ConcessionDocumentType.ContractAnnex,
    ConcessionDocumentType.SelectionDecision,
    ConcessionDocumentType.GrantDecision,
    ConcessionDocumentType.SubcontractingInfo,
    ConcessionDocumentType.ContractExecutionInfo,
    ConcessionDocumentType.Other,
];

const frozenOnOpenRegistryTypes = registryTypes.filter(
    (type) => type !== ConcessionDocumentType.Other,
);

const terminationTypes = [
    ConcessionDocumentType.TerminationAct,
    ConcessionDocumentType.HandoverProtocol,
    ConcessionDocumentType.TerminationOther,
];

const amendmentTypes = [
    ConcessionDocumentType.AmendmentAgreement,
    ConcessionDocumentType.AmendmentAgreementAnnex,
    ConcessionDocumentType.AmendmentDirectorateOpinion,
    ConcessionDocumentType.AmendmentRecommendationsReport,
    ConcessionDocumentType.AmendmentDecision,
];

function buildConcession(
    status: ConcessionStatus,
    amendmentOfConcessionId: string | null = null,
    isMigrated = false,
): Concession {
    return new Concession({
        id:
            amendmentOfConcessionId === null
                ? originalConcessionId
                : amendmentConcessionId,
        concedentOrganizationId: "11111111-1111-7111-8111-111111111111",
        law: ConcessionLaw.Zuchk,
        origin: ConcessionOrigin.SpecialLaw,
        status,
        deletedAt: null,
        procedureId: null,
        procedurePublicationNumber: null,
        publicationNumber: null,
        concessionName: "Концесия за морски плаж Централен",
        isAboveEuropeanThreshold: null,
        isMigrated,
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
        terminatedOn:
            status === ConcessionStatus.Terminated
                ? new Date("2026-09-30T00:00:00.000Z")
                : null,
        concedentName: "Кмет на община Тестово",
        jointConcedents: [],
        amendmentOfConcessionId,
    });
}

function buildAmendment(status: ConcessionStatus): Concession {
    return buildConcession(status, originalConcessionId);
}

// The amendment lookup is the one thing the guard cannot answer from the entity,
// so the repository is stubbed rather than reached: whether an original carries
// an unapplied amendment is what the freeze rule turns on.
beforeEach(() => {
    findAmendmentMock = vi
        .spyOn(concessionRepository, "findAmendmentByOriginalId")
        .mockResolvedValue(null);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("ensureConcessionDocumentsEditable", () => {
    describe("success", () => {
        it.each(registryTypes)(
            "accepts the registry type %s while the concession is a draft",
            async (type) => {
                // Arrange
                const concession = buildConcession(ConcessionStatus.Draft);

                // Act
                const result = await ensureConcessionDocumentsEditable(
                    concession,
                    type,
                );

                // Assert
                expectSuccessResult(result);
            },
        );

        it.each(terminationTypes)(
            "accepts the termination type %s while the concession is in force",
            async (type) => {
                // Arrange
                const concession = buildConcession(ConcessionStatus.Open);

                // Act
                const result = await ensureConcessionDocumentsEditable(
                    concession,
                    type,
                );

                // Assert
                expectSuccessResult(result);
            },
        );

        it("accepts an other document while the concession is in force and has no amendment", async () => {
            // Arrange
            const concession = buildConcession(ConcessionStatus.Open);

            // Act
            const result = await ensureConcessionDocumentsEditable(
                concession,
                ConcessionDocumentType.Other,
            );

            // Assert
            expectSuccessResult(result);
            expect(findAmendmentMock).toHaveBeenCalledWith(
                originalConcessionId,
            );
        });

        it.each(amendmentTypes)(
            "accepts the amendment type %s inside a draft amendment",
            async (type) => {
                // Arrange
                const amendment = buildAmendment(ConcessionStatus.Draft);

                // Act
                const result = await ensureConcessionDocumentsEditable(
                    amendment,
                    type,
                );

                // Assert
                expectSuccessResult(result);
            },
        );

        it.each(registryTypes)(
            "accepts the registry type %s inside a draft amendment, which is where an open concession's documents are changed",
            async (type) => {
                // Arrange
                const amendment = buildAmendment(ConcessionStatus.Draft);

                // Act
                const result = await ensureConcessionDocumentsEditable(
                    amendment,
                    type,
                );

                // Assert
                expectSuccessResult(result);
            },
        );

        it.each([...terminationTypes, ConcessionDocumentType.Other])(
            "accepts %s on a migrated concession awaiting enrichment when the enrichment is ignored",
            async (type) => {
                // Arrange
                const concession = buildConcession(
                    ConcessionStatus.Open,
                    null,
                    true,
                );

                // Act
                const result =
                    await ensureConcessionDocumentsEditableIgnoringEnrichment(
                        concession,
                        type,
                    );

                // Assert
                expectSuccessResult(result);
            },
        );
    });

    describe("failure", () => {
        it.each(terminationTypes)(
            "refuses the termination type %s while the concession is a draft, having nothing to terminate yet",
            async (type) => {
                // Arrange
                const concession = buildConcession(ConcessionStatus.Draft);

                // Act
                const result = await ensureConcessionDocumentsEditable(
                    concession,
                    type,
                );

                // Assert
                expectFailureResult(result, { kind: failureKind.state });
            },
        );

        it.each(frozenOnOpenRegistryTypes)(
            "refuses the registry type %s once the concession is in force, freezing what its notice announced",
            async (type) => {
                // Arrange
                const concession = buildConcession(ConcessionStatus.Open);

                // Act
                const result = await ensureConcessionDocumentsEditable(
                    concession,
                    type,
                );

                // Assert
                expectFailureResult(result, { kind: failureKind.state });
            },
        );

        it.each(amendmentTypes)(
            "refuses the amendment type %s on a concession that is not an amendment",
            async (type) => {
                // Arrange
                const concession = buildConcession(ConcessionStatus.Draft);

                // Act
                const result = await ensureConcessionDocumentsEditable(
                    concession,
                    type,
                );

                // Assert
                expectFailureResult(result, { kind: failureKind.state });
            },
        );

        it.each(terminationTypes)(
            "refuses the termination type %s inside an amendment, which has nothing to terminate",
            async (type) => {
                // Arrange
                const amendment = buildAmendment(ConcessionStatus.Draft);

                // Act
                const result = await ensureConcessionDocumentsEditable(
                    amendment,
                    type,
                );

                // Assert
                expectFailureResult(result, { kind: failureKind.state });
            },
        );

        it.each([...registryTypes, ...terminationTypes])(
            "refuses %s on an in-force concession that has an unapplied amendment",
            async (type) => {
                // Arrange
                const concession = buildConcession(ConcessionStatus.Open);
                findAmendmentMock.mockResolvedValue(
                    buildAmendment(ConcessionStatus.Draft),
                );

                // Act
                const result = await ensureConcessionDocumentsEditable(
                    concession,
                    type,
                );

                // Assert
                expectFailureResult(result, { kind: failureKind.state });
                expect(result.error.messageKeyword).toBe(
                    str.concessions.errors.concessionDocumentsLockedByAmendment,
                );
            },
        );

        it.each(
            [
                ConcessionStatus.PendingPublication,
                ConcessionStatus.Terminated,
            ].flatMap((status) =>
                [...registryTypes, ...terminationTypes].map((type) => ({
                    status,
                    type,
                })),
            ),
        )(
            "refuses $type in status $status, which accepts no document at all",
            async ({ status, type }) => {
                // Arrange
                const concession = buildConcession(status);

                // Act
                const result = await ensureConcessionDocumentsEditable(
                    concession,
                    type,
                );

                // Assert
                expectFailureResult(result, { kind: failureKind.state });
            },
        );

        it.each([...registryTypes, ...terminationTypes])(
            "refuses %s on a migrated concession awaiting enrichment without looking up an amendment",
            async (type) => {
                // Arrange
                const concession = buildConcession(
                    ConcessionStatus.Open,
                    null,
                    true,
                );

                // Act
                const result = await ensureConcessionDocumentsEditable(
                    concession,
                    type,
                );

                // Assert
                expectFailureResult(result, { kind: failureKind.state });
                expect(result.error.messageKeyword).toBe(
                    str.common.migratedRecord.errors.awaitingEnrichment,
                );
                expect(findAmendmentMock).not.toHaveBeenCalled();
            },
        );

        it.each(amendmentTypes)(
            "refuses the amendment type %s inside an amendment that has left draft",
            async (type) => {
                // Arrange
                const amendment = buildAmendment(
                    ConcessionStatus.PendingPublication,
                );

                // Act
                const result = await ensureConcessionDocumentsEditable(
                    amendment,
                    type,
                );

                // Assert
                expectFailureResult(result, { kind: failureKind.state });
            },
        );
    });
});

describe("findConcessionDocumentEditableUnderLock", () => {
    const concessionDocumentId = "019ee082-2000-7000-a92b-02af505a2bb6";
    const staleDescription = "Описание преди заключването";
    const committedDescription = "Описание, записано от друга заявка";

    function buildConcessionDocument(description: string): ConcessionDocument {
        return new ConcessionDocument({
            id: concessionDocumentId,
            concessionId: originalConcessionId,
            type: ConcessionDocumentType.ContractOriginal,
            description,
            isPublic: true,
            status: ConcessionDocumentStatus.Active,
            sourceConcessionDocumentId: null,
            entries: [],
        });
    }

    let findByIdForUpdateMock: MockInstance<
        typeof concessionRepository.findByIdForUpdate
    >;
    let findDocumentByIdMock: MockInstance<
        typeof concessionDocumentRepository.findById
    >;

    beforeEach(() => {
        findByIdForUpdateMock = vi
            .spyOn(concessionRepository, "findByIdForUpdate")
            .mockResolvedValue(buildConcession(ConcessionStatus.Draft));
        findDocumentByIdMock = vi.spyOn(
            concessionDocumentRepository,
            "findById",
        );
    });

    describe("success", () => {
        it("returns the document as reloaded after taking the concession's lock", async () => {
            // Arrange
            const staleDocument = buildConcessionDocument(staleDescription);
            const committedDocument =
                buildConcessionDocument(committedDescription);
            findDocumentByIdMock.mockResolvedValue(committedDocument);

            // Act
            const result =
                await findConcessionDocumentEditableUnderLock(staleDocument);

            // Assert
            expectSuccessResult(result);
            expect(result.value).toBe(committedDocument);
            expect(findByIdForUpdateMock).toHaveBeenCalledWith(
                originalConcessionId,
            );
            expect(findDocumentByIdMock).toHaveBeenCalledWith(
                concessionDocumentId,
            );
        });
    });

    describe("failure", () => {
        it("returns the editability failure without loading the document when the locked concession has left draft", async () => {
            // Arrange
            const staleDocument = buildConcessionDocument(staleDescription);
            findByIdForUpdateMock.mockResolvedValue(
                buildConcession(ConcessionStatus.Open),
            );

            // Act
            const result =
                await findConcessionDocumentEditableUnderLock(staleDocument);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(findDocumentByIdMock).not.toHaveBeenCalled();
        });

        it("returns not found when the document no longer exists under the lock", async () => {
            // Arrange
            const staleDocument = buildConcessionDocument(staleDescription);
            findDocumentByIdMock.mockResolvedValue(null);

            // Act
            const result =
                await findConcessionDocumentEditableUnderLock(staleDocument);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.documentNotFound,
            );
        });
    });
});
