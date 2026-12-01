import { beforeEach, describe, expect, it } from "vitest";

import {
    applicationLogModuleType,
    applicationLogOperationType,
} from "@/building-blocks/application-log";
import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { ConcessionOrigin } from "@/building-blocks/domain/concession-origin";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import { prisma } from "@/building-blocks/infrastructure/database";
import {
    PublicationFormStatus,
    PublicationFormStatusChangedEvent,
    PublicationFormSubmittedEvent,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import { ProcedureCompletedEvent } from "@/modules/procedures/contract";
import {
    expectFailureResult,
    expectSubmittedExternalId,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { applicationLogTestingRepository } from "@/tests/integration/application-log-testing-repository";
import {
    closeCompletedProcedureBatch,
    createCompletedProcedure,
} from "@/tests/integration/completed-procedure-initial-data-factory";
import { capturedDomainEvents } from "@/tests/integration/context";
import { withExclusiveSequenceCounters } from "@/tests/integration/sequence-counter-lock";
import { createConcedent } from "@/tests/integration/shared-initial-data-factory";
import {
    acceptedSubmitResponse,
    failingSvrlBody,
    mockNoticeStatusFor,
    noticeStatusMock,
    noticeStatusResponse,
    passingSvrlBody,
    submitMock,
    validateMock,
} from "@/tests/integration/ted-enotice-client-test-double";
import { signInAsSeededSystemAdministrator } from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { concessionsDomainEventHandlers } from "../../../../domain-event-handlers";
import {
    attachRequiredConcessionDocuments,
    buildAuthorEnteredPublishRequirements,
    buildConcessionBasicDataInput,
    readConcession,
} from "../../../../tests/integration/concession-initial-data-factory";
import { createConcessionPublicationAction } from "../../../concession-publication/application/create-concession-publication/create-concession-publication.action";
import { PublicationFormFailedReturnConcessionToDraft } from "../../../concession-publication/application/domain-event-handlers/publication-form-failed-return-concession-to-draft";
import { PublicationFormPublishedOpenConcession } from "../../../concession-publication/application/domain-event-handlers/publication-form-published-open-concession";
import { PublicationFormStatusChangedSyncConcessionPublication } from "../../../concession-publication/application/domain-event-handlers/publication-form-status-changed-sync-concession-publication";
import { PublicationFormSubmittedSubmitToTed } from "../../../concession-publication/application/domain-event-handlers/publication-form-submitted-submit-to-ted";
import { validateConcessionPublicationDraftAction } from "../../../concession-publication/application/validate-concession-publication-draft/validate-concession-publication-draft.action";
import { CreateConcessionFromProcedure } from "../../application/domain-event-handlers/create-concession-from-procedure";
import { openConcession } from "../../application/open-concession/open-concession";
import { submitConcessionForPublicationAction } from "../../application/submit-concession-for-publication/submit-concession-for-publication.action";
import { updateConcessionBasicDataAction } from "../../application/update-concession-basic-data/update-concession-basic-data.action";
import { ConcessionStatus } from "../../domain/concession-status";
import { concessionRepository } from "../../infrastructure/concession-repository";

// The counter row openConcession draws Lot ID sequence values from, restated
// here so the redelivery spec can assert the row is untouched.
const concessionLotSequenceName = "concession";

// A ЗК concession only exists as the product of a completed procedure, so the
// fixture drives the real procedure flow and then the real handler that mints
// the concession from it. Above the European threshold, which is what routes the
// notice to the TED can-32 award form.
async function createPublishableConcession({
    attachDocuments = true,
    fillContract = true,
    closesProcedureBatch = true,
}: {
    readonly attachDocuments?: boolean;
    readonly fillContract?: boolean;
    readonly closesProcedureBatch?: boolean;
} = {}): Promise<{
    procedureId: string;
    concessionId: string;
    concessionPublicationId: string;
    publicationFormId: string;
}> {
    const procedure = await createCompletedProcedure({
        namePrefix: "PublishConc",
        isAboveEuropeanThreshold: true,
    });

    if (closesProcedureBatch) {
        await closeCompletedProcedureBatch(procedure.procedureId);
    }

    await CreateConcessionFromProcedure.handle(
        ProcedureCompletedEvent.create({ procedureId: procedure.procedureId }),
    );

    const concession = await concessionRepository.findByProcedureId(
        procedure.procedureId,
    );
    if (!concession) {
        throw new Error(
            "Expected the completed procedure to mint a concession.",
        );
    }

    // The procedure seeds every field but the two contract dates and the two
    // facts it has no answer for, all of which the publish gate requires.
    if (fillContract) {
        expectSuccessResult(
            await updateConcessionBasicDataAction(
                buildConcessionBasicDataInput(concession, {
                    ...buildAuthorEnteredPublishRequirements(),
                    contractSignedOn: new Date("2026-07-01T00:00:00.000Z"),
                    contractStartsOn: new Date("2026-08-01T00:00:00.000Z"),
                }),
            ),
        );
    }

    if (attachDocuments) {
        await attachRequiredConcessionDocuments({
            concessionId: concession.id,
            law: ConcessionLaw.Zk,
        });
    }

    const createPublicationResult = await createConcessionPublicationAction({
        concessionId: concession.id,
    });
    expectSuccessResult(createPublicationResult);
    const { concessionPublicationId } = createPublicationResult.value;

    const link = await prisma.concessionPublication.findUniqueOrThrow({
        where: { id: concessionPublicationId },
        select: { publicationFormId: true },
    });

    return {
        procedureId: procedure.procedureId,
        concessionId: concession.id,
        concessionPublicationId,
        publicationFormId: link.publicationFormId,
    };
}

async function promoteFormToReadyToSubmit(
    concessionPublicationId: string,
): Promise<void> {
    validateMock.mockResolvedValue(passingSvrlBody());
    const result = await validateConcessionPublicationDraftAction({
        concessionPublicationId,
    });
    expectSuccessResult(result);
    expect(result.value.passed).toBe(true);
}

// Drives a concession through the full publish flow and the TED hand-over, so a
// submission genuinely awaits TED's publication decision while the concession is
// pending publication.
async function publishConcessionToTed(): Promise<{
    concessionId: string;
    publicationFormId: string;
    tedSubmissionId: string;
}> {
    const { concessionId, concessionPublicationId, publicationFormId } =
        await createPublishableConcession();
    await promoteFormToReadyToSubmit(concessionPublicationId);

    submitMock.mockResolvedValue(acceptedSubmitResponse());
    const publishResult = await submitConcessionForPublicationAction({
        concessionId,
    });
    expectSuccessResult(publishResult);
    if (publishResult.value.outcome !== "submitted") {
        throw new Error("Expected the publish to schedule a submission.");
    }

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
            publicationFormId: String(submittedEvent.payload.publicationFormId),
            submissionId: String(submittedEvent.payload.submissionId),
        }),
    );

    const submission = await findLatestSubmission(publicationFormId);

    return {
        concessionId,
        publicationFormId,
        tedSubmissionId: expectSubmittedExternalId(submission),
    };
}

