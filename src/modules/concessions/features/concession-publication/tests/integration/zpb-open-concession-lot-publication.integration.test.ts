import { describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { applicationLogOperationType } from "@/building-blocks/application-log";
import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { failureKind } from "@/building-blocks/domain/result";
import { prisma } from "@/building-blocks/infrastructure/database";
import { PublicationFormStatus } from "@/building-blocks/publication-forms-shared";
import { answerKey } from "@/building-blocks/publication-forms-shared/domain";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import {
    attachConcessionDocument,
    completeSpecialLawConcessionData,
    createConcessionOfficer,
    createSpecialLawConcession,
    forceOpenConcession,
    specialLawConcessionCoordinates,
} from "../../../../tests/integration/concession-initial-data-factory";
import {
    capturedPublishedEvent,
    createValidatedZpbPublication,
    createZpbPublication,
    loadRequiredConcession,
    openZpbLot,
    processScheduledSubmission,
} from "../../../../tests/integration/zpb-lot-factory";
import { createConcessionAmendmentAction } from "../../../concession/application/create-concession-amendment/create-concession-amendment.action";
import { publishConcessionAmendment } from "../../../concession/application/publish-concession-amendment/publish-concession-amendment";
import { submitConcessionForPublicationAction } from "../../../concession/application/submit-concession-for-publication/submit-concession-for-publication.action";
import { updateSpecialLawConcessionBasicDataAction } from "../../../concession/application/update-special-law-concession-basic-data/update-special-law-concession-basic-data.action";
import { ConcessionStatus } from "../../../concession/domain/concession-status";
import { concessionRepository } from "../../../concession/infrastructure/concession-repository";
import { ConcessionDocumentType } from "../../../concession-documents/domain/concession-document-type";
import { createConcessionAmendmentNotice } from "../../application/create-concession-amendment-notice/create-concession-amendment-notice";
import { deleteConcessionAmendmentNotice } from "../../application/delete-concession-amendment-notice/delete-concession-amendment-notice";
import { PublicationFormPublishedApplyConcessionAmendment } from "../../application/domain-event-handlers/publication-form-published-apply-concession-amendment";
import { PublicationFormPublishedOpenConcession } from "../../application/domain-event-handlers/publication-form-published-open-concession";
import { PublicationFormStatusChangedSyncConcessionPublication } from "../../application/domain-event-handlers/publication-form-status-changed-sync-concession-publication";
import { validateConcessionPublicationDraftAction } from "../../application/validate-concession-publication-draft/validate-concession-publication-draft.action";
import { ConcessionPublicationFormKey } from "../../domain/concession-publication-form-key";
import { ConcessionPublicationKind } from "../../domain/concession-publication-kind";

const noticeAuthorEmail = "lot.author@example.com";

// Municipal concedent (2), underground resources (6), null threshold (7).
const zpbLotIdPattern = /^2267-\d+\/\d{2}\.\d{2}\.\d{4}$/;

// The change an amendment carries on its own basic data: a renamed concession,
// the one thing the register of a ЗПБ lot still holds besides the point on the
// map, plus the amendment's own required documents. Everything else changes in
// the corrigendum Формуляр itself.
async function prepareZpbAmendment(concessionId: string): Promise<{
    readonly amendmentId: string;
    readonly concessionName: string;
}> {
    const amendmentResult = await createConcessionAmendmentAction({
        concessionId,
    });
    expectSuccessResult(amendmentResult);
    const { amendmentId } = amendmentResult.value;

    const concessionName = uniqueName("Изменена концесия за добив");
    expectSuccessResult(
        await updateSpecialLawConcessionBasicDataAction({
            concessionId: amendmentId,
            concessionName,
            concedentName: "Кмет на община Тестово",
            ...specialLawConcessionCoordinates,
        }),
    );

    await attachConcessionDocument({
        concessionId: amendmentId,
        law: ConcessionLaw.Zpb,
        type: ConcessionDocumentType.AmendmentAgreement,
    });

    return { amendmentId, concessionName };
}

describe("submitConcessionForPublicationAction for a ЗПБ open-lot Формуляр", {
    timeout: 240_000,
}, () => {
    describe("success", () => {
        it("финализира the Формуляр at submit and opens the lot with a minted Lot ID", async () => {
            // Arrange
            const { concessionId, concessionPublicationId, publicationFormId } =
                await createValidatedZpbPublication({ label: "ZpbPublish" });
            expectSuccessResult(
                await submitConcessionForPublicationAction({ concessionId }),
            );

            // Act
            await processScheduledSubmission(publicationFormId);
            const publishedEvent = capturedPublishedEvent(publicationFormId);
            await PublicationFormStatusChangedSyncConcessionPublication.handle(
                publishedEvent,
            );
            await PublicationFormPublishedOpenConcession.handle(publishedEvent);

            // Assert — the form is internally published with no counterparty,
            // and the lot genuinely goes public.
            const form = await prisma.publicationForm.findUnique({
                where: { id: publicationFormId },
            });
            expect(form?.status).toBe(PublicationFormStatus.Published);
            const submission =
                await prisma.publicationFormSubmission.findFirstOrThrow({
                    where: { publicationFormId },
                    orderBy: { attempt: "desc" },
                });
            expect(submission.status).toBe("published");
            expect(submission.externalId).not.toBeNull();
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(ConcessionStatus.Open);
            expect(concession?.publicationNumber).toMatch(zpbLotIdPattern);

            // A lot Формуляр publishes nowhere and is never shown to the
            // public, so it must never mint the registry's notice-only
            // publication number, even though it reaches Published with no
            // counterparty reference just like a real Bulgarian notice.
            const link = await prisma.concessionPublication.findUniqueOrThrow({
                where: { id: concessionPublicationId },
                select: { publicationNumber: true },
            });
            expect(link.publicationNumber).toBeNull();
        });

        it("seeds and locks the statutory fixed values", async () => {
            // Arrange
            const { publicationFormId } = await createZpbPublication({
                label: "ZpbSeeded",
            });

            // Act
            const form = await prisma.publicationForm.findUniqueOrThrow({
                where: { id: publicationFormId },
                select: { answers: true },
            });

            // Assert
            const values = (
                form.answers as { readonly values: Record<string, unknown> }
            ).values;
            expect(values[answerKey("grantor")]).toBe("Министерският съвет");
            expect(values[answerKey("contractSigningAuthority.title")]).toBe(
                "Министърът на енергетиката",
            );
            expect(values[answerKey("concessionSubject")]).toBe(
                "добив на подземни богатства по чл. 2, ал. 1 от Закона за подземните богатства",
            );
        });

        it("returns a notReadyToPublish checklist while the signed contract is not attached", async () => {
            // Arrange
            const { concessionId } = await createValidatedZpbPublication({
                label: "ZpbNoDocs",
                documents: "none",
            });

            // Act
            const result = await submitConcessionForPublicationAction({
                concessionId,
            });

            // Assert — a checklist outcome rather than a thrown failure, with
            // the documents gate the failing arm.
            expectSuccessResult(result);
            expect(result.value.outcome).toBe("notReadyToPublish");
            if (result.value.outcome === "notReadyToPublish") {
                const { validation } = result.value;
                expect(validation.isValid).toBe(false);
                expectSuccessResult(validation.concession);
                expectFailureResult(validation.documents, {
                    kind: failureKind.validation,
                });
            }
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(ConcessionStatus.Draft);
        });

        // The register of a ЗПБ lot holds only its name and the point on the
        // map; the contract dates are the Формуляр's own rules
        // (docs/adr/0037-special-law-concession-basic-data-reduction.md).
        it("returns a notReadyToPublish checklist while the point on the map is missing", async () => {
            // Arrange
            const { concessionId } = await createValidatedZpbPublication({
                label: "ZpbNoLocation",
                isLocated: false,
            });

            // Act
            const result = await submitConcessionForPublicationAction({
                concessionId,
            });

            // Assert — the concession gate is the failing arm.
            expectSuccessResult(result);
            expect(result.value.outcome).toBe("notReadyToPublish");
            if (result.value.outcome === "notReadyToPublish") {
                const { validation } = result.value;
                expect(validation.isValid).toBe(false);
                expectSuccessResult(validation.documents);
                expectFailureResult(validation.concession, {
                    kind: failureKind.validation,
                    issuePaths: [["geoLat"], ["geoLng"]],
                });
            }
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(ConcessionStatus.Draft);
        });
    });
});

describe("createConcessionAmendmentNotice for a ЗПБ amendment", {
    timeout: 240_000,
}, () => {
    describe("success", () => {
        it("creates a corrigendum of the opening Формуляр, carrying its whole answer set forward", async () => {
            // Arrange
            const opened = await openZpbLot("ZpbCorrigendum");
            const { amendmentId, concessionName } = await prepareZpbAmendment(
                opened.concessionId,
            );
            const openingForm = await prisma.publicationForm.findUniqueOrThrow({
                where: { id: opened.publicationFormId },
                select: { answers: true },
            });
            const openingValues = (
                openingForm.answers as {
                    readonly values: Record<string, unknown>;
                }
            ).values;
            const awardLink =
                await prisma.concessionPublication.findUniqueOrThrow({
                    where: { id: opened.concessionPublicationId },
                    select: { noticeIdentifier: true },
                });

            // Act
            const result = await createConcessionAmendmentNotice({
                concession: await loadRequiredConcession(amendmentId),
            });

            // Assert — the link records the business role and the reference.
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
                ConcessionPublicationFormKey.BgZpbOpenConcessionLot,
            );
            expect(link.kind).toBe(ConcessionPublicationKind.AmendmentNotice);
            expect(link.concessionId).toBe(amendmentId);
            expect(link.correctsPublicationId).toBe(
                opened.concessionPublicationId,
            );
            expect(link.modificationGround).toBeNull();

            // The form is a corrigendum of the opening record: the reference
            // lives on the row and the form, not in any change block.
            const corrigendumForm =
                await prisma.publicationForm.findUniqueOrThrow({
                    where: { id: link.publicationFormId },
                    select: {
                        answers: true,
                        correctedNoticeVersionIdentifier: true,
                    },
                });
            expect(corrigendumForm.correctedNoticeVersionIdentifier).toBe(
                `${awardLink.noticeIdentifier}-01`,
            );
            const corrigendumValues = (
                corrigendumForm.answers as {
                    readonly values: Record<string, unknown>;
                }
            ).values;
            // Every author-entered answer of the opening record carried
            // forward; the bound concession name was re-synced from the
            // amendment's edit on top.
            const concessionNameKey = answerKey("concessionName");
            for (const [key, value] of Object.entries(openingValues)) {
                if (key === concessionNameKey) {
                    continue;
                }
                expect(corrigendumValues[key]).toEqual(value);
            }
            expect(corrigendumValues[concessionNameKey]).toBe(concessionName);
        });

        it("returns the existing corrigendum when the create is repeated", async () => {
            // Arrange
            const opened = await openZpbLot("ZpbCorrigendumRepeat");
            const { amendmentId } = await prepareZpbAmendment(
                opened.concessionId,
            );
            const first = await createConcessionAmendmentNotice({
                concession: await loadRequiredConcession(amendmentId),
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
    });

    describe("failure", () => {
        it("refuses an amendment whose original has no финализиран Формуляр", async () => {
            // Arrange — the lot was opened directly, so no publication row
            // exists for the corrigendum to chain off.
            const { organizationId } = await createConcessionOfficer({
                organizationName: uniqueName("ZpbNoRecord Municipality"),
                concedentName: uniqueName("ZpbNoRecord Concedent"),
            });
            const { concessionId } = await createSpecialLawConcession({
                concedentOrganizationId: organizationId,
                law: ConcessionLaw.Zpb,
                concessionName: uniqueName("Концесия за добив"),
            });
            await completeSpecialLawConcessionData({ concessionId });
            await forceOpenConcession({ concessionId });
            const amendmentResult = await createConcessionAmendmentAction({
                concessionId,
            });
            expectSuccessResult(amendmentResult);

            // Act
            const result = await createConcessionAmendmentNotice({
                concession: await loadRequiredConcession(
                    amendmentResult.value.amendmentId,
                ),
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.corrigendumRequiresPublishedNotice,
            );
        });
    });
});

// A ЗПБ amendment's Формуляр при изменение is never announced, so the
// application log records it as a form rather than as an обявление
// (docs/adr/0014-zpb-zv-concession-lot-forms.md).
describe("deleteConcessionAmendmentNotice for a ЗПБ amendment", {
    timeout: 240_000,
}, () => {
    describe("success", () => {
        it("logs creating and deleting the Формуляр при изменение under the lot-form operations", async () => {
            // Arrange
            const opened = await openZpbLot("ZpbAmendmentFormLog");
            const { amendmentId } = await prepareZpbAmendment(
                opened.concessionId,
            );
            expectSuccessResult(
                await createConcessionAmendmentNotice({
                    concession: await loadRequiredConcession(amendmentId),
                }),
            );

            // Act
            const result = await deleteConcessionAmendmentNotice(
                await loadRequiredConcession(amendmentId),
            );

            // Assert
            expectSuccessResult(result);
            const logEntries = await prisma.applicationLogEntry.findMany({
                where: {
                    context: { path: ["amendmentId"], equals: amendmentId },
                    operationType: {
                        in: [
                            applicationLogOperationType.createConcessionAmendmentNotice,
                            applicationLogOperationType.deleteConcessionAmendmentNotice,
                            applicationLogOperationType.createConcessionLotFormAmendment,
                            applicationLogOperationType.deleteConcessionLotFormAmendment,
                        ],
                    },
                },
                select: { operationType: true },
            });
            expect(
                logEntries.map((entry) => entry.operationType).sort(),
            ).toEqual([
                applicationLogOperationType.createConcessionLotFormAmendment,
                applicationLogOperationType.deleteConcessionLotFormAmendment,
            ]);
        });
    });

    describe("failure", () => {
        it("refuses a validated Формуляр при изменение with the form-worded error", async () => {
            // Arrange
            const opened = await openZpbLot("ZpbAmendmentFormNotDeletable");
            const { amendmentId } = await prepareZpbAmendment(
                opened.concessionId,
            );
            const created = await createConcessionAmendmentNotice({
                concession: await loadRequiredConcession(amendmentId),
            });
            expectSuccessResult(created);
            expectSuccessResult(
                await validateConcessionPublicationDraftAction({
                    concessionPublicationId:
                        created.value.concessionPublicationId,
                }),
            );

            // Act
            const result = await deleteConcessionAmendmentNotice(
                await loadRequiredConcession(amendmentId),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.lotFormAmendmentNotDeletable,
            );
        });
    });
});

describe("publishing a ЗПБ amendment through its corrigendum", {
    timeout: 240_000,
}, () => {
    describe("success", () => {
        it("publishes at submit, merges the amendment onto the original and keeps the Lot ID", async () => {
            // Arrange
            const opened = await openZpbLot("ZpbAmendmentPublish");
            const openedLot = await loadRequiredConcession(opened.concessionId);
            const lotId = openedLot.publicationNumber;
            const { amendmentId, concessionName } = await prepareZpbAmendment(
                opened.concessionId,
            );
            const created = await createConcessionAmendmentNotice({
                concession: await loadRequiredConcession(amendmentId),
            });
            expectSuccessResult(created);
            const corrigendumLink =
                await prisma.concessionPublication.findUniqueOrThrow({
                    where: { id: created.value.concessionPublicationId },
                    select: { publicationFormId: true },
                });
            const corrigendumFormId = corrigendumLink.publicationFormId;

            expectSuccessResult(
                await validateConcessionPublicationDraftAction({
                    concessionPublicationId:
                        created.value.concessionPublicationId,
                }),
            );

            // Act — publish, process the scheduled submission (which is the
            // publication: no counterparty, no confirmation leg), then run the
            // published-event reactions the worker runs in production.
            const publishResult = await publishConcessionAmendment({
                concession: await loadRequiredConcession(amendmentId),
                noticeAuthorEmail,
            });
            expectSuccessResult(publishResult);
            expect(publishResult.value.outcome).toBe("submitted");
            await processScheduledSubmission(corrigendumFormId);
            const publishedEvent = capturedPublishedEvent(corrigendumFormId);
            await PublicationFormStatusChangedSyncConcessionPublication.handle(
                publishedEvent,
            );
            await PublicationFormPublishedOpenConcession.handle(publishedEvent);
            await PublicationFormPublishedApplyConcessionAmendment.handle(
                publishedEvent,
            );

            // Assert — the amendment's change set is the live lot's, the
            // corrigendum row moved onto the original, the amendment is gone,
            // and no second Lot ID was minted.
            const merged = await loadRequiredConcession(opened.concessionId);
            expect(merged.concessionName).toBe(concessionName);
            expect(merged.publicationNumber).toBe(lotId);
            expect(merged.status).toBe(ConcessionStatus.Open);
            const movedLink =
                await prisma.concessionPublication.findUniqueOrThrow({
                    where: { id: created.value.concessionPublicationId },
                    select: {
                        concessionId: true,
                        kind: true,
                        correctsPublicationId: true,
                        status: true,
                    },
                });
            expect(movedLink.concessionId).toBe(opened.concessionId);
            expect(movedLink.kind).toBe(
                ConcessionPublicationKind.AmendmentNotice,
            );
            expect(movedLink.correctsPublicationId).toBe(
                opened.concessionPublicationId,
            );
            expect(movedLink.status).toBe("published");
            expect(await concessionRepository.findById(amendmentId)).toBeNull();
        });
    });
});
