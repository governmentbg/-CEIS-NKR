import { describe, expect, it } from "vitest";

import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import type { PublicationFormAnswers } from "@/building-blocks/publication-forms-shared";
import { ConcedentUpdatedEvent } from "@/modules/core/contract";
import { expectSuccessResult } from "@/tests/default-assertions";
import {
    createConcedent,
    fillConcedentContactDetails,
    validPostCode,
} from "@/tests/integration/shared-initial-data-factory";

import { createProcedurePublicationAction } from "../../../procedure-publication";
import { ConcedentUpdatedSyncPublicationForms } from "../../../procedure-publication/application/domain-event-handlers/concedent-updated-sync-publication-forms";
import { createProcedureAction } from "../../application/create-procedure/create-procedure.action";
import { answerStandardRegimeSubject } from "./procedure-initial-data-factory";
import { procedureTestingRepository } from "./procedure-testing-repository";

async function createPublicationForConcession(
    concessionName: string,
): Promise<string> {
    const createProcedureResult = await createProcedureAction({
        concessionName,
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

    return procedureId;
}

async function findPersistedAnswers(
    procedureId: string,
): Promise<PublicationFormAnswers> {
    const persistedForm =
        await procedureTestingRepository.findLinkedPublicationForm(procedureId);

    return persistedForm?.answers as unknown as PublicationFormAnswers;
}

describe("ConcedentUpdatedSyncPublicationForms", () => {
    describe("success", () => {
        it("updates the concedent organization values in the linked draft publication form", async () => {
            // Arrange
            const organizationName = "SyncForms Lakeview Municipality";
            const updatedPostCode = "2000";
            const updatedEmail = "sync-updated@example.test";
            const updatedFaxNumber = "+35929876543";
            const { concedentId, organizationId } = await createConcedent({
                organizationName,
                concedentName: "SyncForms Lakeview Roads Concedent",
                roles: [
                    authorizationRoleNames.organizationAdministrator,
                    authorizationRoleNames.organizationOfficer,
                ],
                signInAsConcedent: true,
            });
            await fillConcedentContactDetails(concedentId);
            const procedureId = await createPublicationForConcession(
                "Lakeview Waterfront Concession",
            );
            await fillConcedentContactDetails(concedentId, {
                postCode: updatedPostCode,
                email: updatedEmail,
                faxNumber: updatedFaxNumber,
            });

            // Act
            await ConcedentUpdatedSyncPublicationForms.handle(
                ConcedentUpdatedEvent.create({ concedentId, organizationId }),
            );

            // Assert
            const answers = await findPersistedAnswers(procedureId);
            expect(answers.values["BT-512-Organization-Company#0.0"]).toBe(
                updatedPostCode,
            );
            expect(answers.values["BT-506-Organization-Company#0.0"]).toBe(
                updatedEmail,
            );
            expect(answers.values["BT-739-Organization-Company#0.0"]).toBe(
                updatedFaxNumber,
            );
            expect(answers.values["BT-512-Organization-TouchPoint#0.0.0"]).toBe(
                updatedPostCode,
            );
            expect(answers.values["BT-506-Organization-TouchPoint#0.0.0"]).toBe(
                updatedEmail,
            );
            expect(answers.values["BT-500-Organization-Company#0.0"]).toBe(
                organizationName,
            );
            expect(answers.values["BT-500-Organization-Company#0.1"]).toBe(
                "Комисия за защита на конкуренцията",
            );
            expect(answers.values["OPT-300-Procedure-Buyer#0.0"]).toBe(
                "ORG-0001",
            );
            expect(answers.repeatableInstances["GR-Organisations#0"]).toBe(2);
        });

        it("removes a concedent organization value cleared in the profile", async () => {
            // Arrange
            const initialFaxNumber = "+35921113333";
            const { concedentId, organizationId } = await createConcedent({
                organizationName: "SyncForms Ashford Municipality",
                concedentName: "SyncForms Ashford Roads Concedent",
                roles: [
                    authorizationRoleNames.organizationAdministrator,
                    authorizationRoleNames.organizationOfficer,
                ],
                signInAsConcedent: true,
            });
            await fillConcedentContactDetails(concedentId, {
                faxNumber: initialFaxNumber,
            });
            const procedureId = await createPublicationForConcession(
                "Ashford Bridge Concession",
            );
            await fillConcedentContactDetails(concedentId);

            // Act
            await ConcedentUpdatedSyncPublicationForms.handle(
                ConcedentUpdatedEvent.create({ concedentId, organizationId }),
            );

            // Assert
            const answers = await findPersistedAnswers(procedureId);
            expect(answers.values).not.toHaveProperty(
                "BT-739-Organization-Company#0.0",
            );
            expect(answers.values["BT-512-Organization-Company#0.0"]).toBe(
                validPostCode,
            );
        });

        it("leaves the publication forms of other organizations untouched", async () => {
            // Arrange
            const otherConcedent = await createConcedent({
                organizationName: "SyncForms Bystander Municipality",
                concedentName: "SyncForms Bystander Roads Concedent",
                roles: [
                    authorizationRoleNames.organizationAdministrator,
                    authorizationRoleNames.organizationOfficer,
                ],
                signInAsConcedent: true,
            });
            await fillConcedentContactDetails(otherConcedent.concedentId);
            const otherProcedureId = await createPublicationForConcession(
                "Bystander Park Concession",
            );

            const updatedPostCode = "3000";
            const { concedentId, organizationId } = await createConcedent({
                organizationName: "SyncForms Updating Municipality",
                concedentName: "SyncForms Updating Roads Concedent",
                roles: [
                    authorizationRoleNames.organizationAdministrator,
                    authorizationRoleNames.organizationOfficer,
                ],
                signInAsConcedent: true,
            });
            await fillConcedentContactDetails(concedentId);
            const procedureId = await createPublicationForConcession(
                "Updating Tramway Concession",
            );
            await fillConcedentContactDetails(concedentId, {
                postCode: updatedPostCode,
            });

            // Act
            await ConcedentUpdatedSyncPublicationForms.handle(
                ConcedentUpdatedEvent.create({ concedentId, organizationId }),
            );

            // Assert
            const updatedAnswers = await findPersistedAnswers(procedureId);
            expect(
                updatedAnswers.values["BT-512-Organization-Company#0.0"],
            ).toBe(updatedPostCode);
            const otherAnswers = await findPersistedAnswers(otherProcedureId);
            expect(otherAnswers.values["BT-512-Organization-Company#0.0"]).toBe(
                validPostCode,
            );
        });
    });
});
