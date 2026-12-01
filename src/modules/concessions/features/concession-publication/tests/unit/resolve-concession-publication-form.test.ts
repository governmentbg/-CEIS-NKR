import { afterEach, describe, expect, it, vi } from "vitest";

import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { ConcessionModificationGround } from "@/building-blocks/domain/concession-modification-ground";
import { ConcessionNoticeRegime } from "@/building-blocks/domain/concession-notice-regime";
import { ConcessionOrigin } from "@/building-blocks/domain/concession-origin";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { createUuid } from "@/building-blocks/domain/ids";
import { publicationFormService } from "@/building-blocks/publication-forms-shared";
import {
    Concession,
    type ConcessionProps,
} from "../../../concession/domain/concession";
import { ConcessionStatus } from "../../../concession/domain/concession-status";
import { ConcessionServicesSubType } from "../../../concession/domain/concession-subject-sub-type";
import { ConcessionSubjectType } from "../../../concession/domain/concession-subject-type";
import { resolveConcessionPublicationForm } from "../../application/resolve-concession-publication-form/resolve-concession-publication-form";
import { ConcessionPublicationFormKey } from "../../domain/concession-publication-form-key";
import { ConcessionPublicationKind } from "../../domain/concession-publication-kind";

function buildConcession(
    overrides: Partial<ConcessionProps> & Pick<ConcessionProps, "law">,
): Concession {
    return new Concession({
        id: createUuid(),
        concedentOrganizationId: createUuid(),
        origin:
            overrides.law === ConcessionLaw.Zk
                ? ConcessionOrigin.Procedure
                : ConcessionOrigin.SpecialLaw,
        status: ConcessionStatus.Draft,
        deletedAt: null,
        procedureId: null,
        procedurePublicationNumber: null,
        publicationNumber: null,
        concessionName: "Концесия",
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
        concessionSubjectType: ConcessionSubjectType.Services,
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

describe("resolveConcessionPublicationForm", () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe("success", () => {
        it("offers the TED award notice for a ЗК concession above the European threshold", async () => {
            // Arrange
            const concession = buildConcession({
                law: ConcessionLaw.Zk,
                procedureId: createUuid(),
                isAboveEuropeanThreshold: true,
            });

            // Act
            const availability = await resolveConcessionPublicationForm(
                concession,
                ConcessionPublicationKind.AwardNotice,
            );

            // Assert
            expect(availability).toEqual({
                kind: "available",
                formKeys: [ConcessionPublicationFormKey.TedAwardNotice],
            });
        });

        it("offers the Bulgarian award notice for a ЗК concession below the European threshold", async () => {
            // Arrange
            const concession = buildConcession({
                law: ConcessionLaw.Zk,
                procedureId: createUuid(),
                isAboveEuropeanThreshold: false,
            });

            // Act
            const availability = await resolveConcessionPublicationForm(
                concession,
                ConcessionPublicationKind.AwardNotice,
            );

            // Assert
            expect(availability).toEqual({
                kind: "available",
                formKeys: [ConcessionPublicationFormKey.BgZkAwardNotice],
            });
        });

        it("offers the Bulgarian award notice for a ЗУЧК sea-beach concession", async () => {
            // Arrange
            const concession = buildConcession({
                law: ConcessionLaw.Zuchk,
                concessionSubjectType: ConcessionSubjectType.SeaBeach,
            });

            // Act
            const availability = await resolveConcessionPublicationForm(
                concession,
                ConcessionPublicationKind.AwardNotice,
            );

            // Assert
            expect(availability).toEqual({
                kind: "available",
                formKeys: [ConcessionPublicationFormKey.BgZuchkAwardNotice],
            });
        });

        it.each<{
            readonly kind: ConcessionPublicationKind;
        }>([
            { kind: ConcessionPublicationKind.AwardNotice },
            { kind: ConcessionPublicationKind.AmendmentNotice },
        ])(
            "offers the ЗПБ open-lot Формуляр for a $kind, which its provider advertises",
            async ({ kind }) => {
                // Arrange
                const concession = buildConcession({ law: ConcessionLaw.Zpb });

                // Act
                const availability = await resolveConcessionPublicationForm(
                    concession,
                    kind,
                );

                // Assert
                expect(availability).toEqual({
                    kind: "available",
                    formKeys: [
                        ConcessionPublicationFormKey.BgZpbOpenConcessionLot,
                    ],
                });
            },
        );

        it.each<{
            readonly kind: ConcessionPublicationKind;
        }>([
            { kind: ConcessionPublicationKind.AwardNotice },
            { kind: ConcessionPublicationKind.AmendmentNotice },
        ])(
            "offers the ЗВ open-lot Формуляр for a $kind, which its provider advertises",
            async ({ kind }) => {
                // Arrange
                const concession = buildConcession({ law: ConcessionLaw.Zv });

                // Act
                const availability = await resolveConcessionPublicationForm(
                    concession,
                    kind,
                );

                // Assert
                expect(availability).toEqual({
                    kind: "available",
                    formKeys: [
                        ConcessionPublicationFormKey.BgZvOpenConcessionLot,
                    ],
                });
            },
        );

        // The one case with a question before it has a form: which notice a ЗК
        // amendment above the threshold produces depends on the legal ground of
        // the change, which the register cannot observe.
        it("asks for the legal ground of a ЗК amendment above the European threshold", async () => {
            // Arrange
            const amendment = buildConcession({
                law: ConcessionLaw.Zk,
                isAboveEuropeanThreshold: true,
                amendmentOfConcessionId: createUuid(),
            });

            // Act
            const availability = await resolveConcessionPublicationForm(
                amendment,
                ConcessionPublicationKind.AmendmentNotice,
            );

            // Assert
            expect(availability).toEqual({
                kind: "requiresGroundChoice",
                candidateFormKeys: {
                    officialJournal: [
                        ConcessionPublicationFormKey.TedAmendmentNotice,
                    ],
                    national: [
                        ConcessionPublicationFormKey.BgConcessionAmendmentNotice,
                    ],
                },
            });
        });

        it("offers the TED contract-modification notice once the ground obliges an Official Journal notice", async () => {
            // Arrange
            const amendment = buildConcession({
                law: ConcessionLaw.Zk,
                isAboveEuropeanThreshold: true,
                amendmentOfConcessionId: createUuid(),
            });

            // Act
            const availability = await resolveConcessionPublicationForm(
                amendment,
                ConcessionPublicationKind.AmendmentNotice,
                {
                    modificationGround:
                        ConcessionModificationGround.UnforeseenCircumstances,
                },
            );

            // Assert
            expect(availability).toEqual({
                kind: "available",
                formKeys: [ConcessionPublicationFormKey.TedAmendmentNotice],
            });
        });

        // The one Bulgarian form serves all three national cases, so a ground
        // that obliges no Official Journal notice routes a ЗК-above amendment to
        // the same key a ЗК-below or a ЗУЧК one takes.
        it("routes a ЗК-above amendment on a national ground to the Bulgarian notice", async () => {
            // Arrange
            const amendment = buildConcession({
                law: ConcessionLaw.Zk,
                isAboveEuropeanThreshold: true,
                amendmentOfConcessionId: createUuid(),
            });

            // Act
            const availability = await resolveConcessionPublicationForm(
                amendment,
                ConcessionPublicationKind.AmendmentNotice,
                {
                    modificationGround:
                        ConcessionModificationGround.NonSubstantial,
                },
            );

            // Assert
            expect(availability).toEqual({
                kind: "available",
                formKeys: [
                    ConcessionPublicationFormKey.BgConcessionAmendmentNotice,
                ],
            });
        });

        it("advertises the Bulgarian notice for a ЗУЧК amendment", async () => {
            // Arrange
            const amendment = buildConcession({
                law: ConcessionLaw.Zuchk,
                isAboveEuropeanThreshold: null,
                amendmentOfConcessionId: createUuid(),
            });

            // Act
            const availability = await resolveConcessionPublicationForm(
                amendment,
                ConcessionPublicationKind.AmendmentNotice,
            );

            // Assert
            expect(availability).toEqual({
                kind: "available",
                formKeys: [
                    ConcessionPublicationFormKey.BgConcessionAmendmentNotice,
                ],
            });
        });

        it.each([
            {
                isAboveEuropeanThreshold: true,
                expectedFormKeys: [
                    ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot,
                    ConcessionPublicationFormKey.TedAwardNotice,
                ],
            },
            {
                isAboveEuropeanThreshold: false,
                expectedFormKeys: [
                    ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot,
                ],
            },
        ])(
            "offers the whole opening set of a concession under Приложение № 4 with threshold $isAboveEuropeanThreshold",
            async ({ isAboveEuropeanThreshold, expectedFormKeys }) => {
                // Arrange
                const concession = buildConcession({
                    law: ConcessionLaw.Zk,
                    origin: ConcessionOrigin.Annex4Exception,
                    isAboveEuropeanThreshold,
                });

                // Act
                const availability = await resolveConcessionPublicationForm(
                    concession,
                    ConcessionPublicationKind.AwardNotice,
                );

                // Assert
                expect(availability).toEqual({
                    kind: "available",
                    formKeys: expectedFormKeys,
                });
            },
        );

        // The regime is read off the concession's own subject: an only-social
        // services concession above the threshold lands on the light-regime
        // award notice, matching the opening notice its procedure took
        // (docs/adr/0032-zk-light-regime-social-services-notices.md).
        it("offers the light-regime TED award notice for an only-social services concession above the European threshold", async () => {
            // Arrange
            const concession = buildConcession({
                law: ConcessionLaw.Zk,
                procedureId: createUuid(),
                isAboveEuropeanThreshold: true,
                concessionSubjectType: ConcessionSubjectType.Services,
                servicesSubTypes: [ConcessionServicesSubType.SocialAnnex3],
            });

            // Act
            const availability = await resolveConcessionPublicationForm(
                concession,
                ConcessionPublicationKind.AwardNotice,
            );

            // Assert
            expect(availability).toEqual({
                kind: "available",
                formKeys: [
                    ConcessionPublicationFormKey.TedLightRegimeAwardNotice,
                ],
            });
        });

        // The other question with no form until it is answered: a services
        // concession made of Приложение № 3 services and others is light-regime
        // only when the social services outweigh the rest, which the register
        // cannot observe.
        it("asks for the regime of a mixed-subject services concession above the European threshold", async () => {
            // Arrange
            const concession = buildConcession({
                law: ConcessionLaw.Zk,
                procedureId: createUuid(),
                isAboveEuropeanThreshold: true,
                concessionSubjectType: ConcessionSubjectType.Services,
                servicesSubTypes: [
                    ConcessionServicesSubType.SocialAnnex3,
                    ConcessionServicesSubType.Business,
                ],
            });

            // Act
            const availability = await resolveConcessionPublicationForm(
                concession,
                ConcessionPublicationKind.AwardNotice,
            );

            // Assert
            expect(availability).toEqual({
                kind: "requiresRegimeChoice",
                candidateFormKeys: {
                    standard: [ConcessionPublicationFormKey.TedAwardNotice],
                    light: [
                        ConcessionPublicationFormKey.TedLightRegimeAwardNotice,
                    ],
                },
            });
        });

        it("offers the light-regime TED award notice once the light regime is chosen for a mixed subject", async () => {
            // Arrange
            const concession = buildConcession({
                law: ConcessionLaw.Zk,
                procedureId: createUuid(),
                isAboveEuropeanThreshold: true,
                concessionSubjectType: ConcessionSubjectType.Services,
                servicesSubTypes: [
                    ConcessionServicesSubType.SocialAnnex3,
                    ConcessionServicesSubType.Business,
                ],
            });

            // Act
            const availability = await resolveConcessionPublicationForm(
                concession,
                ConcessionPublicationKind.AwardNotice,
                { regime: ConcessionNoticeRegime.Light },
            );

            // Assert
            expect(availability).toEqual({
                kind: "available",
                formKeys: [
                    ConcessionPublicationFormKey.TedLightRegimeAwardNotice,
                ],
            });
        });

        it("offers the standard TED award notice once the standard regime is chosen for a mixed subject", async () => {
            // Arrange
            const concession = buildConcession({
                law: ConcessionLaw.Zk,
                procedureId: createUuid(),
                isAboveEuropeanThreshold: true,
                concessionSubjectType: ConcessionSubjectType.Services,
                servicesSubTypes: [
                    ConcessionServicesSubType.SocialAnnex3,
                    ConcessionServicesSubType.Business,
                ],
            });

            // Act
            const availability = await resolveConcessionPublicationForm(
                concession,
                ConcessionPublicationKind.AwardNotice,
                { regime: ConcessionNoticeRegime.Standard },
            );

            // Assert
            expect(availability).toEqual({
                kind: "available",
                formKeys: [ConcessionPublicationFormKey.TedAwardNotice],
            });
        });

        it("asks for the regime of a mixed-subject concession under Приложение № 4 with the Формуляр first in both sets", async () => {
            // Arrange
            const concession = buildConcession({
                law: ConcessionLaw.Zk,
                origin: ConcessionOrigin.Annex4Exception,
                isAboveEuropeanThreshold: true,
                concessionSubjectType: ConcessionSubjectType.Services,
                servicesSubTypes: [
                    ConcessionServicesSubType.SocialAnnex3,
                    ConcessionServicesSubType.Construction723,
                ],
            });

            // Act
            const availability = await resolveConcessionPublicationForm(
                concession,
                ConcessionPublicationKind.AwardNotice,
            );

            // Assert
            expect(availability).toEqual({
                kind: "requiresRegimeChoice",
                candidateFormKeys: {
                    standard: [
                        ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot,
                        ConcessionPublicationFormKey.TedAwardNotice,
                    ],
                    light: [
                        ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot,
                        ConcessionPublicationFormKey.TedLightRegimeAwardNotice,
                    ],
                },
            });
        });

        // A works concession is never light-regime: its social sub-type
        // describes ancillary services, and below the threshold every subject
        // takes the same national notice.
        it.each<{
            readonly caseName: string;
            readonly concessionSubjectType: ConcessionSubjectType;
            readonly servicesSubTypes: readonly string[];
            readonly isAboveEuropeanThreshold: boolean;
            readonly expectedFormKey: ConcessionPublicationFormKey;
        }>([
            {
                caseName: "a works concession with ancillary social services",
                concessionSubjectType: ConcessionSubjectType.Construction,
                servicesSubTypes: [ConcessionServicesSubType.SocialAnnex3],
                isAboveEuropeanThreshold: true,
                expectedFormKey: ConcessionPublicationFormKey.TedAwardNotice,
            },
            {
                caseName:
                    "an only-social services concession below the threshold",
                concessionSubjectType: ConcessionSubjectType.Services,
                servicesSubTypes: [ConcessionServicesSubType.SocialAnnex3],
                isAboveEuropeanThreshold: false,
                expectedFormKey: ConcessionPublicationFormKey.BgZkAwardNotice,
            },
        ])(
            "keeps the standard routing for $caseName",
            async ({
                concessionSubjectType,
                servicesSubTypes,
                isAboveEuropeanThreshold,
                expectedFormKey,
            }) => {
                // Arrange
                const concession = buildConcession({
                    law: ConcessionLaw.Zk,
                    procedureId: createUuid(),
                    isAboveEuropeanThreshold,
                    concessionSubjectType,
                    servicesSubTypes: [...servicesSubTypes],
                });

                // Act
                const availability = await resolveConcessionPublicationForm(
                    concession,
                    ConcessionPublicationKind.AwardNotice,
                );

                // Assert
                expect(availability).toEqual({
                    kind: "available",
                    formKeys: [expectedFormKey],
                });
            },
        );

        it("reports the first required form the providers do not advertise yet", async () => {
            // Arrange
            vi.spyOn(publicationFormService, "listForms").mockResolvedValue([]);
            const concession = buildConcession({
                law: ConcessionLaw.Zk,
                procedureId: createUuid(),
                isAboveEuropeanThreshold: true,
            });

            // Act
            const availability = await resolveConcessionPublicationForm(
                concession,
                ConcessionPublicationKind.AwardNotice,
            );

            // Assert
            expect(availability).toEqual({
                kind: "notImplemented",
                formKey: ConcessionPublicationFormKey.TedAwardNotice,
                formKeys: [ConcessionPublicationFormKey.TedAwardNotice],
            });
        });

        // `concession_law_origin_check` makes this unreachable for a persisted
        // concession, so the state exists to report the domain's own message
        // rather than to offer the author a remediation path.
        it("reports the unresolved threshold for a ЗК concession that carries none", async () => {
            // Arrange
            const concession = buildConcession({
                law: ConcessionLaw.Zk,
                procedureId: createUuid(),
                isAboveEuropeanThreshold: null,
            });

            // Act
            const availability = await resolveConcessionPublicationForm(
                concession,
                ConcessionPublicationKind.AwardNotice,
            );

            // Assert
            expect(availability).toEqual({
                kind: "unresolved",
                messageKeyword:
                    keywords.concessions.errors.europeanThresholdMissing,
            });
        });
    });
});
