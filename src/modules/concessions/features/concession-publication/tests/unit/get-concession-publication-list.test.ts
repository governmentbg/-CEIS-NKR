import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { ConcessionNoticeRegime } from "@/building-blocks/domain/concession-notice-regime";
import { ConcessionOrigin } from "@/building-blocks/domain/concession-origin";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind, success } from "@/building-blocks/domain/result";
import { PublicationFormStatus } from "@/building-blocks/publication-forms-shared";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { ConcessionStatus } from "../../../concession/domain/concession-status";
import { ConcessionPublicationFormKey } from "../../domain/concession-publication-form-key";
import { ConcessionPublicationKind } from "../../domain/concession-publication-kind";
import { buildConcession } from "./concession-publication-fixtures";

const {
    getConcessionMock,
    resolveLinksMock,
    resolveFormMock,
    getFormOutlineMock,
    getProcedureAwardNoticeSourceMock,
} = vi.hoisted(() => ({
    getConcessionMock: vi.fn(),
    resolveLinksMock: vi.fn(),
    resolveFormMock: vi.fn(),
    getFormOutlineMock: vi.fn(),
    getProcedureAwardNoticeSourceMock: vi.fn(),
}));

vi.mock("@/modules/procedures/contract", () => ({
    getProcedureAwardNoticeSource: getProcedureAwardNoticeSourceMock,
}));

vi.mock("@/modules/concessions/features/concession", () => ({
    getConcession: getConcessionMock,
}));

vi.mock("../../application/resolve-concession-publication-links", () => ({
    resolveConcessionPublicationLinks: resolveLinksMock,
}));

vi.mock(
    "../../application/resolve-concession-publication-form/resolve-concession-publication-form",
    () => ({
        resolveConcessionPublicationForm: resolveFormMock,
    }),
);

vi.mock("@/building-blocks/publication-forms-shared", async (original) => ({
    ...(await original<
        typeof import("@/building-blocks/publication-forms-shared")
    >()),
    publicationFormService: { getFormOutline: getFormOutlineMock },
}));

const { getConcessionPublicationList } = await import(
    "../../application/get-concession-publication-list/get-concession-publication-list"
);

const concession = buildConcession({ isAboveEuropeanThreshold: false });
const ownLinkId = createUuid();

function buildAwardLink(
    concessionId: string,
    formKey: ConcessionPublicationFormKey,
    id: string = createUuid(),
) {
    return {
        id,
        concessionId,
        publicationFormId: createUuid(),
        formKey,
        kind: ConcessionPublicationKind.AwardNotice,
        publishedAt: null,
        correctsPublicationId: null,
        stateGazetteIssueNumber: null,
        stateGazetteIssueDate: null,
        publicationNumber: null,
    };
}

const ownLink = buildAwardLink(
    concession.id,
    ConcessionPublicationFormKey.BgZkAwardNotice,
    ownLinkId,
);

beforeEach(() => {
    vi.clearAllMocks();
    getConcessionMock.mockResolvedValue(concession);
    resolveLinksMock.mockResolvedValue({
        owningLinks: [ownLink],
        ownLinks: [ownLink],
        links: [ownLink],
    });
    resolveFormMock.mockResolvedValue({
        kind: "available",
        formKeys: [ConcessionPublicationFormKey.BgZkAwardNotice],
    });
    getProcedureAwardNoticeSourceMock.mockResolvedValue(null);
});

