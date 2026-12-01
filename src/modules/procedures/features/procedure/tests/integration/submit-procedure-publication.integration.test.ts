import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import { PublicationFormSubmittedEvent } from "@/building-blocks/publication-forms-shared";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { capturedDomainEvents } from "@/tests/integration/context";
import {
    createConcedent,
    fillConcedentContactDetails,
} from "@/tests/integration/shared-initial-data-factory";
import {
    failingSvrlBody,
    passingSvrlBody,
    submitMock,
    validateMock,
} from "@/tests/integration/ted-enotice-client-test-double";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { createProcedurePublicationAction } from "../../../procedure-publication";
import { PublicationFormSubmittedSubmitToTed } from "../../../procedure-publication/application/domain-event-handlers/publication-form-submitted-submit-to-ted";
import { submitProcedurePublicationAction } from "../../../procedure-publication/application/submit-procedure-publication/submit-procedure-publication.action";
import { procedurePublicationRepository } from "../../../procedure-publication/infrastructure/procedure-publication-repository";
import { createProcedureAction } from "../../application/create-procedure/create-procedure.action";
import { updateDraftBasicDataAction } from "../../application/update-draft-basic-data/update-draft-basic-data.action";
import { answerStandardRegimeSubject } from "./procedure-initial-data-factory";
import { procedureTestingRepository } from "./procedure-testing-repository";

async function createSubmittablePublication(): Promise<{
    procedureId: string;
    procedurePublicationId: string;
    submitterEmail: string;
}> {
    const { concedentId, invitationEmail } = await createConcedent({
        organizationName: uniqueName("Submit Municipality"),
        concedentName: uniqueName("Submit Roads Concedent"),
        roles: [
            authorizationRoleNames.organizationAdministrator,
            authorizationRoleNames.organizationOfficer,
        ],
        signInAsConcedent: true,
    });
    await fillConcedentContactDetails(concedentId);

    const createProcedureResult = await createProcedureAction({
        concessionName: uniqueName("Submit Concession"),
        isAboveEuropeanThreshold: true,
        jointConcedentOrganizationIds: [],
    });
    expectSuccessResult(createProcedureResult);
    const { procedureId } = createProcedureResult.value;

    await answerStandardRegimeSubject(procedureId);
    const createPublicationResult = await createProcedurePublicationAction({
        procedureId,
    });
    expectSuccessResult(createPublicationResult);

    return {
        procedureId,
        procedurePublicationId:
            createPublicationResult.value.procedurePublicationId,
        submitterEmail: invitationEmail,
    };
}

function capturedSubmittedEvents() {
    return capturedDomainEvents.filter(
        (event) => event.type === PublicationFormSubmittedEvent.type,
    );
}

beforeEach(() => {
    validateMock.mockReset();
    submitMock.mockReset();
});

