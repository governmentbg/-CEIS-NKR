import { beforeEach, describe, expect, it } from "vitest";

import { applicationLogOperationType } from "@/building-blocks/application-log";
import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { cpvCodes } from "@/building-blocks/domain/nomenclatures";
import { failureKind } from "@/building-blocks/domain/result";
import { prisma } from "@/building-blocks/infrastructure/database";
import {
    PublicationFormStatus,
    PublicationFormStatusChangedEvent,
    PublicationFormSubmittedEvent,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import {
    expectFailureResult,
    expectSubmittedExternalId,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { applicationLogTestingRepository } from "@/tests/integration/application-log-testing-repository";
import { capturedDomainEvents } from "@/tests/integration/context";
import { completeAnswers } from "@/tests/integration/publication-form-answers";
import {
    acceptedSubmitResponse,
    mockNoticeStatusFor,
    noticeStatusMock,
    noticeStatusResponse,
    passingSvrlBody,
    rejectedSubmitResponse,
    submitMock,
    validateMock,
} from "@/tests/integration/ted-enotice-client-test-double";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import {
    attachRequiredConcessionDocuments,
    buildConcessionBasicDataInput,
    completeZkConcessionData,
    createConcessionOfficer,
    readConcession,
} from "../../../../tests/integration/concession-initial-data-factory";
import { createConcessionAction } from "../../../concession/application/create-concession/create-concession.action";
import { submitConcessionForPublicationAction } from "../../../concession/application/submit-concession-for-publication/submit-concession-for-publication.action";
import { updateConcessionBasicDataAction } from "../../../concession/application/update-concession-basic-data/update-concession-basic-data.action";
import { ConcessionStatus } from "../../../concession/domain/concession-status";
import { ConcessionSubjectType } from "../../../concession/domain/concession-subject-type";
import { concessionRepository } from "../../../concession/infrastructure/concession-repository";
import { createConcessionPublicationAction } from "../../application/create-concession-publication/create-concession-publication.action";
import { PublicationFormFailedReturnConcessionToDraft } from "../../application/domain-event-handlers/publication-form-failed-return-concession-to-draft";
import { PublicationFormPublishedConfirmHeldCompanionForms } from "../../application/domain-event-handlers/publication-form-published-confirm-held-companion-forms";
import { PublicationFormPublishedOpenConcession } from "../../application/domain-event-handlers/publication-form-published-open-concession";
import { PublicationFormStatusChangedSyncConcessionPublication } from "../../application/domain-event-handlers/publication-form-status-changed-sync-concession-publication";
import { PublicationFormSubmittedSubmitToTed } from "../../application/domain-event-handlers/publication-form-submitted-submit-to-ted";
import { getConcessionPublicationView } from "../../application/get-concession-publication/get-concession-publication";
import { saveConcessionPublicationDraftAction } from "../../application/save-concession-publication-draft/save-concession-publication-draft.action";
import { validateConcessionPublicationDraftAction } from "../../application/validate-concession-publication-draft/validate-concession-publication-draft.action";
import { ConcessionPublicationFormKey } from "../../domain/concession-publication-form-key";
import { ConcessionPublicationKind } from "../../domain/concession-publication-kind";

const tedPublicationDate = "2026-08-20";

// Municipal concedent (2), services (2), below (7) or above (8) the threshold.
const belowThresholdLotIdPattern = /^2227-\d+\/\d{2}\.\d{2}\.\d{4}$/;
const aboveThresholdLotIdPattern = /^2228-\d+\/20\.08\.2026$/;

interface Annex4Row {
    readonly concessionPublicationId: string;
    readonly publicationFormId: string;
    readonly formKey: string;
}

async function createAnnex4Concession({
    label,
    isAboveEuropeanThreshold,
    withSubject = true,
}: {
    readonly label: string;
    readonly isAboveEuropeanThreshold: boolean;
    readonly withSubject?: boolean;
}): Promise<{ readonly concessionId: string }> {
    await createConcessionOfficer({
        organizationName: uniqueName(`${label} Municipality`),
        concedentName: uniqueName(`${label} Concedent`),
    });
    const createResult = await createConcessionAction({
        kind: "zkAnnex4Exception",
        isAboveEuropeanThreshold,
        concessionName: uniqueName(`${label} Концесия по Приложение № 4`),
    });
    expectSuccessResult(createResult);
    const { concessionId } = createResult.value;

    await completeZkConcessionData({ concessionId });
    if (withSubject) {
        expectSuccessResult(
            await updateConcessionBasicDataAction(
                buildConcessionBasicDataInput(
                    await readConcession(concessionId),
                    {
                        mainCpvCode: cpvCodes.all[0].id,
                        subject: {
                            concessionSubjectType:
                                ConcessionSubjectType.Services,
                            constructionSubTypes: [],
                            servicesSubTypes: ["business"],
                        },
                    },
                ),
            ),
        );
    }
    await attachRequiredConcessionDocuments({
        concessionId,
        law: ConcessionLaw.Zk,
    });

    return { concessionId };
}

async function findAwardRows(concessionId: string): Promise<Annex4Row[]> {
    const rows = await prisma.concessionPublication.findMany({
        where: {
            concessionId,
            kind: ConcessionPublicationKind.AwardNotice,
        },
        orderBy: { createdAt: "asc" },
        select: { id: true, publicationFormId: true, formKey: true },
    });

    return rows.map((row) => ({
        concessionPublicationId: row.id,
        publicationFormId: row.publicationFormId,
        formKey: row.formKey,
    }));
}

function requireRow(rows: readonly Annex4Row[], formKey: string): Annex4Row {
    const row = rows.find((candidate) => candidate.formKey === formKey);
    if (!row) {
        throw new Error(`Expected a ${formKey} row.`);
    }

    return row;
}

async function mintAndValidateSet(concessionId: string): Promise<Annex4Row[]> {
    expectSuccessResult(
        await createConcessionPublicationAction({ concessionId }),
    );
    const rows = await findAwardRows(concessionId);

    // The TED notice is certified by the (mocked) TED validation service, as
    // every TED notice in these suites is; only the Формуляр is answered here.
    for (const row of rows) {
        if (
            row.formKey ===
            ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot
        ) {
            const view = await getConcessionPublicationView(
                concessionId,
                row.concessionPublicationId,
            );
            expectSuccessResult(view);
            const model = view.value.publication?.model;
            if (!model) {
                throw new Error("Expected the Формуляр to be rendered.");
            }

            expectSuccessResult(
                await saveConcessionPublicationDraftAction({
                    concessionPublicationId: row.concessionPublicationId,
                    answers: completeAnswers(model.schema, model.answers),
                }),
            );
        }

        const validation = await validateConcessionPublicationDraftAction({
            concessionPublicationId: row.concessionPublicationId,
        });
        expectSuccessResult(validation);
        expect(validation.value.passed).toBe(true);
    }

    return rows;
}

async function processScheduledSubmission(
    publicationFormId: string,
): Promise<void> {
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
}

function capturedStatusEvent(
    publicationFormId: string,
    status: PublicationFormStatus,
    previousStatus?: PublicationFormStatus,
): PublicationFormStatusChangedEvent {
    const event = capturedDomainEvents.find(
        (candidate) =>
            candidate.type === PublicationFormStatusChangedEvent.type &&
            candidate.payload.publicationFormId === publicationFormId &&
            candidate.payload.status === status &&
            (previousStatus === undefined ||
                candidate.payload.previousStatus === previousStatus),
    );
    if (!event) {
        throw new Error(`Expected a ${status} status-changed event.`);
    }

    return event as unknown as PublicationFormStatusChangedEvent;
}

async function formStatus(publicationFormId: string): Promise<string> {
    const form = await prisma.publicationForm.findUniqueOrThrow({
        where: { id: publicationFormId },
        select: { status: true },
    });

    return form.status;
}

async function latestSubmissionStatus(
    publicationFormId: string,
): Promise<string> {
    const submission = await prisma.publicationFormSubmission.findFirstOrThrow({
        where: { publicationFormId },
        orderBy: { attempt: "desc" },
        select: { status: true },
    });

    return submission.status;
}

// Submits the whole set, leaving both attempts scheduled for the worker.
async function scheduleAboveThresholdSet(label: string): Promise<{
    readonly concessionId: string;
    readonly lotForm: Annex4Row;
    readonly tedNotice: Annex4Row;
}> {
    const { concessionId } = await createAnnex4Concession({
        label,
        isAboveEuropeanThreshold: true,
    });
    const rows = await mintAndValidateSet(concessionId);
    const lotForm = requireRow(
        rows,
        ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot,
    );
    const tedNotice = requireRow(
        rows,
        ConcessionPublicationFormKey.TedAwardNotice,
    );

    const publishResult = await submitConcessionForPublicationAction({
        concessionId,
    });
    expectSuccessResult(publishResult);
    expect(publishResult.value.outcome).toBe("submitted");

    return { concessionId, lotForm, tedNotice };
}

// Submits the whole set and hands both attempts to the worker's handler: the
// Формуляр parks behind its TED companion, the TED notice goes to TED.
async function submitAboveThresholdSet(label: string): Promise<{
    readonly concessionId: string;
    readonly lotForm: Annex4Row;
    readonly tedNotice: Annex4Row;
    readonly tedExternalId: string;
}> {
    const { concessionId, lotForm, tedNotice } =
        await scheduleAboveThresholdSet(label);

    submitMock.mockResolvedValue(acceptedSubmitResponse());
    await processScheduledSubmission(lotForm.publicationFormId);
    await processScheduledSubmission(tedNotice.publicationFormId);
    const tedSubmission = await prisma.publicationFormSubmission.findFirst({
        where: { publicationFormId: tedNotice.publicationFormId },
        orderBy: { attempt: "desc" },
    });

    return {
        concessionId,
        lotForm,
        tedNotice,
        tedExternalId: expectSubmittedExternalId(tedSubmission),
    };
}

beforeEach(() => {
    validateMock.mockReset();
    submitMock.mockReset();
    noticeStatusMock.mockReset();
    validateMock.mockResolvedValue(passingSvrlBody());
});

describe("a ЗК concession under Приложение № 4 below the threshold", {
    timeout: 240_000,
}, () => {
    describe("success", () => {
        it("mints its Формуляр alone, финализира it at submit and opens the lot", async () => {
            // Arrange
            const { concessionId } = await createAnnex4Concession({
                label: "AnnexBelow",
                isAboveEuropeanThreshold: false,
            });
            const rows = await mintAndValidateSet(concessionId);
            expect(rows.map((row) => row.formKey)).toEqual([
                ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot,
            ]);
            const [lotForm] = rows;
            if (!lotForm) {
                throw new Error("Expected the Формуляр row.");
            }

            // Act
            expectSuccessResult(
                await submitConcessionForPublicationAction({ concessionId }),
            );
            await processScheduledSubmission(lotForm.publicationFormId);
            const publishedEvent = capturedStatusEvent(
                lotForm.publicationFormId,
                PublicationFormStatus.Published,
            );
            await PublicationFormStatusChangedSyncConcessionPublication.handle(
                publishedEvent,
            );
            await PublicationFormPublishedOpenConcession.handle(publishedEvent);

            // Assert
            expect(await formStatus(lotForm.publicationFormId)).toBe(
                PublicationFormStatus.Published,
            );
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(ConcessionStatus.Open);
            expect(concession?.publicationNumber).toMatch(
                belowThresholdLotIdPattern,
            );
        });
    });

    describe("failure", () => {
        it("returns a notReadyToPublish checklist naming the subject while none is chosen", async () => {
            // Arrange
            const { concessionId } = await createAnnex4Concession({
                label: "AnnexNoSubject",
                isAboveEuropeanThreshold: false,
                withSubject: false,
            });
            expectSuccessResult(
                await createConcessionPublicationAction({ concessionId }),
            );

            // Act
            const result = await submitConcessionForPublicationAction({
                concessionId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.outcome).toBe("notReadyToPublish");
            if (result.value.outcome === "notReadyToPublish") {
                expectFailureResult(result.value.validation.concession, {
                    kind: failureKind.validation,
                    issuePaths: [["concessionSubjectType"]],
                });
            }
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(ConcessionStatus.Draft);
        });
    });
});

describe("a ЗК concession under Приложение № 4 above the threshold", {
    timeout: 240_000,
}, () => {
    describe("success", () => {
        it("mints its Формуляр and the TED award notice together, once", async () => {
            // Arrange
            const { concessionId } = await createAnnex4Concession({
                label: "AnnexAboveMint",
                isAboveEuropeanThreshold: true,
            });

            // Act
            const first = await createConcessionPublicationAction({
                concessionId,
            });
            const second = await createConcessionPublicationAction({
                concessionId,
            });

            // Assert
            expectSuccessResult(first);
            expectSuccessResult(second);
            expect(second.value.concessionPublicationId).toBe(
                first.value.concessionPublicationId,
            );
            const rows = await findAwardRows(concessionId);
            expect(rows.map((row) => row.formKey)).toEqual([
                ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot,
                ConcessionPublicationFormKey.TedAwardNotice,
            ]);
            expect(first.value.concessionPublicationId).toBe(
                rows[0]?.concessionPublicationId,
            );
        });

        it("holds the Формуляр while TED decides, then opens the lot dated by TED's publication", async () => {
            // Arrange
            const { concessionId, lotForm, tedNotice, tedExternalId } =
                await submitAboveThresholdSet("AnnexAbovePublish");
            expect(await formStatus(lotForm.publicationFormId)).toBe(
                PublicationFormStatus.Submitted,
            );
            expect(
                (await concessionRepository.findById(concessionId))?.status,
            ).toBe(ConcessionStatus.PendingPublication);

            // Act — TED publishes, and the worker runs the reactions: the open
            // waits for the Формуляр, the held Формуляр is confirmed, and its
            // own published event opens the lot.
            mockNoticeStatusFor(
                tedExternalId,
                noticeStatusResponse(
                    "PUBLISHED",
                    "00654321-2026",
                    tedPublicationDate,
                ),
            );
            await publicationFormService.checkPendingPublications([
                tedNotice.publicationFormId,
            ]);
            const tedPublished = capturedStatusEvent(
                tedNotice.publicationFormId,
                PublicationFormStatus.Published,
            );
            await PublicationFormPublishedOpenConcession.handle(tedPublished);
            expect(
                (await concessionRepository.findById(concessionId))?.status,
            ).toBe(ConcessionStatus.PendingPublication);
            await PublicationFormPublishedConfirmHeldCompanionForms.handle(
                tedPublished,
            );
            const lotFormPublished = capturedStatusEvent(
                lotForm.publicationFormId,
                PublicationFormStatus.Published,
            );
            await PublicationFormPublishedOpenConcession.handle(
                lotFormPublished,
            );
            await PublicationFormPublishedOpenConcession.handle(tedPublished);

            // Assert
            expect(await formStatus(lotForm.publicationFormId)).toBe(
                PublicationFormStatus.Published,
            );
            expect(lotFormPublished.payload.publishedAt).toBe(
                tedPublished.payload.publishedAt,
            );
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(ConcessionStatus.Open);
            expect(concession?.publicationNumber).toMatch(
                aboveThresholdLotIdPattern,
            );
        });

        it("gives both forms back editable and returns the concession to Draft when TED refuses the notice", async () => {
            // Arrange
            const { concessionId, lotForm, tedNotice, tedExternalId } =
                await submitAboveThresholdSet("AnnexAboveFailed");

            // Act
            mockNoticeStatusFor(tedExternalId, noticeStatusResponse("STOPPED"));
            await publicationFormService.checkPendingPublications([
                tedNotice.publicationFormId,
            ]);
            await PublicationFormFailedReturnConcessionToDraft.handle(
                capturedStatusEvent(
                    tedNotice.publicationFormId,
                    PublicationFormStatus.ReadyToSubmit,
                    PublicationFormStatus.Submitted,
                ),
            );

            // Assert
            expect(await formStatus(lotForm.publicationFormId)).toBe(
                PublicationFormStatus.ReadyToSubmit,
            );
            expect(
                await latestSubmissionStatus(lotForm.publicationFormId),
            ).toBe("withdrawn");
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(ConcessionStatus.Draft);
            const logEntry =
                await applicationLogTestingRepository.findByOperationAndContextValue(
                    {
                        operationType:
                            applicationLogOperationType.withdrawHeldConcessionPublications,
                        contextKey: "concessionId",
                        contextValue: concessionId,
                    },
                );
            expect(logEntry?.context).toMatchObject({
                failedConcessionPublicationId:
                    tedNotice.concessionPublicationId,
                withdrawnConcessionPublicationIds: [
                    lotForm.concessionPublicationId,
                ],
            });
        });

        it("gives the held Формуляр back and returns the concession to Draft when TED refuses the hand-over", async () => {
            // Arrange
            const { concessionId, lotForm, tedNotice } =
                await scheduleAboveThresholdSet("AnnexAboveRefusedAfterHold");
            await processScheduledSubmission(lotForm.publicationFormId);
            expect(await formStatus(lotForm.publicationFormId)).toBe(
                PublicationFormStatus.Submitted,
            );
            submitMock.mockResolvedValue(rejectedSubmitResponse());

            // Act
            await processScheduledSubmission(tedNotice.publicationFormId);

            // Assert
            expect(await formStatus(tedNotice.publicationFormId)).toBe(
                PublicationFormStatus.ReadyToSubmit,
            );
            expect(await formStatus(lotForm.publicationFormId)).toBe(
                PublicationFormStatus.ReadyToSubmit,
            );
            expect(
                await latestSubmissionStatus(lotForm.publicationFormId),
            ).toBe("withdrawn");
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(ConcessionStatus.Draft);
        });

        it("gives the Формуляр back when its submission is processed after TED already refused the hand-over", async () => {
            // Arrange
            const { concessionId, lotForm, tedNotice } =
                await scheduleAboveThresholdSet("AnnexAboveRefusedBeforeHold");
            submitMock.mockResolvedValue(rejectedSubmitResponse());
            await processScheduledSubmission(tedNotice.publicationFormId);
            expect(await formStatus(tedNotice.publicationFormId)).toBe(
                PublicationFormStatus.ReadyToSubmit,
            );

            // Act
            await processScheduledSubmission(lotForm.publicationFormId);

            // Assert
            expect(await formStatus(lotForm.publicationFormId)).toBe(
                PublicationFormStatus.ReadyToSubmit,
            );
            expect(
                await latestSubmissionStatus(lotForm.publicationFormId),
            ).toBe("withdrawn");
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(ConcessionStatus.Draft);
        });
    });
});
