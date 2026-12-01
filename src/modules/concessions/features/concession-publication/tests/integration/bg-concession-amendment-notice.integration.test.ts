import { describe, expect, it } from "vitest";

import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { nutsCodes } from "@/building-blocks/domain/nomenclatures";
import { prisma } from "@/building-blocks/infrastructure/database";
import {
    PublicationFormStatus,
    PublicationFormStatusChangedEvent,
    PublicationFormSubmittedEvent,
} from "@/building-blocks/publication-forms-shared";
import {
    answerKey,
    type PublicationFormAnswerKey,
    type PublicationFormAnswerValue,
    type PublicationFormVisualModel,
    parseAnswerKey,
} from "@/building-blocks/publication-forms-shared/domain";
import { expectSuccessResult } from "@/tests/default-assertions";
import { capturedDomainEvents } from "@/tests/integration/context";
import { completeAnswers } from "@/tests/integration/publication-form-answers";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import {
    attachConcessionDocument,
    attachPublishedConcessionPublication,
    attachRequiredConcessionDocuments,
    completeSpecialLawConcessionData,
    createConcessionOfficer,
    createSpecialLawConcession,
    forceOpenConcession,
    specialLawConcessionCoordinates,
} from "../../../../tests/integration/concession-initial-data-factory";
import { createConcessionAmendmentAction } from "../../../concession/application/create-concession-amendment/create-concession-amendment.action";
import { publishConcessionAmendment } from "../../../concession/application/publish-concession-amendment/publish-concession-amendment";
import { updateSpecialLawConcessionBasicDataAction } from "../../../concession/application/update-special-law-concession-basic-data/update-special-law-concession-basic-data.action";
import { concessionRepository } from "../../../concession/infrastructure/concession-repository";
import { ConcessionDocumentType } from "../../../concession-documents/domain/concession-document-type";
import { createConcessionAmendmentNotice } from "../../application/create-concession-amendment-notice/create-concession-amendment-notice";
import { PublicationFormPublishedApplyConcessionAmendment } from "../../application/domain-event-handlers/publication-form-published-apply-concession-amendment";
import { PublicationFormSubmittedSubmitToTed } from "../../application/domain-event-handlers/publication-form-submitted-submit-to-ted";
import { getConcessionPublicationView } from "../../application/get-concession-publication/get-concession-publication";
import { saveConcessionPublicationDraftAction } from "../../application/save-concession-publication-draft/save-concession-publication-draft.action";
import { validateConcessionPublicationDraftAction } from "../../application/validate-concession-publication-draft/validate-concession-publication-draft.action";
import { ConcessionPublicationFormKey } from "../../domain/concession-publication-form-key";
import { ConcessionPublicationKind } from "../../domain/concession-publication-kind";

const noticeAuthorEmail = "notice.author@example.com";

// The two halves of §5.3.1, the pair the whole change table exists to publish.
const previousValueKey = answerKey("change.concessionValue.previous");
const newValueKey = answerKey("change.concessionValue.new");
const valueChangedKey = answerKey("changes.concessionValue");
const previousDurationKey = answerKey("change.concessionDuration.previous");
const previousRemunerationKey = answerKey(
    "change.minimumRemuneration.previous",
);
const awardDecisionNumberKey = answerKey("awardDecision.number");
const awardDecisionDateKey = answerKey("awardDecision.date");
const subjectDescriptionKey = answerKey("concessionSubject.shortDescription");
const sequenceTypeKey = answerKey("amendmentSequenceType");
const mainPlaceNutsKey = answerKey("mainPlaceOfPerformance.nutsCode");
const unchangedSectionToggles = [
    "changes.concessionDuration",
    "changes.works",
    "changes.services",
    "changes.economicActivities",
    "changes.investmentProgram",
    "changes.minimumRemuneration",
    "changes.concessionPayments",
    "changes.concessionaire",
] as const;