describe("getConcessionPublicationList", () => {
    describe("success", () => {
        it("lists the publications with their outline and reports no missing form once every form is linked", async () => {
            // Arrange
            const sections = [{ id: "section-1" }, { id: "section-2" }];
            getFormOutlineMock.mockResolvedValue(
                success({
                    formKey: ConcessionPublicationFormKey.BgZkAwardNotice,
                    status: PublicationFormStatus.Draft,
                    sections,
                }),
            );

            // Act
            const result = await getConcessionPublicationList(concession.id);

            // Assert
            expectSuccessResult(result);
            expect(resolveFormMock).toHaveBeenCalledWith(
                concession,
                ConcessionPublicationKind.AwardNotice,
            );
            expect(result.value.isAmendment).toBe(false);
            expect(result.value.canCreateNotice).toBe(false);
            expect(result.value.formAvailability).toEqual({
                kind: "available",
                formKeys: [ConcessionPublicationFormKey.BgZkAwardNotice],
            });
            expect(result.value.publications).toEqual([
                {
                    concessionPublicationId: ownLinkId,
                    kind: ConcessionPublicationKind.AwardNotice,
                    formKey: ConcessionPublicationFormKey.BgZkAwardNotice,
                    formTitleKeyword:
                        str.concessions.publication.formNames.bgAwardNotice,
                    status: PublicationFormStatus.Draft,
                    firstSectionId: "section-1",
                    publishedAt: null,
                    correctsPublicationId: null,
                    correctedPublicationPublishedAt: null,
                    stateGazetteIssue: null,
                    publicationNumber: null,
                    isDeletable: true,
                },
            ]);
            expect(result.value.openingNoticeRegime).toBeNull();
            expect(getProcedureAwardNoticeSourceMock).not.toHaveBeenCalled();
        });

        it("reports no first section when the form has no sections", async () => {
            // Arrange
            getFormOutlineMock.mockResolvedValue(
                success({
                    formKey: ConcessionPublicationFormKey.BgZkAwardNotice,
                    status: PublicationFormStatus.Draft,
                    sections: [],
                }),
            );

            // Act
            const result = await getConcessionPublicationList(concession.id);

            // Assert
            expectSuccessResult(result);
            expect(result.value.publications[0]?.firstSectionId).toBeNull();
        });

        it("offers a notice creation when an available form has no linked publication yet", async () => {
            // Arrange
            resolveLinksMock.mockResolvedValue({
                owningLinks: [],
                ownLinks: [],
                links: [],
            });

            // Act
            const result = await getConcessionPublicationList(concession.id);

            // Assert
            expectSuccessResult(result);
            expect(result.value.canCreateNotice).toBe(true);
            expect(result.value.publications).toEqual([]);
        });

        // The previous registry published an above-threshold concession only
        // in TED, so it was migrated open with no award notice to mint.
        it("withholds the notice creation from a migrated concession that opened without an award notice", async () => {
            // Arrange
            const migratedConcession = buildConcession({
                status: ConcessionStatus.Open,
                isMigrated: true,
                isAboveEuropeanThreshold: true,
            });
            getConcessionMock.mockResolvedValue(migratedConcession);
            resolveLinksMock.mockResolvedValue({
                owningLinks: [],
                ownLinks: [],
                links: [],
            });

            // Act
            const result = await getConcessionPublicationList(
                migratedConcession.id,
            );

            // Assert
            expectSuccessResult(result);
            expect(result.value.canCreateNotice).toBe(false);
            expect(result.value.concession.isMigrated).toBe(true);
            expect(result.value.publications).toEqual([]);
        });

        it.each<{
            readonly status: PublicationFormStatus;
            readonly isDeletable: boolean;
        }>([
            { status: PublicationFormStatus.Draft, isDeletable: true },
            { status: PublicationFormStatus.ReadyToSubmit, isDeletable: true },
            { status: PublicationFormStatus.Submitted, isDeletable: false },
            { status: PublicationFormStatus.Published, isDeletable: false },
        ])(
            "reports an award notice whose form is $status as deletable $isDeletable",
            async ({ status, isDeletable }) => {
                // Arrange
                getFormOutlineMock.mockResolvedValue(
                    success({
                        formKey: ConcessionPublicationFormKey.BgZkAwardNotice,
                        status,
                        sections: [],
                    }),
                );

                // Act
                const result = await getConcessionPublicationList(
                    concession.id,
                );

                // Assert
                expectSuccessResult(result);
                expect(result.value.publications).toHaveLength(1);
                expect(result.value.publications[0]?.isDeletable).toBe(
                    isDeletable,
                );
            },
        );

        it.each<{
            readonly law: ConcessionLaw;
            readonly formKey: ConcessionPublicationFormKey;
            readonly isDeletable: boolean;
        }>([
            {
                law: ConcessionLaw.Zk,
                formKey: ConcessionPublicationFormKey.BgZkAwardNotice,
                isDeletable: true,
            },
            {
                law: ConcessionLaw.Zuchk,
                formKey: ConcessionPublicationFormKey.BgZuchkAwardNotice,
                isDeletable: false,
            },
            {
                law: ConcessionLaw.Zpb,
                formKey: ConcessionPublicationFormKey.BgZpbOpenConcessionLot,
                isDeletable: false,
            },
            {
                law: ConcessionLaw.Zv,
                formKey: ConcessionPublicationFormKey.BgZvOpenConcessionLot,
                isDeletable: false,
            },
        ])(
            "reports the drafted award row of a $law concession as deletable $isDeletable",
            async ({ law, formKey, isDeletable }) => {
                // Arrange
                const lawConcession = buildConcession({
                    law,
                    origin:
                        law === ConcessionLaw.Zk
                            ? ConcessionOrigin.Procedure
                            : ConcessionOrigin.SpecialLaw,
                    isAboveEuropeanThreshold:
                        law === ConcessionLaw.Zk ? false : null,
                });
                const awardLink = buildAwardLink(lawConcession.id, formKey);
                getConcessionMock.mockResolvedValue(lawConcession);
                resolveLinksMock.mockResolvedValue({
                    owningLinks: [awardLink],
                    ownLinks: [awardLink],
                    links: [awardLink],
                });
                resolveFormMock.mockResolvedValue({
                    kind: "available",
                    formKeys: [formKey],
                });
                getFormOutlineMock.mockResolvedValue(
                    success({
                        formKey,
                        status: PublicationFormStatus.Draft,
                        sections: [],
                    }),
                );

                // Act
                const result = await getConcessionPublicationList(
                    lawConcession.id,
                );

                // Assert
                expectSuccessResult(result);
                expect(result.value.publications).toHaveLength(1);
                expect(
                    result.value.publications[0]?.concessionPublicationId,
                ).toBe(awardLink.id);
                expect(result.value.publications[0]?.isDeletable).toBe(
                    isDeletable,
                );
            },
        );

        // A drafted set is deleted as a whole: the Annex 4 Формуляр and the
        // TED notice beside it are offered for deletion only while both still
        // may be (docs/adr/0032-zk-light-regime-social-services-notices.md).
        it.each<{
            readonly caseName: string;
            readonly tedNoticeStatus: PublicationFormStatus;
            readonly isDeletable: boolean;
        }>([
            {
                caseName: "both rows are still drafted",
                tedNoticeStatus: PublicationFormStatus.ReadyToSubmit,
                isDeletable: true,
            },
            {
                caseName: "the TED notice has left for the publisher",
                tedNoticeStatus: PublicationFormStatus.Submitting,
                isDeletable: false,
            },
        ])(
            "offers deleting an Annex 4 award set as a whole when $caseName",
            async ({ tedNoticeStatus, isDeletable }) => {
                // Arrange
                const annex4Concession = buildConcession({
                    origin: ConcessionOrigin.Annex4Exception,
                    isAboveEuropeanThreshold: true,
                });
                const lotFormLink = buildAwardLink(
                    annex4Concession.id,
                    ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot,
                );
                const tedNoticeLink = buildAwardLink(
                    annex4Concession.id,
                    ConcessionPublicationFormKey.TedAwardNotice,
                );
                getConcessionMock.mockResolvedValue(annex4Concession);
                resolveLinksMock.mockResolvedValue({
                    owningLinks: [lotFormLink, tedNoticeLink],
                    ownLinks: [lotFormLink, tedNoticeLink],
                    links: [lotFormLink, tedNoticeLink],
                });
                resolveFormMock.mockResolvedValue({
                    kind: "available",
                    formKeys: [lotFormLink.formKey, tedNoticeLink.formKey],
                });
                getFormOutlineMock.mockImplementation(
                    async (publicationFormId: string) =>
                        success({
                            formKey:
                                publicationFormId ===
                                tedNoticeLink.publicationFormId
                                    ? tedNoticeLink.formKey
                                    : lotFormLink.formKey,
                            status:
                                publicationFormId ===
                                tedNoticeLink.publicationFormId
                                    ? tedNoticeStatus
                                    : PublicationFormStatus.Draft,
                            sections: [],
                        }),
                );

                // Act
                const result = await getConcessionPublicationList(
                    annex4Concession.id,
                );

                // Assert
                expectSuccessResult(result);
                expect(
                    result.value.publications.map((item) => item.isDeletable),
                ).toEqual([isDeletable, isDeletable]);
            },
        );

        it("never offers deleting an award notice from an amendment, which only reads it", async () => {
            // Arrange
            const amendment = buildConcession({
                isAboveEuropeanThreshold: false,
                amendmentOfConcessionId: concession.id,
            });
            const awardLink = buildAwardLink(
                concession.id,
                ConcessionPublicationFormKey.BgZkAwardNotice,
            );
            getConcessionMock.mockResolvedValue(amendment);
            resolveLinksMock.mockResolvedValue({
                owningLinks: [awardLink],
                ownLinks: [],
                links: [awardLink],
            });
            resolveFormMock.mockResolvedValue({
                kind: "available",
                formKeys: [
                    ConcessionPublicationFormKey.BgConcessionAmendmentNotice,
                ],
            });
            getFormOutlineMock.mockResolvedValue(
                success({
                    formKey: awardLink.formKey,
                    status: PublicationFormStatus.Draft,
                    sections: [],
                }),
            );

            // Act
            const result = await getConcessionPublicationList(amendment.id);

            // Assert
            expectSuccessResult(result);
            expect(result.value.isAmendment).toBe(true);
            expect(result.value.publications[0]?.isDeletable).toBe(false);
        });

        // The dialog for a mixed subject opens on the regime of the procedure's
        // published opening notice, read through the procedures contract only
        // where the routing asks for a regime
        // (docs/adr/0032-zk-light-regime-social-services-notices.md).
        it("reads the opening notice's regime from the procedure where the award notice asks for one", async () => {
            // Arrange
            const procedureId = createUuid();
            const mixedSubjectConcession = buildConcession({
                procedureId,
                isAboveEuropeanThreshold: true,
            });
            const openingNoticeRegime = ConcessionNoticeRegime.Light;
            getConcessionMock.mockResolvedValue(mixedSubjectConcession);
            resolveLinksMock.mockResolvedValue({
                owningLinks: [],
                ownLinks: [],
                links: [],
            });
            resolveFormMock.mockResolvedValue({
                kind: "requiresRegimeChoice",
                candidateFormKeys: {
                    standard: [ConcessionPublicationFormKey.TedAwardNotice],
                    light: [
                        ConcessionPublicationFormKey.TedLightRegimeAwardNotice,
                    ],
                },
            });
            getProcedureAwardNoticeSourceMock.mockResolvedValue({
                procedureType: null,
                awardCriteria: [],
                previousNoticeIdentifier: null,
                previousNoticePublicationNumber: null,
                openingNoticeRegime,
            });

            // Act
            const result = await getConcessionPublicationList(
                mixedSubjectConcession.id,
            );

            // Assert
            expectSuccessResult(result);
            expect(getProcedureAwardNoticeSourceMock).toHaveBeenCalledWith(
                procedureId,
            );
            expect(result.value.openingNoticeRegime).toBe(openingNoticeRegime);
            expect(result.value.canCreateNotice).toBe(true);
        });

        it("reports no opening notice regime for a procedure-born concession whose opening notice was national", async () => {
            // Arrange
            const procedureId = createUuid();
            const mixedSubjectConcession = buildConcession({
                procedureId,
                isAboveEuropeanThreshold: true,
            });
            getConcessionMock.mockResolvedValue(mixedSubjectConcession);
            resolveLinksMock.mockResolvedValue({
                owningLinks: [],
                ownLinks: [],
                links: [],
            });
            resolveFormMock.mockResolvedValue({
                kind: "requiresRegimeChoice",
                candidateFormKeys: {
                    standard: [ConcessionPublicationFormKey.TedAwardNotice],
                    light: [
                        ConcessionPublicationFormKey.TedLightRegimeAwardNotice,
                    ],
                },
            });
            getProcedureAwardNoticeSourceMock.mockResolvedValue({
                procedureType: null,
                awardCriteria: [],
                previousNoticeIdentifier: null,
                previousNoticePublicationNumber: null,
                openingNoticeRegime: null,
            });

            // Act
            const result = await getConcessionPublicationList(
                mixedSubjectConcession.id,
            );

            // Assert
            expectSuccessResult(result);
            expect(getProcedureAwardNoticeSourceMock).toHaveBeenCalledWith(
                procedureId,
            );
            expect(result.value.openingNoticeRegime).toBeNull();
        });

        it("reports no opening notice regime for a concession under Приложение № 4, which has no procedure", async () => {
            // Arrange
            const annex4Concession = buildConcession({
                origin: ConcessionOrigin.Annex4Exception,
                procedureId: null,
                isAboveEuropeanThreshold: true,
            });
            getConcessionMock.mockResolvedValue(annex4Concession);
            resolveLinksMock.mockResolvedValue({
                owningLinks: [],
                ownLinks: [],
                links: [],
            });
            resolveFormMock.mockResolvedValue({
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

            // Act
            const result = await getConcessionPublicationList(
                annex4Concession.id,
            );

            // Assert
            expectSuccessResult(result);
            expect(getProcedureAwardNoticeSourceMock).not.toHaveBeenCalled();
            expect(result.value.openingNoticeRegime).toBeNull();
        });

        it("does not read the procedure where the routing already names the award set", async () => {
            // Arrange
            const procedureBornConcession = buildConcession({
                procedureId: createUuid(),
                isAboveEuropeanThreshold: true,
            });
            getConcessionMock.mockResolvedValue(procedureBornConcession);
            resolveLinksMock.mockResolvedValue({
                owningLinks: [],
                ownLinks: [],
                links: [],
            });
            resolveFormMock.mockResolvedValue({
                kind: "available",
                formKeys: [
                    ConcessionPublicationFormKey.TedLightRegimeAwardNotice,
                ],
            });

            // Act
            const result = await getConcessionPublicationList(
                procedureBornConcession.id,
            );

            // Assert
            expectSuccessResult(result);
            expect(getProcedureAwardNoticeSourceMock).not.toHaveBeenCalled();
            expect(result.value.openingNoticeRegime).toBeNull();
        });
    });

    describe("failure", () => {
        it("reports not found when the concession does not exist", async () => {
            // Arrange
            getConcessionMock.mockResolvedValue(null);

            // Act
            const result = await getConcessionPublicationList(concession.id);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.notFound,
            );
            expect(resolveLinksMock).not.toHaveBeenCalled();
        });
    });
});
