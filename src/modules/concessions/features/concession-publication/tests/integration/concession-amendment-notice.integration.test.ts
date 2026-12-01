import { beforeEach, describe, expect, it } from "vitest";

import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { ConcessionModificationGround } from "@/building-blocks/domain/concession-modification-ground";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
import { prisma } from "@/building-blocks/infrastructure/database";
import {
    type PublicationFormAnswers,
    PublicationFormStatus,
    PublicationFormStatusChangedEvent,
    PublicationFormSubmittedEvent,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import {
    answerKey,
    repeatableInstanceKey,
} from "@/building-blocks/publication-forms-shared/domain";
import { ProcedureCompletedEvent } from "@/modules/procedures/contract";
import {
    expectFailureResult,
    expectSubmittedExternalId,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { createCompletedProcedure } from "@/tests/integration/completed-procedure-initial-data-factory";
import { capturedDomainEvents } from "@/tests/integration/context";
import {
    acceptedSubmitResponse,
    mockNoticeStatusFor,
    noticeStatusMock,
    noticeStatusResponse,
    passingSvrlBody,
    submitMock,
    validateMock,
} from "@/tests/integration/ted-enotice-client-test-double";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import {
    attachConcessionAmendmentNotice,
    attachConcessionDocument,
    attachConcessionPublication,
    attachRequiredConcessionDocuments,
    buildAuthorEnteredPublishRequirements,
    buildConcessionBasicDataInput,
    completeSpecialLawConcessionData,
    createConcessionOfficer,
    createSpecialLawConcession,
    forceOpenConcession,
    markConcessionPublicationPublished,
    readConcession,
} from "../../../../tests/integration/concession-initial-data-factory";
import { createConcessionAmendmentAction } from "../../../concession/application/create-concession-amendment/create-concession-amendment.action";
import { CreateConcessionFromProcedure } from "../../../concession/application/domain-event-handlers/create-concession-from-procedure";
import { publishConcessionAmendment } from "../../../concession/application/publish-concession-amendment/publish-concession-amendment";
import { updateConcessionBasicDataAction } from "../../../concession/application/update-concession-basic-data/update-concession-basic-data.action";
import { concessionRepository } from "../../../concession/infrastructure/concession-repository";
import { ConcessionDocumentType } from "../../../concession-documents/domain/concession-document-type";
import { concessionDocumentTestingRepository } from "../../../concession-documents/tests/integration/concession-document-testing-repository";
import { createConcessionAmendmentNotice } from "../../application/create-concession-amendment-notice/create-concession-amendment-notice";
import { deleteConcessionAmendmentNotice } from "../../application/delete-concession-amendment-notice/delete-concession-amendment-notice";
import { PublicationFormPublishedApplyConcessionAmendment } from "../../application/domain-event-handlers/publication-form-published-apply-concession-amendment";
import { PublicationFormSubmittedSubmitToTed } from "../../application/domain-event-handlers/publication-form-submitted-submit-to-ted";
import { getConcessionPublicationList } from "../../application/get-concession-publication-list/get-concession-publication-list";
import { resolveConcessionPublicationForm } from "../../application/resolve-concession-publication-form/resolve-concession-publication-form";
import { validateConcessionPublicationDraftAction } from "../../application/validate-concession-publication-draft/validate-concession-publication-draft.action";
import { ConcessionPublicationFormKey } from "../../domain/concession-publication-form-key";
import { ConcessionPublicationKind } from "../../domain/concession-publication-kind";
import { ConcessionPublicationStatus } from "../../domain/concession-publication-status";
import { concessionPublicationRepository } from "../../infrastructure/concession-publication-repository";

const noticeAuthorEmail = "notice.author@example.com";

// The instance path GR-ContractModification's one app-owned row sits at, and the
// node the notice cites the publication it modifies through.
const changedNoticeKey = answerKey("BT-1501(n)-Contract", "0.0");
const modifiedContractKey = answerKey("BT-1501(c)-Contract", "0.0");

// What the award notice's author entered and no binding fills — the legal
// basis, the procedure's internal identifier and the buyer's service provider,
// the concessionaire being the third organisation the app seeds — in the rows
// the amendment notice lays out again.
const awardNoticeAuthorValues = {
    [answerKey("BT-01-notice")]: "32014L0023",
    [answerKey("BT-01(c)-Procedure", "0.0")]: "Celix EU",
    [answerKey("BT-01(d)-Procedure", "0.0")]: "описание на правното основание",
    [answerKey("BT-22-Procedure")]: "PC23-445",
    [answerKey("OPT-300-Procedure-SProvider", "0.0.0")]: "ORG-0003",
    [answerKey("OPT-030-Procedure-SProvider", "0.0.0")]: "serv-prov",
};
const awardNoticeAuthorRepeatableInstances = {
    [repeatableInstanceKey("GR-Procedure-LocalLegalBasisWithID", "0")]: 1,
    [repeatableInstanceKey("GR-Procedure-SProvider", "0.0")]: 1,
};
// A fact the award notice states and the amendment notice has no place for.
const previousNoticePublicationNumberKey = answerKey(
    "OPP-090-Procedure",
    "0.0",
);

interface AmendedZkConcession {
    readonly concessionId: string;
    readonly amendmentId: string;
    readonly awardNoticeId: string;
    readonly awardNoticeVersionIdentifier: string;
}

async function loadRequiredConcession(concessionId: string) {
    const concession = await concessionRepository.findById(concessionId);
    if (!concession) {
        throw new Error(`Expected concession ${concessionId} to exist.`);
    }

    return concession;
}

// The ground lives on the notice, so "which ground does this concession's
// amendment rest on" is a question about its amendment notice row — and stays
// answerable after apply-back has deleted the amendment and moved that row onto
// the original.
async function loadAmendmentNoticeGround(
    concessionId: string,
): Promise<ConcessionModificationGround | null> {
    const link = await prisma.concessionPublication.findFirst({
        where: {
            concessionId,
            kind: ConcessionPublicationKind.AmendmentNotice,
        },
        orderBy: { createdAt: "asc" },
        select: { modificationGround: true },
    });

    return (link?.modificationGround ??
        null) as ConcessionModificationGround | null;
}

// A ЗК concession above the European threshold, in force, whose award notice is
// published and carries the identity a later amendment notice cites — the state
// an amendment starts from, and the one case whose amendment notice depends on
// the legal ground of the change.
async function createAmendedZkConcession(
    label: string,
): Promise<AmendedZkConcession> {
    // Driven through the real procedure flow and the real handler that mints the
    // concession from it, because the amendment publish gate requires every field
    // the procedure hands over — a ЗК concession's own basic data is frozen and
    // cannot be filled by hand afterwards.
    const procedure = await createCompletedProcedure({
        namePrefix: label,
        isAboveEuropeanThreshold: true,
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
    const concessionId = created.id;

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
    awardNotice.stampPublishedIdentity(noticeIdentifier, "00123456-2026");
    await concessionPublicationRepository.stampPublishedIdentity(awardNotice);

    const amendmentResult = await createConcessionAmendmentAction({
        concessionId,
    });
    expectSuccessResult(amendmentResult);

    return {
        concessionId,
        amendmentId: amendmentResult.value.amendmentId,
        awardNoticeId,
        // Every notice this register emits is version "01" of its own notice id.
        awardNoticeVersionIdentifier: `${noticeIdentifier}-01`,
    };
}

// The documents and contract data the amendment publish gate requires: the
// допълнително споразумение and the contract dates the amendment is the editing
// surface for.
async function completeAmendmentForPublishing(
    amendmentId: string,
): Promise<void> {
    await attachConcessionDocument({
        concessionId: amendmentId,
        law: ConcessionLaw.Zk,
        type: ConcessionDocumentType.AmendmentAgreement,
    });
}

async function findFormId(concessionPublicationId: string): Promise<string> {
    const link = await prisma.concessionPublication.findUniqueOrThrow({
        where: { id: concessionPublicationId },
        select: { publicationFormId: true },
    });

    return link.publicationFormId;
}

// Re-points the fixture's award notice at a published TED subtype-32 form
// holding what its author entered. The fixture attaches the link with a bare
// form id under a Bulgarian key, having no need of a form; a notice that starts
// from the previous notice's answers needs a real one on the TED key.
async function publishTedAwardNoticeForm(awardNoticeId: string): Promise<void> {
    const created = await publicationFormService.createForm({
        formKey: ConcessionPublicationFormKey.TedAwardNotice,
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
                    [previousNoticePublicationNumberKey]: "00123456-2026",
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
            formKey: ConcessionPublicationFormKey.TedAwardNotice,
        },
    });
}

beforeEach(() => {
    validateMock.mockReset();
    submitMock.mockReset();
    noticeStatusMock.mockReset();
});

describe("createConcessionAmendmentNotice for a ЗК amendment above the European threshold", {
    timeout: 240_000,
}, () => {
    describe("success", () => {
        it("announces a чл. 138 amendment on the TED contract-modification notice and records the ground on it", async () => {
            // Arrange
            const { amendmentId, awardNoticeId } =
                await createAmendedZkConcession("TedAmendment");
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
                    concessionId: true,
                    correctsPublicationId: true,
                    modificationGround: true,
                    publicationFormId: true,
                },
            });
            expect(link.formKey).toBe(
                ConcessionPublicationFormKey.TedAmendmentNotice,
            );
            expect(link.kind).toBe(ConcessionPublicationKind.AmendmentNotice);
            expect(link.concessionId).toBe(amendmentId);
            expect(link.correctsPublicationId).toBe(awardNoticeId);
            expect(link.publicationFormId).toBe(result.value.publicationFormId);
            expect(link.modificationGround).toBe(
                ConcessionModificationGround.AdditionalWorksServices,
            );

            // The amendment's own drafted notice is the one publication its
            // author may give up, so it is the one row the list marks deletable.
            const view = await getConcessionPublicationList(amendmentId);
            expectSuccessResult(view);
            expect(
                view.value.publications.find(
                    (publication) =>
                        publication.concessionPublicationId ===
                        result.value.concessionPublicationId,
                )?.isDeletable,
            ).toBe(true);
        });

        it("cites the publication it modifies and the contract the register settled", async () => {
            // Arrange
            const { amendmentId, awardNoticeVersionIdentifier } =
                await createAmendedZkConcession("TedAmendmentCitation");
            const amendment = await loadRequiredConcession(amendmentId);

            // Act
            const result = await createConcessionAmendmentNotice({
                concession: amendment,
                modificationGround:
                    ConcessionModificationGround.UnforeseenCircumstances,
            });

            // Assert
            expectSuccessResult(result);
            const form = await prisma.publicationForm.findUniqueOrThrow({
                where: {
                    id: await findFormId(result.value.concessionPublicationId),
                },
                select: { answers: true },
            });
            const values = (
                form.answers as {
                    readonly values: Record<string, unknown>;
                }
            ).values;
            expect(values[changedNoticeKey]).toBe(awardNoticeVersionIdentifier);
            expect(values[modifiedContractKey]).toBe("CON-0001");
        });

        // The modification notice restates the concession as the award notice
        // described it, so the legal basis, the procedure identifier and the
        // buyer's service provider arrive filled — and stay the author's to
        // change, unlike the reference to the notice being modified.
        it("starts from the award notice's answers where it lays them out and leaves them editable", async () => {
            // Arrange
            const { amendmentId, awardNoticeId } =
                await createAmendedZkConcession("TedAmendmentCarryOver");
            await publishTedAwardNoticeForm(awardNoticeId);
            const amendment = await loadRequiredConcession(amendmentId);

            // Act
            const result = await createConcessionAmendmentNotice({
                concession: amendment,
                modificationGround:
                    ConcessionModificationGround.AdditionalWorksServices,
            });

            // Assert
            expectSuccessResult(result);
            const editing = await publicationFormService.getFormForEditing(
                result.value.publicationFormId,
            );
            expectSuccessResult(editing);
            const { answers, readOnlyNodeKeys } = editing.value.model;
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

        // A ЗК concession above the threshold announces some of its amendments
        // nationally, so the notice published last may be a Bulgarian one; the
        // TED notice restates the latest TED account of the concession regardless.
        it("restates the latest TED notice when a Bulgarian amendment notice was published after it", async () => {
            // Arrange
            const { concessionId, amendmentId, awardNoticeId } =
                await createAmendedZkConcession("TedAmendmentAfterBg");
            await publishTedAwardNoticeForm(awardNoticeId);
            await attachConcessionAmendmentNotice({
                concessionId,
                correctsPublicationId: awardNoticeId,
                status: ConcessionPublicationStatus.Published,
                publishedAt: new Date(Date.now() + 60_000),
            });
            const amendment = await loadRequiredConcession(amendmentId);

            // Act
            const result = await createConcessionAmendmentNotice({
                concession: amendment,
                modificationGround:
                    ConcessionModificationGround.UnforeseenCircumstances,
            });

            // Assert
            expectSuccessResult(result);
            const form = await prisma.publicationForm.findUniqueOrThrow({
                where: { id: result.value.publicationFormId },
                select: { answers: true },
            });
            const { values } =
                form.answers as unknown as PublicationFormAnswers;
            expect(values).toMatchObject(awardNoticeAuthorValues);
        });

        // Directive 2014/23/EU orders an Official Journal notice for two of the
        // six grounds; on any of the other four the same ЗК-above amendment is
        // announced nationally, on the one Bulgarian form all three national
        // cases share.
        it("announces a non-substantial amendment on the Bulgarian notice and records the ground on it", async () => {
            // Arrange
            const { amendmentId, awardNoticeId } =
                await createAmendedZkConcession("BgAmendmentNational");
            const amendment = await loadRequiredConcession(amendmentId);

            // Act
            const result = await createConcessionAmendmentNotice({
                concession: amendment,
                modificationGround: ConcessionModificationGround.NonSubstantial,
            });

            // Assert
            expectSuccessResult(result);
            const link = await prisma.concessionPublication.findUniqueOrThrow({
                where: { id: result.value.concessionPublicationId },
                select: {
                    formKey: true,
                    kind: true,
                    concessionId: true,
                    correctsPublicationId: true,
                    modificationGround: true,
                },
            });
            expect(link.formKey).toBe(
                ConcessionPublicationFormKey.BgConcessionAmendmentNotice,
            );
            expect(link.kind).toBe(ConcessionPublicationKind.AmendmentNotice);
            expect(link.concessionId).toBe(amendmentId);
            expect(link.correctsPublicationId).toBe(awardNoticeId);
            expect(link.modificationGround).toBe(
                ConcessionModificationGround.NonSubstantial,
            );
        });

        it("returns the existing notice when the create is repeated", async () => {
            // Arrange
            const { amendmentId } =
                await createAmendedZkConcession("TedAmendmentRepeat");
            const first = await createConcessionAmendmentNotice({
                concession: await loadRequiredConcession(amendmentId),
                modificationGround:
                    ConcessionModificationGround.AdditionalWorksServices,
            });
            expectSuccessResult(first);

            // Act
            const second = await createConcessionAmendmentNotice({
                concession: await loadRequiredConcession(amendmentId),
            });

            // Assert
            expectSuccessResult(second);
            expect(second.value.concessionPublicationId).toBe(
                first.value.concessionPublicationId,
            );
            expect(
                await prisma.concessionPublication.count({
                    where: { concessionId: amendmentId },
                }),
            ).toBe(1);
        });

        it("asks for the legal ground before it has a form to offer", async () => {
            // Arrange
            const { amendmentId } =
                await createAmendedZkConcession("TedAmendmentChoice");
            const amendment = await loadRequiredConcession(amendmentId);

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
            const view = await getConcessionPublicationList(amendmentId);
            expectSuccessResult(view);
            expect(view.value.canCreateNotice).toBe(true);
            expect(view.value.formAvailability.kind).toBe(
                "requiresGroundChoice",
            );
        });
    });

    describe("failure", () => {
        it("refuses a ЗК-above amendment whose ground is unset", async () => {
            // Arrange
            const { amendmentId } = await createAmendedZkConcession(
                "TedAmendmentNoGround",
            );
            const amendment = await loadRequiredConcession(amendmentId);

            // Act
            const result = await createConcessionAmendmentNotice({
                concession: amendment,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(
                await prisma.concessionPublication.count({
                    where: { concessionId: amendmentId },
                }),
            ).toBe(0);
        });

        // The four national grounds route to the single Bulgarian amendment
        // notice, which has no definition yet — and the ground must not be
        // stored for a notice that was never minted.
        it("refuses a ground on an amendment whose law routes to one form", async () => {
            // Arrange
            const { organizationId } = await createConcessionOfficer({
                organizationName: uniqueName("ZuchkGround Municipality"),
                concedentName: uniqueName("ZuchkGround Concedent"),
            });
            const { concessionId } = await createSpecialLawConcession({
                concedentOrganizationId: organizationId,
                concessionName: uniqueName("Концесия за морски плаж"),
            });
            await completeSpecialLawConcessionData({ concessionId });
            await attachRequiredConcessionDocuments({
                concessionId,
                law: ConcessionLaw.Zuchk,
            });
            await forceOpenConcession({ concessionId });
            const amendmentResult = await createConcessionAmendmentAction({
                concessionId,
            });
            expectSuccessResult(amendmentResult);
            const amendment = await loadRequiredConcession(
                amendmentResult.value.amendmentId,
            );

            // Act
            const result = await createConcessionAmendmentNotice({
                concession: amendment,
                modificationGround:
                    ConcessionModificationGround.UnforeseenCircumstances,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(await loadAmendmentNoticeGround(amendment.id)).toBeNull();
        });
    });
});

describe("deleteConcessionAmendmentNotice", { timeout: 240_000 }, () => {
    describe("success", () => {
        it("removes the notice, its form and the ground, and leaves the amendment's documents intact", async () => {
            // Arrange
            const { amendmentId } =
                await createAmendedZkConcession("DeleteNotice");
            await completeAmendmentForPublishing(amendmentId);
            const created = await createConcessionAmendmentNotice({
                concession: await loadRequiredConcession(amendmentId),
                modificationGround:
                    ConcessionModificationGround.AdditionalWorksServices,
            });
            expectSuccessResult(created);
            const publicationFormId = await findFormId(
                created.value.concessionPublicationId,
            );
            const documentsBefore =
                await concessionDocumentTestingRepository.findByConcessionId(
                    amendmentId,
                );

            // Act
            const result = await deleteConcessionAmendmentNotice(
                await loadRequiredConcession(amendmentId),
            );

            // Assert
            expectSuccessResult(result);
            expect(
                await prisma.concessionPublication.count({
                    where: { concessionId: amendmentId },
                }),
            ).toBe(0);
            expect(
                await prisma.publicationForm.findUnique({
                    where: { id: publicationFormId },
                }),
            ).toBeNull();
            expect(await loadAmendmentNoticeGround(amendmentId)).toBeNull();
            expect(
                await concessionDocumentTestingRepository.findByConcessionId(
                    amendmentId,
                ),
            ).toHaveLength(documentsBefore.length);
        });

        it("lets the amendment be announced on another form once the notice is gone", async () => {
            // Arrange
            const { amendmentId } =
                await createAmendedZkConcession("DeleteThenRecreate");
            expectSuccessResult(
                await createConcessionAmendmentNotice({
                    concession: await loadRequiredConcession(amendmentId),
                    modificationGround:
                        ConcessionModificationGround.AdditionalWorksServices,
                }),
            );
            expectSuccessResult(
                await deleteConcessionAmendmentNotice(
                    await loadRequiredConcession(amendmentId),
                ),
            );

            // Act
            const recreated = await createConcessionAmendmentNotice({
                concession: await loadRequiredConcession(amendmentId),
                modificationGround:
                    ConcessionModificationGround.UnforeseenCircumstances,
            });

            // Assert
            expectSuccessResult(recreated);
            expect(await loadAmendmentNoticeGround(amendmentId)).toBe(
                ConcessionModificationGround.UnforeseenCircumstances,
            );
        });
    });

    describe("failure", () => {
        it("refuses a notice that has left Draft", async () => {
            // Arrange
            const { amendmentId } =
                await createAmendedZkConcession("DeleteValidated");
            const created = await createConcessionAmendmentNotice({
                concession: await loadRequiredConcession(amendmentId),
                modificationGround:
                    ConcessionModificationGround.AdditionalWorksServices,
            });
            expectSuccessResult(created);
            validateMock.mockResolvedValue(passingSvrlBody());
            const validated = await validateConcessionPublicationDraftAction({
                concessionPublicationId: created.value.concessionPublicationId,
            });
            expectSuccessResult(validated);
            expect(validated.value.passed).toBe(true);

            // Act
            const result = await deleteConcessionAmendmentNotice(
                await loadRequiredConcession(amendmentId),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(
                await prisma.concessionPublication.count({
                    where: { concessionId: amendmentId },
                }),
            ).toBe(1);
            expect(await loadAmendmentNoticeGround(amendmentId)).toBe(
                ConcessionModificationGround.AdditionalWorksServices,
            );
        });

        it("refuses an amendment that owns no notice", async () => {
            // Arrange
            const { amendmentId } =
                await createAmendedZkConcession("DeleteMissing");

            // Act
            const result = await deleteConcessionAmendmentNotice(
                await loadRequiredConcession(amendmentId),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });
    });
});

describe("publishing a чл. 138 amendment through TED", {
    timeout: 240_000,
}, () => {
    describe("success", () => {
        it("publishes the subtype-40 notice, merges the amendment onto the original and deletes it", async () => {
            // Arrange
            const { concessionId, amendmentId } =
                await createAmendedZkConcession("TedAmendmentPublish");
            await completeAmendmentForPublishing(amendmentId);

            const amendedValueEur = 2_500_000;
            const contractSignedOn = new Date("2026-07-01T00:00:00.000Z");
            const contractStartsOn = new Date("2026-08-01T00:00:00.000Z");
            expectSuccessResult(
                await updateConcessionBasicDataAction(
                    buildConcessionBasicDataInput(
                        await readConcession(amendmentId),
                        {
                            ...buildAuthorEnteredPublishRequirements(),
                            contractValueEur: amendedValueEur,
                            contractSignedOn,
                            contractStartsOn,
                            contractDurationMonths: 120,
                        },
                    ),
                ),
            );

            const created = await createConcessionAmendmentNotice({
                concession: await loadRequiredConcession(amendmentId),
                modificationGround:
                    ConcessionModificationGround.AdditionalWorksServices,
            });
            expectSuccessResult(created);
            const publicationFormId = await findFormId(
                created.value.concessionPublicationId,
            );

            validateMock.mockResolvedValue(passingSvrlBody());
            expectSuccessResult(
                await validateConcessionPublicationDraftAction({
                    concessionPublicationId:
                        created.value.concessionPublicationId,
                }),
            );

            submitMock.mockResolvedValue(acceptedSubmitResponse());
            const publishResult = await publishConcessionAmendment({
                concession: await loadRequiredConcession(amendmentId),
                noticeAuthorEmail,
            });
            expectSuccessResult(publishResult);
            expect(publishResult.value).toMatchObject({
                outcome: "submitted",
                originalConcessionId: concessionId,
            });

            const submittedEvent = capturedDomainEvents.find(
                (event) =>
                    event.type === PublicationFormSubmittedEvent.type &&
                    event.payload.publicationFormId === publicationFormId,
            );
            if (!submittedEvent) {
                throw new Error("Expected a publication-form-submitted event.");
            }
            await PublicationFormSubmittedSubmitToTed.handle(
                PublicationFormSubmittedEvent.create({
                    publicationFormId,
                    submissionId: String(submittedEvent.payload.submissionId),
                }),
            );
            const submission = await prisma.publicationFormSubmission.findFirst(
                {
                    where: { publicationFormId },
                    orderBy: { attempt: "desc" },
                },
            );
            const externalId = expectSubmittedExternalId(submission);

            // Act — TED reports the notice published, and the amendment is
            // merged back by the handler the status change fires.
            mockNoticeStatusFor(
                externalId,
                noticeStatusResponse(
                    "PUBLISHED",
                    "00654321-2026",
                    "2026-08-20",
                ),
            );
            await publicationFormService.checkPendingPublications([
                publicationFormId,
            ]);
            const publishedEvent = capturedDomainEvents.find(
                (candidate) =>
                    candidate.type === PublicationFormStatusChangedEvent.type &&
                    candidate.payload.publicationFormId === publicationFormId &&
                    candidate.payload.status ===
                        PublicationFormStatus.Published,
            );
            if (!publishedEvent) {
                throw new Error("Expected a published status-changed event.");
            }
            await PublicationFormPublishedApplyConcessionAmendment.handle(
                publishedEvent as unknown as PublicationFormStatusChangedEvent,
            );

            // Assert
            const merged = await loadRequiredConcession(concessionId);
            expect(merged.contractValueEur).toBe(amendedValueEur);
            expect(merged.contractSignedOn?.toISOString()).toBe(
                contractSignedOn.toISOString(),
            );

            // The notice moved onto the original and the amendment is gone.
            const movedNotice =
                await prisma.concessionPublication.findUniqueOrThrow({
                    where: { id: created.value.concessionPublicationId },
                    select: {
                        concessionId: true,
                        formKey: true,
                        modificationGround: true,
                    },
                });
            expect(movedNotice.concessionId).toBe(concessionId);
            expect(movedNotice.formKey).toBe(
                ConcessionPublicationFormKey.TedAmendmentNotice,
            );
            expect(await concessionRepository.findById(amendmentId)).toBeNull();

            // The reason this change went to the Official Journal outlives the
            // amendment that carried it: the row it was chosen on is the row the
            // original keeps, so the concession's amendment history can still say
            // what each of its amendments rested on.
            expect(movedNotice.modificationGround).toBe(
                ConcessionModificationGround.AdditionalWorksServices,
            );
            expect(await loadAmendmentNoticeGround(concessionId)).toBe(
                ConcessionModificationGround.AdditionalWorksServices,
            );
        });
    });
});