function findLatestSubmission(publicationFormId: string) {
    return prisma.publicationFormSubmission.findFirst({
        where: { publicationFormId },
        orderBy: { attempt: "desc" },
    });
}

// A publish run emits more than one event per destination status — the
// validation checkpoint and a reopening after a refused notice both land on
// ReadyToSubmit — so the transition, not the destination alone, identifies the
// event a test means to hand to a handler.
function capturedStatusChangedEvent(
    publicationFormId: string,
    previousStatus: PublicationFormStatus,
    status: PublicationFormStatus,
): PublicationFormStatusChangedEvent {
    const event = capturedDomainEvents.find(
        (candidate) =>
            candidate.type === PublicationFormStatusChangedEvent.type &&
            candidate.payload.publicationFormId === publicationFormId &&
            candidate.payload.previousStatus === previousStatus &&
            candidate.payload.status === status,
    );
    if (!event) {
        throw new Error(
            `Expected a ${previousStatus} to ${status} status-changed event.`,
        );
    }

    return event as unknown as PublicationFormStatusChangedEvent;
}

beforeEach(() => {
    validateMock.mockReset();
    submitMock.mockReset();
    noticeStatusMock.mockReset();
});

describe("submitConcessionForPublicationAction", { timeout: 240_000 }, () => {
    describe("success", () => {
        it("publishes a fully prepared concession and moves it to pending publication", async () => {
            // Arrange
            const { concessionId, concessionPublicationId, publicationFormId } =
                await createPublishableConcession();
            await promoteFormToReadyToSubmit(concessionPublicationId);
            validateMock.mockClear();
            submitMock.mockResolvedValue(acceptedSubmitResponse());

            // Act
            const result = await submitConcessionForPublicationAction({
                concessionId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.outcome).toBe("submitted");
            if (result.value.outcome !== "submitted") {
                throw new Error(
                    "Expected the publish to schedule a submission.",
                );
            }
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(
                ConcessionStatus.PendingPublication,
            );
            const form = await prisma.publicationForm.findUnique({
                where: { id: publicationFormId },
            });
            expect(form?.status).toBe("submitting");
            const link = await prisma.concessionPublication.findUnique({
                where: { id: concessionPublicationId },
            });
            expect(link?.status).toBe("submitting");
            const submission = await findLatestSubmission(publicationFormId);
            expect(submission?.status).toBe("submitting");
            // The ReadyToSubmit checkpoint is reused, so the publish does not
            // revalidate against TED.
            expect(validateMock).not.toHaveBeenCalled();
            const logEntry =
                await applicationLogTestingRepository.findByOperationAndContextValue(
                    {
                        operationType:
                            applicationLogOperationType.submitConcessionForPublication,
                        contextKey: "concessionId",
                        contextValue: concessionId,
                    },
                );
            expect(logEntry?.moduleType).toBe(
                applicationLogModuleType.concession,
            );
            expect(logEntry?.context).toEqual({
                concessionId,
                origin: ConcessionOrigin.Procedure,
                submissionId: result.value.submissionId,
            });
        });

        it("refuses a never-certified notice without calling TED", async () => {
            // Arrange
            const { concessionId } = await createPublishableConcession();

            // Act
            const result = await submitConcessionForPublicationAction({
                concessionId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.outcome).toBe("notReadyToPublish");
            if (result.value.outcome === "notReadyToPublish") {
                const { validation } = result.value;
                expect(validation.isValid).toBe(false);
                expectSuccessResult(validation.concession);
                expectSuccessResult(validation.documents);
                expectSuccessResult(validation.publicationForm);
                expectFailureResult(
                    validation.publicationForm.value.readyToSubmit,
                    { kind: failureKind.state },
                );
            }
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(ConcessionStatus.Draft);
            expect(validateMock).not.toHaveBeenCalled();
            expect(submitMock).not.toHaveBeenCalled();
        });

        it("refuses a concession whose required documents are missing", async () => {
            // Arrange
            const { concessionId, concessionPublicationId } =
                await createPublishableConcession({ attachDocuments: false });
            await promoteFormToReadyToSubmit(concessionPublicationId);
            validateMock.mockClear();

            // Act
            const result = await submitConcessionForPublicationAction({
                concessionId,
            });

            // Assert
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
            expect(submitMock).not.toHaveBeenCalled();
        });

        it("refuses a concession whose contract is not filled in", async () => {
            // Arrange
            const { concessionId, concessionPublicationId } =
                await createPublishableConcession({ fillContract: false });
            await promoteFormToReadyToSubmit(concessionPublicationId);
            validateMock.mockClear();

            // Act
            const result = await submitConcessionForPublicationAction({
                concessionId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.outcome).toBe("notReadyToPublish");
            if (result.value.outcome === "notReadyToPublish") {
                const { validation } = result.value;
                expect(validation.isValid).toBe(false);
                expectFailureResult(validation.concession, {
                    kind: failureKind.validation,
                });
            }
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(ConcessionStatus.Draft);
            expect(submitMock).not.toHaveBeenCalled();
        });

        it("refuses a concession whose procedure batch is still open", async () => {
            // Arrange
            const { concessionId, concessionPublicationId } =
                await createPublishableConcession({
                    closesProcedureBatch: false,
                });
            await promoteFormToReadyToSubmit(concessionPublicationId);
            validateMock.mockClear();

            // Act
            const result = await submitConcessionForPublicationAction({
                concessionId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.outcome).toBe("procedureBatchNotClosed");
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(ConcessionStatus.Draft);
            expect(submitMock).not.toHaveBeenCalled();
        });

        it("reports an incomplete checklist ahead of an open procedure batch", async () => {
            // Arrange
            const { concessionId, concessionPublicationId } =
                await createPublishableConcession({
                    attachDocuments: false,
                    closesProcedureBatch: false,
                });
            await promoteFormToReadyToSubmit(concessionPublicationId);
            validateMock.mockClear();

            // Act
            const result = await submitConcessionForPublicationAction({
                concessionId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.outcome).toBe("notReadyToPublish");
            expect(submitMock).not.toHaveBeenCalled();
        });

        it("publishes a concession whose procedure is in no batch", async () => {
            // Arrange
            const { procedureId, concessionId, concessionPublicationId } =
                await createPublishableConcession({
                    closesProcedureBatch: false,
                });
            await prisma.procedure.update({
                where: { id: procedureId },
                data: { batchId: null },
            });
            await promoteFormToReadyToSubmit(concessionPublicationId);
            submitMock.mockResolvedValue(acceptedSubmitResponse());

            // Act
            const result = await submitConcessionForPublicationAction({
                concessionId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.outcome).toBe("submitted");
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(
                ConcessionStatus.PendingPublication,
            );
        });

        // A refused notice schedules nothing, so no event will ever arrive to
        // move the concession on: it must stay publishable rather than strand in
        // PendingPublication. Reaching this outcome needs a certified form whose
        // bound values then drifted — changing the contract value voids the
        // checkpoint, so the publish revalidates against TED instead of reusing
        // it, and that revalidation is what refuses the notice.
        it("leaves the concession in draft when TED's validation refuses a drifted notice", async () => {
            // Arrange
            const { concessionId, concessionPublicationId } =
                await createPublishableConcession();
            await promoteFormToReadyToSubmit(concessionPublicationId);
            const certified = await readConcession(concessionId);
            expectSuccessResult(
                await updateConcessionBasicDataAction(
                    buildConcessionBasicDataInput(certified, {
                        contractValueEur:
                            (certified.contractValueEur ?? 0) + 1000,
                    }),
                ),
            );
            validateMock.mockResolvedValue(failingSvrlBody());

            // Act
            const result = await submitConcessionForPublicationAction({
                concessionId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.outcome).toBe("validationFailed");
            if (result.value.outcome === "validationFailed") {
                expect(result.value.validationReport.passed).toBe(false);
            }
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(ConcessionStatus.Draft);
            expect(submitMock).not.toHaveBeenCalled();
            // A refused notice never left the registry, so nothing is logged.
            expect(
                await applicationLogTestingRepository.findByOperationAndContextValue(
                    {
                        operationType:
                            applicationLogOperationType.submitConcessionForPublication,
                        contextKey: "concessionId",
                        contextValue: concessionId,
                    },
                ),
            ).toBeNull();
        });
    });

    describe("failure", () => {
        it("rejects a publish for a concession that is already pending publication", async () => {
            // Arrange
            const { concessionId, concessionPublicationId } =
                await createPublishableConcession();
            await promoteFormToReadyToSubmit(concessionPublicationId);
            submitMock.mockResolvedValue(acceptedSubmitResponse());
            expectSuccessResult(
                await submitConcessionForPublicationAction({ concessionId }),
            );

            // Act
            const result = await submitConcessionForPublicationAction({
                concessionId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(
                ConcessionStatus.PendingPublication,
            );
        });

        it("rejects an unknown concession", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();

            // Act
            const result = await submitConcessionForPublicationAction({
                concessionId: createUuid(),
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("rejects a publish by an officer of another organization", async () => {
            // Arrange
            const { concessionId } = await createPublishableConcession();
            await createConcedent({
                organizationName: uniqueName("Foreign Municipality"),
                concedentName: uniqueName("Foreign Concessions Concedent"),
                roles: [
                    authorizationRoleNames.organizationAdministrator,
                    authorizationRoleNames.organizationOfficer,
                ],
                signInAsConcedent: true,
            });

            // Act + Assert
            await expect(
                submitConcessionForPublicationAction({ concessionId }),
            ).rejects.toThrow();
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(ConcessionStatus.Draft);
        });
    });
});

describe("PublicationFormPublishedOpenConcession", { timeout: 240_000 }, () => {
    describe("success", () => {
        it("stamps the official Lot ID and the notice identity when TED publishes the notice", async () => {
            // Arrange — a municipal (grantor 2), services (2),
            // above-threshold (8) concession yields the "2228" prefix; TED
            // reports 11.07.2026.
            const { concessionId, publicationFormId, tedSubmissionId } =
                await publishConcessionToTed();
            mockNoticeStatusFor(
                tedSubmissionId,
                noticeStatusResponse(
                    "PUBLISHED",
                    "00223458-2026",
                    "2026-07-11",
                ),
            );
            await publicationFormService.checkPendingPublications([
                publicationFormId,
            ]);
            const publishedEvent = capturedStatusChangedEvent(
                publicationFormId,
                PublicationFormStatus.Submitted,
                PublicationFormStatus.Published,
            );

            // Act
            await PublicationFormPublishedOpenConcession.handle(publishedEvent);

            // Assert — the sequence is registry-wide, so match the format
            // rather than a fixed number.
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(ConcessionStatus.Open);
            expect(concession?.publicationNumber).toMatch(
                /^2228-\d+\/11\.07\.2026$/,
            );
            const link = await prisma.concessionPublication.findFirst({
                where: { publicationFormId },
            });
            expect(link?.publicationNumber).toBe("00223458-2026");
            expect(link?.noticeIdentifier).not.toBeNull();
        });

        // The queue can deliver the same event twice. A second delivery must
        // not mint a second Lot ID, and must not consume a sequence value
        // either: a burnt value is a permanent gap in the register's
        // numbering.
        it("allocates no second sequence value when the publication event is redelivered", async () => {
            // Arrange
            const { concessionId, publicationFormId, tedSubmissionId } =
                await publishConcessionToTed();
            mockNoticeStatusFor(
                tedSubmissionId,
                noticeStatusResponse(
                    "PUBLISHED",
                    "00223459-2026",
                    "2026-07-11",
                ),
            );
            await publicationFormService.checkPendingPublications([
                publicationFormId,
            ]);
            const publishedEvent = capturedStatusChangedEvent(
                publicationFormId,
                PublicationFormStatus.Submitted,
                PublicationFormStatus.Published,
            );
            await PublicationFormPublishedOpenConcession.handle(publishedEvent);
            const afterFirst =
                await concessionRepository.findById(concessionId);
            await withExclusiveSequenceCounters(async () => {
                const sequenceAfterFirst =
                    await prisma.publicationNumberSequence.findUnique({
                        where: { name: concessionLotSequenceName },
                    });

                // Act
                await PublicationFormPublishedOpenConcession.handle(
                    publishedEvent,
                );

                // Assert
                const afterSecond =
                    await concessionRepository.findById(concessionId);
                expect(afterSecond?.publicationNumber).toBe(
                    afterFirst?.publicationNumber,
                );
                expect(afterSecond?.status).toBe(ConcessionStatus.Open);
                const sequenceAfterSecond =
                    await prisma.publicationNumberSequence.findUnique({
                        where: { name: concessionLotSequenceName },
                    });
                expect(sequenceAfterSecond?.value).toBe(
                    sequenceAfterFirst?.value,
                );
            });
        });
    });
});

describe("openConcession", { timeout: 240_000 }, () => {
    describe("success", () => {
        // Two workers can pick up the same publication event at once. The Lot
        // ID must be minted once and only one sequence value spent: a value no
        // concession carries is a permanent gap in the register's numbering.
        it("mints one Lot ID from one sequence value when two openings run concurrently", async () => {
            // Arrange
            const { concessionId } = await publishConcessionToTed();
            const publishedAt = new Date("2026-07-11T00:00:00.000Z");
            await withExclusiveSequenceCounters(async () => {
                const sequenceBefore =
                    await prisma.publicationNumberSequence.findUnique({
                        where: { name: concessionLotSequenceName },
                    });

                // Act
                const [firstResult, secondResult] = await Promise.all([
                    openConcession(concessionId, publishedAt),
                    openConcession(concessionId, publishedAt),
                ]);

                // Assert
                expectSuccessResult(firstResult);
                expectSuccessResult(secondResult);
                const concession =
                    await concessionRepository.findById(concessionId);
                expect(concession?.status).toBe(ConcessionStatus.Open);
                expect(concession?.publicationNumber).toMatch(
                    /^2228-\d+\/11\.07\.2026$/,
                );
                const sequenceAfter =
                    await prisma.publicationNumberSequence.findUnique({
                        where: { name: concessionLotSequenceName },
                    });
                expect(sequenceAfter?.value).toBe(
                    (sequenceBefore?.value ?? 0) + 1,
                );
            });
        });
    });

    describe("failure", () => {
        // A refused open must not spend a sequence value either. Called with no
        // ambient transaction, so the rollback under test is openConcession's
        // own rather than the worker's per-handler one.
        it("allocates no sequence value when the concession is no longer awaiting publication", async () => {
            // Arrange — a failed attempt has already returned the concession to
            // Draft, which is the state a late publication event finds.
            const { concessionId } = await createPublishableConcession();
            await withExclusiveSequenceCounters(async () => {
                const sequenceBefore =
                    await prisma.publicationNumberSequence.findUnique({
                        where: { name: concessionLotSequenceName },
                    });

                // Act
                const result = await openConcession(
                    concessionId,
                    new Date("2026-07-11T00:00:00.000Z"),
                );

                // Assert
                expectFailureResult(result, { kind: failureKind.state });
                const concession =
                    await concessionRepository.findById(concessionId);
                expect(concession?.status).toBe(ConcessionStatus.Draft);
                expect(concession?.publicationNumber).toBeNull();
                const sequenceAfter =
                    await prisma.publicationNumberSequence.findUnique({
                        where: { name: concessionLotSequenceName },
                    });
                expect(sequenceAfter?.value ?? null).toBe(
                    sequenceBefore?.value ?? null,
                );
            });
        });
    });
});

describe("PublicationFormFailedReturnConcessionToDraft", {
    timeout: 240_000,
}, () => {
    describe("success", () => {
        it("returns the pending concession to draft when TED's validation refused the notice", async () => {
            // Arrange
            const { concessionId, publicationFormId, tedSubmissionId } =
                await publishConcessionToTed();
            mockNoticeStatusFor(
                tedSubmissionId,
                noticeStatusResponse("VALIDATION_FAILED"),
            );
            await publicationFormService.checkPendingPublications([
                publicationFormId,
            ]);
            const failedEvent = capturedStatusChangedEvent(
                publicationFormId,
                PublicationFormStatus.Submitted,
                PublicationFormStatus.PublicationFailed,
            );

            // Act
            await PublicationFormFailedReturnConcessionToDraft.handle(
                failedEvent,
            );

            // Assert
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(ConcessionStatus.Draft);
        });

        it("returns the pending concession to draft when TED stopped the notice", async () => {
            // Arrange
            const { concessionId, publicationFormId, tedSubmissionId } =
                await publishConcessionToTed();
            mockNoticeStatusFor(
                tedSubmissionId,
                noticeStatusResponse("STOPPED"),
            );
            await publicationFormService.checkPendingPublications([
                publicationFormId,
            ]);
            const reopenedEvent = capturedStatusChangedEvent(
                publicationFormId,
                PublicationFormStatus.Submitted,
                PublicationFormStatus.ReadyToSubmit,
            );

            // Act
            await PublicationFormFailedReturnConcessionToDraft.handle(
                reopenedEvent,
            );

            // Assert
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(ConcessionStatus.Draft);
        });

        // The checkpoint event is queued before the publish and can be
        // handled after it, which must not undo the publish.
        it("keeps the pending concession when the ready-to-submit checkpoint is handled after the notice was published", async () => {
            // Arrange
            const { concessionId, publicationFormId } =
                await publishConcessionToTed();
            const promotedEvent = capturedStatusChangedEvent(
                publicationFormId,
                PublicationFormStatus.Draft,
                PublicationFormStatus.ReadyToSubmit,
            );

            // Act
            await PublicationFormFailedReturnConcessionToDraft.handle(
                promotedEvent,
            );

            // Assert
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(
                ConcessionStatus.PendingPublication,
            );
        });
    });
});

describe("concessionsDomainEventHandlers", () => {
    describe("success", () => {
        it.each([
            {
                handler: PublicationFormStatusChangedSyncConcessionPublication,
                eventType: PublicationFormStatusChangedEvent.type,
            },
            {
                handler: PublicationFormPublishedOpenConcession,
                eventType: PublicationFormStatusChangedEvent.type,
            },
            {
                handler: PublicationFormFailedReturnConcessionToDraft,
                eventType: PublicationFormStatusChangedEvent.type,
            },
            {
                handler: PublicationFormSubmittedSubmitToTed,
                eventType: PublicationFormSubmittedEvent.type,
            },
        ])(
            "registers $handler.name for its event",
            ({ handler, eventType }) => {
                // Act
                const registered = concessionsDomainEventHandlers.find(
                    (candidate) => candidate.name === handler.name,
                );

                // Assert
                expect(registered).toBe(handler);
                expect(registered?.eventType).toBe(eventType);
            },
        );
    });
});
