import { beforeEach, describe, expect, it } from "vitest";

import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import { PublicationFormSubmittedEvent } from "@/building-blocks/publication-forms-shared";
import { expectSuccessResult } from "@/tests/default-assertions";
import {
    createConcedent,
    fillConcedentContactDetails,
} from "@/tests/integration/shared-initial-data-factory";
import {
    acceptedSubmitResponse,
    passingSvrlBody,
    rejectedSubmitResponse,
    submitMock,
    validateMock,
} from "@/tests/integration/ted-enotice-client-test-double";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { createProcedurePublicationAction } from "../../../procedure-publication";
import { PublicationFormSubmittedSubmitToTed } from "../../../procedure-publication/application/domain-event-handlers/publication-form-submitted-submit-to-ted";
import { submitProcedurePublicationAction } from "../../../procedure-publication/application/submit-procedure-publication/submit-procedure-publication.action";
import { createProcedureAction } from "../../application/create-procedure/create-procedure.action";
import { answerStandardRegimeSubject } from "./procedure-initial-data-factory";
import { procedureTestingRepository } from "./procedure-testing-repository";

async function scheduleSubmission(): Promise<{
    procedureId: string;
    publicationFormId: string;
    submissionId: string;
    submitterEmail: string;
}> {
    const { concedentId, invitationEmail } = await createConcedent({
        organizationName: uniqueName("TedHandler Municipality"),
        concedentName: uniqueName("TedHandler Roads Concedent"),
        roles: [
            authorizationRoleNames.organizationAdministrator,
            authorizationRoleNames.organizationOfficer,
        ],
        signInAsConcedent: true,
    });
    await fillConcedentContactDetails(concedentId);

    const createProcedureResult = await createProcedureAction({
        concessionName: uniqueName("TedHandler Concession"),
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

    validateMock.mockResolvedValue(passingSvrlBody());
    const submitResult = await submitProcedurePublicationAction({
        procedurePublicationId:
            createPublicationResult.value.procedurePublicationId,
    });
    expectSuccessResult(submitResult);
    if (submitResult.value.outcome !== "submitted") {
        throw new Error("Expected the publication submit to be scheduled.");
    }

    const form =
        await procedureTestingRepository.findLinkedPublicationForm(procedureId);
    if (!form) {
        throw new Error("Expected a linked publication form.");
    }

    return {
        procedureId,
        publicationFormId: form.id,
        submissionId: submitResult.value.submissionId,
        submitterEmail: invitationEmail,
    };
}

beforeEach(() => {
    validateMock.mockReset();
    submitMock.mockReset();
});

describe("PublicationFormSubmittedSubmitToTed", () => {
    describe("success", () => {
        it("marks the submission and form submitted and syncs the link", async () => {
            // Arrange
            const {
                procedureId,
                publicationFormId,
                submissionId,
                submitterEmail,
            } = await scheduleSubmission();
            submitMock.mockResolvedValue(acceptedSubmitResponse());

            // Act
            await PublicationFormSubmittedSubmitToTed.handle(
                PublicationFormSubmittedEvent.create({
                    publicationFormId,
                    submissionId,
                }),
            );

            // Assert
            expect(submitMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    noticeAuthorEmail: submitterEmail,
                }),
            );
            const submission =
                await procedureTestingRepository.findLatestSubmission(
                    publicationFormId,
                );
            expect(submission?.status).toBe("submitted");
            expect(submission?.externalId).toMatch(/^[0-9a-f-]{36}$/);
            expect(submission?.providerResponse).toEqual({
                success: true,
                validationReportUrl: "https://cvs.test/report/accepted",
            });
            const form =
                await procedureTestingRepository.findLinkedPublicationForm(
                    procedureId,
                );
            expect(form?.status).toBe("submitted");
            const link =
                await procedureTestingRepository.findProcedurePublication(
                    procedureId,
                );
            expect(link?.status).toBe("submitted");
        });

        it("returns the form to ready to submit when the TED call fails", async () => {
            // Arrange
            const { procedureId, publicationFormId, submissionId } =
                await scheduleSubmission();
            submitMock.mockRejectedValue(new Error("TED is unreachable."));

            // Act
            await PublicationFormSubmittedSubmitToTed.handle(
                PublicationFormSubmittedEvent.create({
                    publicationFormId,
                    submissionId,
                }),
            );

            // Assert
            const submission =
                await procedureTestingRepository.findLatestSubmission(
                    publicationFormId,
                );
            expect(submission?.status).toBe("failed");
            const form =
                await procedureTestingRepository.findLinkedPublicationForm(
                    procedureId,
                );
            expect(form?.status).toBe("ready_to_submit");
            const link =
                await procedureTestingRepository.findProcedurePublication(
                    procedureId,
                );
            expect(link?.status).toBe("ready_to_submit");
        });

        it("records a rejected submission when TED refuses the notice", async () => {
            // Arrange
            const { procedureId, publicationFormId, submissionId } =
                await scheduleSubmission();
            submitMock.mockResolvedValue(rejectedSubmitResponse());

            // Act
            await PublicationFormSubmittedSubmitToTed.handle(
                PublicationFormSubmittedEvent.create({
                    publicationFormId,
                    submissionId,
                }),
            );

            // Assert
            const submission =
                await procedureTestingRepository.findLatestSubmission(
                    publicationFormId,
                );
            expect(submission?.status).toBe("rejected");
            expect(submission?.providerResponse).toEqual({
                success: false,
                validationReportUrl: "https://cvs.test/report/rejected",
            });
            const form =
                await procedureTestingRepository.findLinkedPublicationForm(
                    procedureId,
                );
            expect(form?.status).toBe("ready_to_submit");
        });

        it("ignores an already processed submission", async () => {
            // Arrange
            const { procedureId, publicationFormId, submissionId } =
                await scheduleSubmission();
            submitMock.mockResolvedValue(acceptedSubmitResponse());
            const event = PublicationFormSubmittedEvent.create({
                publicationFormId,
                submissionId,
            });
            await PublicationFormSubmittedSubmitToTed.handle(event);
            submitMock.mockClear();

            // Act
            await PublicationFormSubmittedSubmitToTed.handle(event);

            // Assert
            expect(submitMock).not.toHaveBeenCalled();
            const form =
                await procedureTestingRepository.findLinkedPublicationForm(
                    procedureId,
                );
            expect(form?.status).toBe("submitted");
        });
    });
});