// What the published ЗУЧК award notice stated, which is what a first amendment
// notice reports as «било»
// (docs/adr/0037-special-law-concession-basic-data-reduction.md).
const awardedValueEur = "1250000";
const awardedDurationMonths = "120";
const awardedMinimumRemunerationEur = "48000";
const awardDecisionNumber = "РД-02-14-1120";
const awardDecisionDate = "2026-02-20";
const subjectShortDescription =
    "Предоставяне на концесия за услуга върху морски плаж, включително поддържане и охрана.";

const awardNoticeAnswers: Readonly<Record<string, PublicationFormAnswerValue>> =
    {
        [answerKey("concessionValueInfo.awardedValueEurExclVat")]:
            awardedValueEur,
        [answerKey("concessionDuration.baseDurationMonths")]:
            awardedDurationMonths,
        [answerKey("concessionRemuneration.minimumAnnualAmountEurExclVat")]:
            awardedMinimumRemunerationEur,
        [awardDecisionNumberKey]: awardDecisionNumber,
        [awardDecisionDateKey]: awardDecisionDate,
        [subjectDescriptionKey]: subjectShortDescription,
    };

// Columns a ЗУЧК register may still hold from before its data moved into the
// notices. Neither side of the change table may be read from them.
const staleContractValueEur = 990_000;
const staleContractDurationMonths = 60;

async function loadRequiredConcession(concessionId: string) {
    const concession = await concessionRepository.findById(concessionId);
    if (!concession) {
        throw new Error(`Expected concession ${concessionId} to exist.`);
    }

    return concession;
}

interface AmendedZuchkConcession {
    readonly concessionId: string;
    readonly amendmentId: string;
    readonly awardNoticeId: string | null;
}

// A ЗУЧК concession in force — with its award notice published unless a test
// says otherwise — and a draft amendment of it. Stale values are left in the
// hidden contract columns of both, so a test proves the notice never reads
// them.
async function createAmendedZuchkConcession(options: {
    readonly label: string;
    readonly publishAwardNotice?: boolean;
    readonly beforeAmendment?: (concession: {
        readonly concessionId: string;
        readonly awardNoticeId: string | null;
    }) => Promise<void>;
}): Promise<AmendedZuchkConcession> {
    const { organizationId } = await createConcessionOfficer({
        organizationName: uniqueName(`${options.label} Municipality`),
        concedentName: uniqueName(`${options.label} Concedent`),
    });
    const { concessionId } = await createSpecialLawConcession({
        concedentOrganizationId: organizationId,
        law: ConcessionLaw.Zuchk,
        concessionName: uniqueName(`${options.label} Концесия за морски плаж`),
    });
    await completeSpecialLawConcessionData({ concessionId });
    await attachRequiredConcessionDocuments({
        concessionId,
        law: ConcessionLaw.Zuchk,
    });
    await forceOpenConcession({ concessionId });

    const awardNoticeId =
        options.publishAwardNotice === false
            ? null
            : (
                  await attachPublishedConcessionPublication({
                      concessionId,
                      formKey: ConcessionPublicationFormKey.BgZuchkAwardNotice,
                      law: ConcessionLaw.Zuchk,
                      values: awardNoticeAnswers,
                      publishedAt: new Date("2026-03-15T08:00:00.000Z"),
                  })
              ).concessionPublicationId;
    await options.beforeAmendment?.({ concessionId, awardNoticeId });

    const amendmentResult = await createConcessionAmendmentAction({
        concessionId,
    });
    expectSuccessResult(amendmentResult);
    const { amendmentId } = amendmentResult.value;

    await prisma.concession.updateMany({
        where: { id: { in: [concessionId, amendmentId] } },
        data: {
            contractValueEur: staleContractValueEur,
            contractDurationMonths: staleContractDurationMonths,
        },
    });

    return { concessionId, amendmentId, awardNoticeId };
}

async function createNoticeView(
    amendmentId: string,
): Promise<PublicationFormVisualModel> {
    const created = await createConcessionAmendmentNotice({
        concession: await loadRequiredConcession(amendmentId),
    });
    expectSuccessResult(created);

    const view = await getConcessionPublicationView(
        amendmentId,
        created.value.concessionPublicationId,
    );
    expectSuccessResult(view);
    const model = view.value.publication?.model;
    if (!model) {
        throw new Error("Expected the notice to be rendered.");
    }

    return model;
}

