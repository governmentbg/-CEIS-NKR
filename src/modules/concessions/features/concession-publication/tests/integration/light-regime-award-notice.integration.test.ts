import { beforeEach, describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { ConcessionModificationGround } from "@/building-blocks/domain/concession-modification-ground";
import { ConcessionNoticeRegime } from "@/building-blocks/domain/concession-notice-regime";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
import {
    type OmitAuditFields,
    prisma,
} from "@/building-blocks/infrastructure/database";
import {
    type PublicationFormAnswers,
    PublicationFormStatus,
    publicationFormService,
    TedPublicationFormKey,
} from "@/building-blocks/publication-forms-shared";
import {
    answerKey,
    repeatableInstanceKey,
} from "@/building-blocks/publication-forms-shared/domain";
import type { Prisma } from "@/generated/prisma/client";
import { ProcedureCompletedEvent } from "@/modules/procedures/contract";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { createCompletedProcedure } from "@/tests/integration/completed-procedure-initial-data-factory";
import {
    noticeStatusMock,
    submitMock,
    validateMock,
} from "@/tests/integration/ted-enotice-client-test-double";

import {
    attachConcessionPublication,
    attachRequiredConcessionDocuments,
    forceOpenConcession,
    markConcessionPublicationPublished,
} from "../../../../tests/integration/concession-initial-data-factory";
import { createConcessionAmendmentAction } from "../../../concession/application/create-concession-amendment/create-concession-amendment.action";
import { CreateConcessionFromProcedure } from "../../../concession/application/domain-event-handlers/create-concession-from-procedure";
import type { Concession } from "../../../concession/domain/concession";
import { ConcessionServicesSubType } from "../../../concession/domain/concession-subject-sub-type";
import { concessionRepository } from "../../../concession/infrastructure/concession-repository";
import { createConcessionAmendmentNotice } from "../../application/create-concession-amendment-notice/create-concession-amendment-notice";
import { createConcessionPublicationAction } from "../../application/create-concession-publication/create-concession-publication.action";
import { getConcessionPublicationList } from "../../application/get-concession-publication-list/get-concession-publication-list";
import { ConcessionPublicationFormKey } from "../../domain/concession-publication-form-key";
import { ConcessionPublicationKind } from "../../domain/concession-publication-kind";
import { concessionPublicationRepository } from "../../infrastructure/concession-publication-repository";

const onlySocialServices = [ConcessionServicesSubType.SocialAnnex3];
const mixedServices = [
    ConcessionServicesSubType.SocialAnnex3,
    ConcessionServicesSubType.Business,
];

const regimeDependentAwardNoticeFormKeys = {
    standard: [ConcessionPublicationFormKey.TedAwardNotice],
    light: [ConcessionPublicationFormKey.TedLightRegimeAwardNotice],
};

// The node the award notice cites its opening notice through, and the one the
// amendment notice cites the award notice it modifies through.
const previousNoticePublicationNumberKey = answerKey(
    "OPP-090-Procedure",
    "0.0",
);
const changedNoticeKey = answerKey("BT-1501(n)-Contract", "0.0");

// What the light-regime award notice's author entered and no binding fills, in
// the rows the amendment notice lays out again — the same nodes subtype 32
// carries, since 35 shares every node 40 reuses.
const awardNoticeAuthorValues = {
    [answerKey("BT-01-notice")]: "32014L0023",
    [answerKey("BT-01(c)-Procedure", "0.0")]: "Celix EU",
    [answerKey("BT-01(d)-Procedure", "0.0")]: "описание на правното основание",
    [answerKey("BT-22-Procedure")]: "PC23-446",
    [answerKey("OPT-300-Procedure-SProvider", "0.0.0")]: "ORG-0003",
    [answerKey("OPT-030-Procedure-SProvider", "0.0.0")]: "serv-prov",
};
const awardNoticeAuthorRepeatableInstances = {
    [repeatableInstanceKey("GR-Procedure-LocalLegalBasisWithID", "0")]: 1,
    [repeatableInstanceKey("GR-Procedure-SProvider", "0.0")]: 1,
};

interface PublishedOpeningNotice {
    readonly noticeIdentifier: string;
    readonly publicationNumber: string;
}

interface ProcedureBornConcession {
    readonly concessionId: string;
    readonly openingNotice: PublishedOpeningNotice;
}

interface AmendedLightRegimeConcession {
    readonly concessionId: string;
    readonly amendmentId: string;
    readonly awardNoticeId: string;
    readonly awardNoticeVersionIdentifier: string;
}

function uniqueTedPublicationNumber(): string {
    const sequence = createUuid().replace(/\D/g, "").slice(0, 8).padEnd(8, "0");

    return `${sequence}-2026`;
}

async function loadRequiredConcession(
    concessionId: string,
): Promise<Concession> {
    const concession = await concessionRepository.findById(concessionId);
    if (!concession) {
        throw new Error(`Expected concession ${concessionId} to exist.`);
    }

    return concession;
}

// The procedure's published opening notice, as the TED hand-over leaves it: a
// published form on the given key and a CONCESSION_NOTICE row stamped with the
// identity TED returned. The factory drives the procedure to Completed without
// one, so the row the award notice cites is inserted here.
async function publishProcedureOpeningNotice(options: {
    readonly procedureId: string;
    readonly formKey: string;
}): Promise<PublishedOpeningNotice> {
    const created = await publicationFormService.createForm({
        formKey: options.formKey,
        seed: {},
    });
    expectSuccessResult(created);
    await prisma.publicationForm.update({
        where: { id: created.value.formId },
        data: { status: PublicationFormStatus.Published },
    });

    const noticeIdentifier = createUuid();
    const publicationNumber = uniqueTedPublicationNumber();
    await prisma.procedurePublication.create({
        data: {
            id: createUuid(),
            procedureId: options.procedureId,
            publicationFormId: created.value.formId,
            formKey: options.formKey,
            status: PublicationFormStatus.Published,
            noticeIdentifier,
            publicationNumber,
            publishedAt: new Date(),
        } satisfies OmitAuditFields<Prisma.ProcedurePublicationUncheckedCreateInput> as Prisma.ProcedurePublicationUncheckedCreateInput,
    });

    return { noticeIdentifier, publicationNumber };
}

// A ЗК concession above the European threshold minted from a completed
// procedure whose opening notice was published on the given form, so the
// concession holds the procedure's subject and the award notice has an opening
// notice to cite.
async function createConcessionFromCompletedProcedure(options: {
    readonly label: string;
    readonly servicesSubTypes: readonly ConcessionServicesSubType[];
    readonly openingNoticeFormKey: string;
}): Promise<ProcedureBornConcession> {
    const procedure = await createCompletedProcedure({
        namePrefix: options.label,
        isAboveEuropeanThreshold: true,
        servicesSubTypes: options.servicesSubTypes,
    });
    const openingNotice = await publishProcedureOpeningNotice({
        procedureId: procedure.procedureId,
        formKey: options.openingNoticeFormKey,
    });
    await CreateConcessionFromProcedure.handle(
        ProcedureCompletedEvent.create({ procedureId: procedure.procedureId }),
    );
    const created = await concessionRepository.findByProcedureId(
        procedure.procedureId,
    );
    if (!created) {
        throw new Error(
            "Expected the completed procedure to mint a concession.",
        );
    }

    return { concessionId: created.id, openingNotice };
}

// Re-points the fixture's award notice at a published TED form of the given
// subtype holding what its author entered. The fixture attaches the link with
// a bare form id under a Bulgarian key, having no need of a form; a notice that
// starts from the previous notice's answers needs a real one on the TED key.
async function publishTedAwardNoticeForm(
    awardNoticeId: string,
    formKey: ConcessionPublicationFormKey,
    openingNoticePublicationNumber: string,
): Promise<void> {
    const created = await publicationFormService.createForm({
        formKey,
        seed: {},
    });
    expectSuccessResult(created);
    const form = await prisma.publicationForm.findUniqueOrThrow({
        where: { id: created.value.formId },
        select: { answers: true },
    });
    const answers = form.answers as unknown as PublicationFormAnswers;

    await prisma.publicationForm.update({
        where: { id: created.value.formId },
        data: {
            status: PublicationFormStatus.Published,
            answers: {
                ...answers,
                values: {
                    ...answers.values,
                    ...awardNoticeAuthorValues,
                    [previousNoticePublicationNumberKey]:
                        openingNoticePublicationNumber,
                },
                repeatableInstances: {
                    ...answers.repeatableInstances,
                    ...awardNoticeAuthorRepeatableInstances,
                },
            },
        },
    });
    await prisma.concessionPublication.update({
        where: { id: awardNoticeId },
        data: {
            publicationFormId: created.value.formId,
            formKey,
        },
    });
}

// An only-social ЗК concession above the threshold, in force, whose
// light-regime award notice is published on subtype 35 and carries the identity
// a later amendment notice cites — the state an amendment starts from.
async function createAmendedLightRegimeConcession(
    label: string,
): Promise<AmendedLightRegimeConcession> {
    const { concessionId, openingNotice } =
        await createConcessionFromCompletedProcedure({
            label,
            servicesSubTypes: onlySocialServices,
            openingNoticeFormKey: TedPublicationFormKey.PriorInformationNotice,
        });

    await attachRequiredConcessionDocuments({
        concessionId,
        law: ConcessionLaw.Zk,
    });
    await forceOpenConcession({ concessionId });

    const { concessionPublicationId: awardNoticeId } =
        await attachConcessionPublication({ concessionId });
    await markConcessionPublicationPublished({
        concessionPublicationId: awardNoticeId,
    });

    const noticeIdentifier = createUuid();
    const awardNotice =
        await concessionPublicationRepository.findById(awardNoticeId);
    if (!awardNotice) {
        throw new Error("Expected the award notice link to exist.");
    }
    awardNotice.stampPublishedIdentity(
        noticeIdentifier,
        uniqueTedPublicationNumber(),
    );
    await concessionPublicationRepository.stampPublishedIdentity(awardNotice);
    await publishTedAwardNoticeForm(
        awardNoticeId,
        ConcessionPublicationFormKey.TedLightRegimeAwardNotice,
        openingNotice.publicationNumber,
    );

    const amendmentResult = await createConcessionAmendmentAction({
        concessionId,
    });
    expectSuccessResult(amendmentResult);

    return {
        concessionId,
        amendmentId: amendmentResult.value.amendmentId,
        awardNoticeId,
        awardNoticeVersionIdentifier: `${noticeIdentifier}-01`,
    };
}

async function countAwardNotices(concessionId: string): Promise<number> {
    return prisma.concessionPublication.count({
        where: { concessionId, kind: ConcessionPublicationKind.AwardNotice },
    });
}

beforeEach(() => {
    validateMock.mockReset();
    submitMock.mockReset();
    noticeStatusMock.mockReset();
});

describe("createConcessionPublicationAction for a procedure-born ЗК concession above the European threshold", {
    timeout: 240_000,
}, () => {
    describe("success", () => {
        it("mints the light-regime award notice for an only-social concession and cites its prior information notice", async () => {
            // Arrange
            const { concessionId, openingNotice } =
                await createConcessionFromCompletedProcedure({
                    label: "LightOnlySocial",
                    servicesSubTypes: onlySocialServices,
                    openingNoticeFormKey:
                        TedPublicationFormKey.PriorInformationNotice,
                });

            // Act
            const result = await createConcessionPublicationAction({
                concessionId,
            });

            // Assert
            expectSuccessResult(result);
            const link = await prisma.concessionPublication.findUniqueOrThrow({
                where: { id: result.value.concessionPublicationId },
                select: { formKey: true, kind: true, publicationFormId: true },
            });
            expect(link.formKey).toBe(
                ConcessionPublicationFormKey.TedLightRegimeAwardNotice,
            );
            expect(link.kind).toBe(ConcessionPublicationKind.AwardNotice);
            expect(link.publicationFormId).toBe(result.value.publicationFormId);

            const editing = await publicationFormService.getFormForEditing(
                result.value.publicationFormId,
            );
            expectSuccessResult(editing);
            expect(
                editing.value.model.answers.values[
                    previousNoticePublicationNumberKey
                ],
            ).toBe(openingNotice.publicationNumber);

            const view = await getConcessionPublicationList(concessionId);
            expectSuccessResult(view);
            expect(view.value.formAvailability).toEqual({
                kind: "available",
                formKeys: regimeDependentAwardNoticeFormKeys.light,
            });
            expect(view.value.publications).toHaveLength(1);
            expect(view.value.publications[0]?.isDeletable).toBe(true);
            expect(view.value.canCreateNotice).toBe(false);
        });

        it("mints the light-regime award notice for a mixed subject when the officer chooses the light regime", async () => {
            // Arrange
            const { concessionId, openingNotice } =
                await createConcessionFromCompletedProcedure({
                    label: "LightMixedLight",
                    servicesSubTypes: mixedServices,
                    openingNoticeFormKey:
                        TedPublicationFormKey.PriorInformationNotice,
                });

            // Act
            const result = await createConcessionPublicationAction({
                concessionId,
                regime: ConcessionNoticeRegime.Light,
            });

            // Assert
            expectSuccessResult(result);
            const link = await prisma.concessionPublication.findUniqueOrThrow({
                where: { id: result.value.concessionPublicationId },
                select: { formKey: true, kind: true },
            });
            expect(link.formKey).toBe(
                ConcessionPublicationFormKey.TedLightRegimeAwardNotice,
            );
            expect(link.kind).toBe(ConcessionPublicationKind.AwardNotice);
            expect(await countAwardNotices(concessionId)).toBe(1);

            const editing = await publicationFormService.getFormForEditing(
                result.value.publicationFormId,
            );
            expectSuccessResult(editing);
            expect(
                editing.value.model.answers.values[
                    previousNoticePublicationNumberKey
                ],
            ).toBe(openingNotice.publicationNumber);
        });

        // The regime was chosen when the set was minted, so a repeated create
        // answers the drafted notice as it stands rather than asking again.
        it("returns the drafted notice when the create is repeated without a regime for a mixed subject", async () => {
            // Arrange
            const { concessionId } =
                await createConcessionFromCompletedProcedure({
                    label: "LightMixedRepeat",
                    servicesSubTypes: mixedServices,
                    openingNoticeFormKey:
                        TedPublicationFormKey.ConcessionNotice,
                });
            const first = await createConcessionPublicationAction({
                concessionId,
                regime: ConcessionNoticeRegime.Standard,
            });
            expectSuccessResult(first);

            // Act
            const second = await createConcessionPublicationAction({
                concessionId,
            });

            // Assert
            expectSuccessResult(second);
            expect(second.value.concessionPublicationId).toBe(
                first.value.concessionPublicationId,
            );
            expect(await countAwardNotices(concessionId)).toBe(1);
            const view = await getConcessionPublicationList(concessionId);
            expectSuccessResult(view);
            expect(view.value.canCreateNotice).toBe(false);
        });
    });

    describe("failure", () => {
        it("refuses a mixed subject without a regime", async () => {
            // Arrange
            const { concessionId } =
                await createConcessionFromCompletedProcedure({
                    label: "LightMixedNoRegime",
                    servicesSubTypes: mixedServices,
                    openingNoticeFormKey:
                        TedPublicationFormKey.ConcessionNotice,
                });

            // Act
            const result = await createConcessionPublicationAction({
                concessionId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.awardNoticeRegimeChoiceMissing,
            );
            expect(await countAwardNotices(concessionId)).toBe(0);
        });

        it("refuses a regime for an only-social concession whose subject admits one alone", async () => {
            // Arrange
            const { concessionId } =
                await createConcessionFromCompletedProcedure({
                    label: "LightRegimeRedundant",
                    servicesSubTypes: onlySocialServices,
                    openingNoticeFormKey:
                        TedPublicationFormKey.PriorInformationNotice,
                });

            // Act
            const result = await createConcessionPublicationAction({
                concessionId,
                regime: ConcessionNoticeRegime.Light,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.awardNoticeRegimeNotApplicable,
            );
            expect(await countAwardNotices(concessionId)).toBe(0);
        });
    });
});

describe("getConcessionPublicationList for a mixed-subject procedure-born concession above the European threshold", {
    timeout: 240_000,
}, () => {
    describe("success", () => {
        it("asks for the regime and preselects the standard one behind a published concession notice", async () => {
            // Arrange
            const { concessionId } =
                await createConcessionFromCompletedProcedure({
                    label: "LightMixedStandard",
                    servicesSubTypes: mixedServices,
                    openingNoticeFormKey:
                        TedPublicationFormKey.ConcessionNotice,
                });

            // Act
            const view = await getConcessionPublicationList(concessionId);

            // Assert
            expectSuccessResult(view);
            expect(view.value.formAvailability).toEqual({
                kind: "requiresRegimeChoice",
                candidateFormKeys: regimeDependentAwardNoticeFormKeys,
            });
            expect(view.value.openingNoticeRegime).toBe(
                ConcessionNoticeRegime.Standard,
            );
            expect(view.value.canCreateNotice).toBe(true);
            expect(view.value.publications).toHaveLength(0);
        });

        it("asks for the regime and preselects the light one behind a published prior information notice", async () => {
            // Arrange
            const { concessionId } =
                await createConcessionFromCompletedProcedure({
                    label: "LightMixedChoice",
                    servicesSubTypes: mixedServices,
                    openingNoticeFormKey:
                        TedPublicationFormKey.PriorInformationNotice,
                });

            // Act
            const view = await getConcessionPublicationList(concessionId);

            // Assert
            expectSuccessResult(view);
            expect(view.value.formAvailability).toEqual({
                kind: "requiresRegimeChoice",
                candidateFormKeys: regimeDependentAwardNoticeFormKeys,
            });
            expect(view.value.openingNoticeRegime).toBe(
                ConcessionNoticeRegime.Light,
            );
            expect(view.value.canCreateNotice).toBe(true);
        });
    });
});

describe("createConcessionAmendmentNotice for a light-regime ЗК concession above the European threshold", {
    timeout: 240_000,
}, () => {
    describe("success", () => {
        it("announces a чл. 138 amendment on the TED contract-modification notice citing the light-regime award notice", async () => {
            // Arrange
            const { amendmentId, awardNoticeId, awardNoticeVersionIdentifier } =
                await createAmendedLightRegimeConcession("LightAmendment");
            const amendment = await loadRequiredConcession(amendmentId);

            // Act
            const result = await createConcessionAmendmentNotice({
                concession: amendment,
                modificationGround:
                    ConcessionModificationGround.AdditionalWorksServices,
            });

            // Assert
            expectSuccessResult(result);
            const link = await prisma.concessionPublication.findUniqueOrThrow({
                where: { id: result.value.concessionPublicationId },
                select: {
                    formKey: true,
                    kind: true,
                    correctsPublicationId: true,
                    modificationGround: true,
                },
            });
            expect(link.formKey).toBe(
                ConcessionPublicationFormKey.TedAmendmentNotice,
            );
            expect(link.kind).toBe(ConcessionPublicationKind.AmendmentNotice);
            expect(link.correctsPublicationId).toBe(awardNoticeId);
            expect(link.modificationGround).toBe(
                ConcessionModificationGround.AdditionalWorksServices,
            );

            const editing = await publicationFormService.getFormForEditing(
                result.value.publicationFormId,
            );
            expectSuccessResult(editing);
            const { answers, readOnlyNodeKeys } = editing.value.model;
            expect(answers.values[changedNoticeKey]).toBe(
                awardNoticeVersionIdentifier,
            );
            expect(answers.values).toMatchObject(awardNoticeAuthorValues);
            expect(answers.repeatableInstances).toMatchObject(
                awardNoticeAuthorRepeatableInstances,
            );
            expect(
                answers.values[previousNoticePublicationNumberKey],
            ).toBeUndefined();
            for (const key of Object.keys(awardNoticeAuthorValues)) {
                expect(readOnlyNodeKeys).not.toContain(key);
            }
            expect(readOnlyNodeKeys).toContain(changedNoticeKey);
        });
    });
});