describe("submitProcedurePublicationAction", () => {
    describe("success", () => {
        it("creates a submission and dispatches PublicationFormSubmittedEvent when validation passes", async () => {
            // Arrange
            const { procedureId, procedurePublicationId, submitterEmail } =
                await createSubmittablePublication();
            validateMock.mockResolvedValue(passingSvrlBody());

            // Act
            const result = await submitProcedurePublicationAction({
                procedurePublicationId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.outcome).toBe("submitted");
            const form =
                await procedureTestingRepository.findLinkedPublicationForm(
                    procedureId,
                );
            expect(form?.status).toBe("submitting");
            const link =
                await procedureTestingRepository.findProcedurePublication(
                    procedureId,
                );
            expect(link?.status).toBe("submitting");
            const submission =
                await procedureTestingRepository.findLatestSubmission(
                    form?.id ?? "",
                );
            expect(submission?.status).toBe("submitting");
            expect(submission?.noticeAuthorEmail).toBe(submitterEmail);
            expect(submission?.serializedOutput).toContain("notice-id");
            const submittedEvents = capturedSubmittedEvents();
            expect(submittedEvents).toHaveLength(1);
            expect(submittedEvents[0]?.payload).toEqual({
                publicationFormId: form?.id,
                submissionId: submission?.id,
            });
        });

        it("returns the validation report without creating a submission when validation fails", async () => {
            // Arrange
            const { procedureId, procedurePublicationId } =
                await createSubmittablePublication();
            validateMock.mockResolvedValue(failingSvrlBody());

            // Act
            const result = await submitProcedurePublicationAction({
                procedurePublicationId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.outcome).toBe("validationFailed");
            if (result.value.outcome === "validationFailed") {
                expect(result.value.validationReport.passed).toBe(false);
                expect(
                    result.value.validationReport.issues.length,
                ).toBeGreaterThan(0);
            }
            const form =
                await procedureTestingRepository.findLinkedPublicationForm(
                    procedureId,
                );
            expect(form?.status).toBe("draft");
            const submission =
                await procedureTestingRepository.findLatestSubmission(
                    form?.id ?? "",
                );
            expect(submission).toBeNull();
            expect(capturedSubmittedEvents()).toHaveLength(0);
        });

        it("skips provider validation when the form is already ready to submit", async () => {
            // Arrange: a first submit whose TED handler fails returns the form
            // to the ReadyToSubmit checkpoint.
            const { procedureId, procedurePublicationId } =
                await createSubmittablePublication();
            validateMock.mockResolvedValue(passingSvrlBody());
            const firstResult = await submitProcedurePublicationAction({
                procedurePublicationId,
            });
            expectSuccessResult(firstResult);
            submitMock.mockRejectedValue(new Error("TED is unreachable."));
            const submittedEvents = capturedSubmittedEvents();
            expect(submittedEvents).toHaveLength(1);
            const [submittedEvent] = submittedEvents;
            await PublicationFormSubmittedSubmitToTed.handle(
                PublicationFormSubmittedEvent.create({
                    publicationFormId: String(
                        submittedEvent?.payload.publicationFormId,
                    ),
                    submissionId: String(submittedEvent?.payload.submissionId),
                }),
            );
            validateMock.mockClear();

            // Act
            const result = await submitProcedurePublicationAction({
                procedurePublicationId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.outcome).toBe("submitted");
            expect(validateMock).not.toHaveBeenCalled();
            const form =
                await procedureTestingRepository.findLinkedPublicationForm(
                    procedureId,
                );
            const submission =
                await procedureTestingRepository.findLatestSubmission(
                    form?.id ?? "",
                );
            expect(submission?.attempt).toBe(2);
        });

        it("revalidates the form when editing the procedure changed a bound value after the checkpoint", async () => {
            // Arrange: reach the ReadyToSubmit checkpoint via a first submit
            // whose TED handler fails, then edit the procedure — the bound-value
            // sync voids the checkpoint.
            const { procedureId, procedurePublicationId } =
                await createSubmittablePublication();
            validateMock.mockResolvedValue(passingSvrlBody());
            const firstResult = await submitProcedurePublicationAction({
                procedurePublicationId,
            });
            expectSuccessResult(firstResult);
            submitMock.mockRejectedValue(new Error("TED is unreachable."));
            const submittedEvents = capturedSubmittedEvents();
            expect(submittedEvents).toHaveLength(1);
            const [submittedEvent] = submittedEvents;
            await PublicationFormSubmittedSubmitToTed.handle(
                PublicationFormSubmittedEvent.create({
                    publicationFormId: String(
                        submittedEvent?.payload.publicationFormId,
                    ),
                    submissionId: String(submittedEvent?.payload.submissionId),
                }),
            );
            const renamedConcession = uniqueName("Renamed Concession");
            const updateResult = await updateDraftBasicDataAction({
                procedureId,
                concessionName: renamedConcession,
            });
            expectSuccessResult(updateResult);
            const demotedForm =
                await procedureTestingRepository.findLinkedPublicationForm(
                    procedureId,
                );
            expect(demotedForm?.status).toBe("draft");
            validateMock.mockClear();
            validateMock.mockResolvedValue(passingSvrlBody());

            // Act
            const result = await submitProcedurePublicationAction({
                procedurePublicationId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.outcome).toBe("submitted");
            expect(validateMock).toHaveBeenCalledTimes(1);
        });
    });

    describe("failure", () => {
        it("rejects the development-only submit in a production environment", async () => {
            // Arrange
            vi.stubEnv("NODE_ENV", "production");

            try {
                // Act
                const result = await submitProcedurePublicationAction({
                    procedurePublicationId: createUuid(),
                });

                // Assert
                expectFailureResult(result, { kind: failureKind.state });
            } finally {
                vi.unstubAllEnvs();
            }
        });

        it("rejects a submit while a submission is already in flight", async () => {
            // Arrange
            const { procedurePublicationId } =
                await createSubmittablePublication();
            validateMock.mockResolvedValue(passingSvrlBody());
            const firstResult = await submitProcedurePublicationAction({
                procedurePublicationId,
            });
            expectSuccessResult(firstResult);

            // Act
            const result = await submitProcedurePublicationAction({
                procedurePublicationId,
            });

            // Assert
            expectFailureResult(result);
        });

        it("rolls the hand-over back when the link mirror cannot be written", async () => {
            // Arrange
            const { procedureId, procedurePublicationId } =
                await createSubmittablePublication();
            validateMock.mockResolvedValue(passingSvrlBody());
            const updateSpy = vi
                .spyOn(procedurePublicationRepository, "update")
                .mockRejectedValueOnce(
                    new Error("The link row is unavailable."),
                );

            try {
                // Act
                await expect(
                    submitProcedurePublicationAction({
                        procedurePublicationId,
                    }),
                ).rejects.toThrow("The link row is unavailable.");
            } finally {
                updateSpy.mockRestore();
            }

            // Assert
            const form =
                await procedureTestingRepository.findLinkedPublicationForm(
                    procedureId,
                );
            expect(form?.status).toBe("draft");
            const link =
                await procedureTestingRepository.findProcedurePublication(
                    procedureId,
                );
            expect(link?.status).toBe("draft");
            expect(
                await procedureTestingRepository.findLatestSubmission(
                    form?.id ?? "",
                ),
            ).toBeNull();
            expect(capturedSubmittedEvents()).toHaveLength(0);
        });
    });
});