function isEditable(
    model: PublicationFormVisualModel,
    nodeKey: PublicationFormAnswerKey,
): boolean {
    const node = model.schema.nodes[parseAnswerKey(nodeKey).nodeId];

    return (
        node !== undefined &&
        node.readOnly !== true &&
        !model.readOnlyNodeKeys.includes(nodeKey)
    );
}

// The amendment's own document, which the publish gate requires alongside the
// notice and the concession's own data.
async function completeAmendmentForPublishing(
    amendmentId: string,
): Promise<void> {
    await attachConcessionDocument({
        concessionId: amendmentId,
        law: ConcessionLaw.Zuchk,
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

describe("the Bulgarian amendment notice of a ЗУЧК concession", {
    timeout: 240_000,
}, () => {
    describe("success", () => {
        it("routes to the one national form with no ground asked", async () => {
            // Arrange
            const { amendmentId } = await createAmendedZuchkConcession({
                label: "BgZuchkRoute",
            });
            const amendment = await loadRequiredConcession(amendmentId);

            // Act
            const result = await createConcessionAmendmentNotice({
                concession: amendment,
            });

            // Assert
            expectSuccessResult(result);
            const link = await prisma.concessionPublication.findUniqueOrThrow({
                where: { id: result.value.concessionPublicationId },
                select: {
                    formKey: true,
                    kind: true,
                    modificationGround: true,
                },
            });
            expect(link.formKey).toBe(
                ConcessionPublicationFormKey.BgConcessionAmendmentNotice,
            );
            expect(link.kind).toBe(ConcessionPublicationKind.AmendmentNotice);
            // ЗУЧК's routing has no choice to make, so no ground is captured
            // and none may be recorded.
            expect(link.modificationGround).toBeNull();
        });

        it("binds the «било» values read-only from the published award notice", async () => {
            // Arrange
            const { amendmentId } = await createAmendedZuchkConcession({
                label: "BgZuchkWasFromAward",
            });

            // Act
            const model = await createNoticeView(amendmentId);

            // Assert
            const { values } = model.answers;
            expect(values[previousValueKey]).toBe(awardedValueEur);
            expect(values[previousDurationKey]).toBe(awardedDurationMonths);
            expect(values[previousRemunerationKey]).toBe(
                awardedMinimumRemunerationEur,
            );
            expect(values[sequenceTypeKey]).toBe("first");
            for (const boundKey of [
                previousValueKey,
                previousDurationKey,
                previousRemunerationKey,
            ]) {
                expect(model.readOnlyNodeKeys).toContain(boundKey);
            }
        });

        it("starts the identification of the concession from the published award notice and leaves it to the author", async () => {
            // Arrange
            const { amendmentId } = await createAmendedZuchkConcession({
                label: "BgZuchkIdentification",
            });

            // Act
            const model = await createNoticeView(amendmentId);

            // Assert
            const { values } = model.answers;
            expect(values[awardDecisionNumberKey]).toBe(awardDecisionNumber);
            expect(values[awardDecisionDateKey]).toBe(awardDecisionDate);
            expect(values[subjectDescriptionKey]).toBe(subjectShortDescription);
            for (const seededKey of [
                awardDecisionNumberKey,
                awardDecisionDateKey,
                subjectDescriptionKey,
            ]) {
                expect(isEditable(model, seededKey)).toBe(true);
            }
        });

        it("keeps the author's correction of the identification once the notice is rendered again", async () => {
            // Arrange
            const correctedSubjectShortDescription =
                "Предоставяне на концесия за услуга върху морски плаж с прилежаща акватория, включително поддържане и охрана.";
            const { amendmentId } = await createAmendedZuchkConcession({
                label: "BgZuchkIdentificationCorrected",
            });
            const created = await createConcessionAmendmentNotice({
                concession: await loadRequiredConcession(amendmentId),
            });
            expectSuccessResult(created);
            const { concessionPublicationId } = created.value;
            const draft = await getConcessionPublicationView(
                amendmentId,
                concessionPublicationId,
            );
            expectSuccessResult(draft);
            const draftAnswers = draft.value.publication?.model.answers;
            if (!draftAnswers) {
                throw new Error("Expected the notice to be rendered.");
            }

            // Act
            expectSuccessResult(
                await saveConcessionPublicationDraftAction({
                    concessionPublicationId,
                    answers: {
                        ...draftAnswers,
                        values: {
                            ...draftAnswers.values,
                            [subjectDescriptionKey]:
                                correctedSubjectShortDescription,
                        },
                    },
                }),
            );
            const rendered = await getConcessionPublicationView(
                amendmentId,
                concessionPublicationId,
            );

            // Assert
            expectSuccessResult(rendered);
            expect(
                rendered.value.publication?.model.answers.values[
                    subjectDescriptionKey
                ],
            ).toBe(correctedSubjectShortDescription);
        });

        it("binds the «било» value from a later published amendment notice that changed it", async () => {
            // Arrange
            const previouslyAmendedValueEur = "1500000";
            const { amendmentId } = await createAmendedZuchkConcession({
                label: "BgZuchkWasFromAmendment",
                beforeAmendment: async ({ concessionId, awardNoticeId }) => {
                    await attachPublishedConcessionPublication({
                        concessionId,
                        formKey:
                            ConcessionPublicationFormKey.BgConcessionAmendmentNotice,
                        law: ConcessionLaw.Zuchk,
                        kind: ConcessionPublicationKind.AmendmentNotice,
                        correctsPublicationId: awardNoticeId,
                        values: {
                            [valueChangedKey]: "yes",
                            [newValueKey]: previouslyAmendedValueEur,
                            [answerKey("changes.concessionDuration")]: "no",
                        },
                        publishedAt: new Date("2026-06-15T08:00:00.000Z"),
                    });
                },
            });

            // Act
            const model = await createNoticeView(amendmentId);

            // Assert — the value comes from the amendment notice that changed
            // it; the duration it left alone still comes from the award notice.
            const { values } = model.answers;
            expect(values[previousValueKey]).toBe(previouslyAmendedValueEur);
            expect(values[previousDurationKey]).toBe(awardedDurationMonths);
            expect(values[awardDecisionNumberKey]).toBe(awardDecisionNumber);
        });

        // The change table and the «става» side used to be derived from the
        // basic-data diff, which a ЗУЧК register no longer holds, so the
        // author states them in the notice itself.
        it("leaves the change table, the «става» values and the main place of performance to the author", async () => {
            // Arrange
            const { amendmentId } = await createAmendedZuchkConcession({
                label: "BgZuchkBecomes",
            });

            // Act
            const model = await createNoticeView(amendmentId);

            // Assert
            const { values } = model.answers;
            for (const authorKey of [
                valueChangedKey,
                newValueKey,
                mainPlaceNutsKey,
            ]) {
                expect(values[authorKey]).toBeUndefined();
                expect(isEditable(model, authorKey)).toBe(true);
            }
        });

        it("leaves a «било» value no published notice states to the author", async () => {
            // Arrange
            const { amendmentId } = await createAmendedZuchkConcession({
                label: "BgZuchkWasBlank",
                publishAwardNotice: false,
            });

            // Act
            const model = await createNoticeView(amendmentId);

            // Assert
            const { values } = model.answers;
            expect(values[previousValueKey] ?? "").toBe("");
            expect(isEditable(model, previousValueKey)).toBe(true);
            expect(values[awardDecisionNumberKey] ?? "").toBe("");
            expect(isEditable(model, awardDecisionNumberKey)).toBe(true);
        });

        it("publishes at submit, merges the amendment's name onto the original and deletes it", async () => {
            // Arrange
            const amendedValueEur = "1750000";
            const amendedConcessionName = uniqueName(
                "BgZuchkPublish Изменена концесия за морски плаж",
            );
            const { concessionId, amendmentId } =
                await createAmendedZuchkConcession({
                    label: "BgZuchkPublish",
                });
            expectSuccessResult(
                await updateSpecialLawConcessionBasicDataAction({
                    concessionId: amendmentId,
                    concessionName: amendedConcessionName,
                    concedentName: "Кмет на община Тестово",
                    ...specialLawConcessionCoordinates,
                }),
            );
            await prisma.concession.update({
                where: { id: amendmentId },
                data: { contractValueEur: Number(amendedValueEur) },
            });
            await completeAmendmentForPublishing(amendmentId);
            const created = await createConcessionAmendmentNotice({
                concession: await loadRequiredConcession(amendmentId),
            });
            expectSuccessResult(created);
            const { concessionPublicationId } = created.value;
            const publicationFormId = await findFormId(concessionPublicationId);

            const view = await getConcessionPublicationView(
                amendmentId,
                concessionPublicationId,
            );
            expectSuccessResult(view);
            const model = view.value.publication?.model;
            if (!model) {
                throw new Error("Expected the notice to be rendered.");
            }
            // The change table as the author answers it: the value changed,
            // nothing else did.
            const savedAnswers = completeAnswers(model.schema, model.answers, {
                [valueChangedKey]: "yes",
                [newValueKey]: amendedValueEur,
                ...Object.fromEntries(
                    unchangedSectionToggles.map((toggleId) => [
                        answerKey(toggleId),
                        "no",
                    ]),
                ),
                [mainPlaceNutsKey]: nutsCodes.all[0].id,
                [answerKey("euFundedProject")]: "no",
            });
            expectSuccessResult(
                await saveConcessionPublicationDraftAction({
                    concessionPublicationId,
                    answers: savedAnswers,
                }),
            );
            const validation = await validateConcessionPublicationDraftAction({
                concessionPublicationId,
            });
            expectSuccessResult(validation);
            expect(validation.value.passed).toBe(true);

            // Act — the hand-over is the publication: the provider
            // transmits nothing and no Gazette issue is waited for, so the
            // notice is published the moment the submission is processed.
            const publishResult = await publishConcessionAmendment({
                concession: await loadRequiredConcession(amendmentId),
                noticeAuthorEmail,
            });
            expectSuccessResult(publishResult);
            expect(publishResult.value.outcome).toBe("submitted");

            const submittedEvent = capturedDomainEvents.find(
                (event) =>
                    event.type === PublicationFormSubmittedEvent.type &&
                    event.payload.publicationFormId === publicationFormId,
            );
            if (!submittedEvent) {
                throw new Error("Expected a form-submitted event.");
            }
            await PublicationFormSubmittedSubmitToTed.handle(
                PublicationFormSubmittedEvent.create({
                    publicationFormId,
                    submissionId: String(submittedEvent.payload.submissionId),
                }),
            );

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

            // Assert — the published notice states the new value the author
            // entered; the register takes only the name, never a hidden
            // column.
            const form = await prisma.publicationForm.findUniqueOrThrow({
                where: { id: publicationFormId },
                select: { status: true, answers: true },
            });
            expect(form.status).toBe(PublicationFormStatus.Published);
            const publishedValues = (
                form.answers as {
                    readonly values: Record<string, PublicationFormAnswerValue>;
                }
            ).values;
            expect(publishedValues[newValueKey]).toBe(amendedValueEur);

            const merged = await loadRequiredConcession(concessionId);
            expect(merged.concessionName).toBe(amendedConcessionName);
            expect(merged.contractValueEur).toBe(staleContractValueEur);

            const movedNotice =
                await prisma.concessionPublication.findUniqueOrThrow({
                    where: { id: concessionPublicationId },
                    select: {
                        concessionId: true,
                        formKey: true,
                        modificationGround: true,
                    },
                });
            expect(movedNotice.concessionId).toBe(concessionId);
            expect(movedNotice.formKey).toBe(
                ConcessionPublicationFormKey.BgConcessionAmendmentNotice,
            );
            expect(movedNotice.modificationGround).toBeNull();
            expect(await concessionRepository.findById(amendmentId)).toBeNull();
        });
    });
});
