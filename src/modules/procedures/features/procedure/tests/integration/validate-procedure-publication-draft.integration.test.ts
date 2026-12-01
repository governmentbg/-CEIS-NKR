import { beforeEach, describe, expect, it } from "vitest";

import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import { PublicationFormStatusChangedEvent } from "@/building-blocks/publication-forms-shared";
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
import { submitProcedurePublicationAction } from "../../../procedure-publication/application/submit-procedure-publication/submit-procedure-publication.action";
import { validateProcedurePublicationDraftAction } from "../../../procedure-publication/application/validate-procedure-publication-draft/validate-procedure-publication-draft.action";
import { createProcedureAction } from "../../application/create-procedure/create-procedure.action";
import { answerStandardRegimeSubject } from "./procedure-initial-data-factory";
import { procedureTestingRepository } from "./procedure-testing-repository";

async function createValidatablePublication(): Promise<{
    procedureId: string;
    procedurePublicationId: string;
}> {
    const { concedentId } = await createConcedent({
        organizationName: uniqueName("Validate Municipality"),
        concedentName: uniqueName("Validate Roads Concedent"),
        roles: [
            authorizationRoleNames.organizationAdministrator,
            authorizationRoleNames.organizationOfficer,
        ],
        signInAsConcedent: true,
    });
    await fillConcedentContactDetails(concedentId);

    const createProcedureResult = await createProcedureAction({
        concessionName: uniqueName("Validate Concession"),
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
    };
}

function capturedStatusChangedEvents() {
    return capturedDomainEvents.filter(
        (event) => event.type === PublicationFormStatusChangedEvent.type,
    );
}

beforeEach(() => {
    validateMock.mockReset();
    submitMock.mockReset();
});

describe("validateProcedurePublicationDraftAction", () => {
    describe("success", () => {
        it("promotes the form to ready-to-submit and emits PublicationFormStatusChangedEvent when validation passes", async () => {
            // Arrange
            const { procedureId, procedurePublicationId } =
                await createValidatablePublication();
            validateMock.mockResolvedValue(passingSvrlBody());

            // Act
            const result = await validateProcedurePublicationDraftAction({
                procedurePublicationId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.passed).toBe(true);
            const form =
                await procedureTestingRepository.findLinkedPublicationForm(
                    procedureId,
                );
            expect(form?.status).toBe("ready_to_submit");
            const statusChangedEvents = capturedStatusChangedEvents();
            expect(statusChangedEvents).toHaveLength(1);
            expect(statusChangedEvents[0]?.payload).toEqual({
                publicationFormId: form?.id,
                previousStatus: "draft",
                status: "ready_to_submit",
                publishedAt: null,
            });
        });

        it("skips provider validation on a subsequent submit with unchanged answers", async () => {
            // Arrange
            const { procedureId, procedurePublicationId } =
                await createValidatablePublication();
            validateMock.mockResolvedValue(passingSvrlBody());
            const validateResult =
                await validateProcedurePublicationDraftAction({
                    procedurePublicationId,
                });
            expectSuccessResult(validateResult);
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
            expect(form?.status).toBe("submitting");
        });

        it("returns the failing report and keeps the form a draft when validation fails", async () => {
            // Arrange
            const { procedureId, procedurePublicationId } =
                await createValidatablePublication();
            validateMock.mockResolvedValue(failingSvrlBody());

            // Act
            const result = await validateProcedurePublicationDraftAction({
                procedurePublicationId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.passed).toBe(false);
            expect(result.value.issues.length).toBeGreaterThan(0);
            const form =
                await procedureTestingRepository.findLinkedPublicationForm(
                    procedureId,
                );
            expect(form?.status).toBe("draft");
            expect(capturedStatusChangedEvents()).toHaveLength(0);
        });

        it("keeps the checkpoint when validating an already ready-to-submit form again", async () => {
            // Arrange
            const { procedureId, procedurePublicationId } =
                await createValidatablePublication();
            validateMock.mockResolvedValue(passingSvrlBody());
            const firstResult = await validateProcedurePublicationDraftAction({
                procedurePublicationId,
            });
            expectSuccessResult(firstResult);
            const eventsAfterFirstValidate =
                capturedStatusChangedEvents().length;

            // Act
            const result = await validateProcedurePublicationDraftAction({
                procedurePublicationId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.passed).toBe(true);
            const form =
                await procedureTestingRepository.findLinkedPublicationForm(
                    procedureId,
                );
            expect(form?.status).toBe("ready_to_submit");
            expect(capturedStatusChangedEvents()).toHaveLength(
                eventsAfterFirstValidate,
            );
        });
    });

    describe("failure", () => {
        it("rejects validation while a submission is in flight", async () => {
            // Arrange
            const { procedurePublicationId } =
                await createValidatablePublication();
            validateMock.mockResolvedValue(passingSvrlBody());
            const submitResult = await submitProcedurePublicationAction({
                procedurePublicationId,
            });
            expectSuccessResult(submitResult);

            // Act
            const result = await validateProcedurePublicationDraftAction({
                procedurePublicationId,
            });

            // Assert
            expectFailureResult(result);
        });
    });
});
