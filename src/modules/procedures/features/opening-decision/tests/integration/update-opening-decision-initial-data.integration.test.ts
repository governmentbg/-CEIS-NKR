import { describe, expect, it } from "vitest";

import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import { expectSuccessResult } from "@/tests/default-assertions";
import {
    createConcedent,
    fillConcedentContactDetails,
} from "@/tests/integration/shared-initial-data-factory";

import { createProcedureAction } from "../../../procedure/application/create-procedure/create-procedure.action";
import { updateOpeningDecisionInitialDataAction } from "../../application/update-opening-decision-initial-data/update-opening-decision-initial-data.action";
import { OpeningDecisionAnnouncementType } from "../../domain/opening-decision-announcement-type";
import { OpeningDecisionStatus } from "../../domain/opening-decision-status";
import { openingDecisionTestingRepository } from "./opening-decision-testing-repository";

async function createOpeningDecisionAsOfficer(options: {
    readonly organizationName: string;
    readonly concedentName: string;
    readonly concessionName: string;
}): Promise<{
    readonly organizationId: string;
    readonly openingDecisionId: string;
}> {
    const concedent = await createConcedent({
        organizationName: options.organizationName,
        concedentName: options.concedentName,
        roles: [
            authorizationRoleNames.organizationAdministrator,
            authorizationRoleNames.organizationOfficer,
        ],
        signInAsConcedent: true,
    });
    await fillConcedentContactDetails(concedent.concedentId);
    const createResult = await createProcedureAction({
        concessionName: options.concessionName,
        isAboveEuropeanThreshold: false,
        jointConcedentOrganizationIds: [],
    });
    expectSuccessResult(createResult);

    const openingDecision =
        await openingDecisionTestingRepository.findByProcedureId(
            createResult.value.procedureId,
        );
    if (!openingDecision) {
        throw new Error("Expected an opening decision to be created.");
    }

    return {
        organizationId: concedent.organizationId,
        openingDecisionId: openingDecision.id,
    };
}

describe("updateOpeningDecisionInitialDataAction", () => {
    describe("success", () => {
        it("updates the initial data and marks the decision ready for approval", async () => {
            // Arrange
            const additionalLegalBasis = "Additional legal basis reference";
            const entryConditions = [
                { conditionText: "Financing must be secured", term: "60 days" },
            ];
            const { openingDecisionId } = await createOpeningDecisionAsOfficer({
                organizationName: "OpeningDecision Meadowvale Municipality",
                concedentName: "OpeningDecision Meadowvale Roads Concedent",
                concessionName: "OpeningDecision Meadowvale Highway Concession",
            });

            // Act
            const result = await updateOpeningDecisionInitialDataAction({
                openingDecisionId,
                announcementType: OpeningDecisionAnnouncementType.National,
                additionalLegalBasis,
                hasEntryConditions: true,
                entryConditions,
            });

            // Assert
            expectSuccessResult(result);
            const persisted =
                await openingDecisionTestingRepository.findById(
                    openingDecisionId,
                );
            expect(persisted?.additionalLegalBasis).toBe(additionalLegalBasis);
            expect(persisted?.hasEntryConditions).toBe(true);
            expect(persisted?.entryConditions).toEqual(entryConditions);
            expect(persisted?.status).toBe(
                OpeningDecisionStatus.ReadyForApproval,
            );
        });
    });

    describe("failure", () => {
        it("forbids an officer from another organization and leaves the decision unchanged", async () => {
            // Arrange
            const { openingDecisionId } = await createOpeningDecisionAsOfficer({
                organizationName: "OpeningDecision Harborview Municipality",
                concedentName: "OpeningDecision Harborview Roads Concedent",
                concessionName: "OpeningDecision Harborview Dock Concession",
            });
            await createConcedent({
                organizationName: "Foreign Opening Municipality",
                concedentName: "Foreign Opening Roads Concedent",
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });

            // Act / Assert
            await expect(
                updateOpeningDecisionInitialDataAction({
                    openingDecisionId,
                    announcementType: OpeningDecisionAnnouncementType.National,
                    additionalLegalBasis: "Foreign additional legal basis",
                    hasEntryConditions: false,
                }),
            ).rejects.toThrow();
            const persisted =
                await openingDecisionTestingRepository.findById(
                    openingDecisionId,
                );
            expect(persisted?.additionalLegalBasis).toBeNull();
            expect(persisted?.status).toBe(OpeningDecisionStatus.Draft);
        });
    });
});
