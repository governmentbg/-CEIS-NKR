import { describe, expect, it } from "vitest";

import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import { expectSuccessResult } from "@/tests/default-assertions";
import {
    createConcedent,
    fillConcedentContactDetails,
} from "@/tests/integration/shared-initial-data-factory";

import { createProcedureAction } from "../../../procedure/application/create-procedure/create-procedure.action";
import { OpeningDecisionAnnouncementType } from "../../domain/opening-decision-announcement-type";
import { openingDecisionTestingRepository } from "./opening-decision-testing-repository";

async function createProcedureAsOfficer(options: {
    readonly organizationName: string;
    readonly concedentName: string;
    readonly concessionName: string;
    readonly isAboveEuropeanThreshold: boolean;
}): Promise<{ readonly procedureId: string }> {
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
    const result = await createProcedureAction({
        concessionName: options.concessionName,
        isAboveEuropeanThreshold: options.isAboveEuropeanThreshold,
        jointConcedentOrganizationIds: [],
    });
    expectSuccessResult(result);

    return { procedureId: result.value.procedureId };
}

describe("createProcedureAction opening decision creation", () => {
    describe("success", () => {
        it("creates an opening decision defaulting to NATIONAL for a below-threshold procedure", async () => {
            // Arrange
            const isAboveEuropeanThreshold = false;

            // Act
            const { procedureId } = await createProcedureAsOfficer({
                organizationName: "OpeningDecision Lakeview Municipality",
                concedentName: "OpeningDecision Lakeview Roads Concedent",
                concessionName: "OpeningDecision Lakeview Bridge Concession",
                isAboveEuropeanThreshold,
            });

            // Assert
            const openingDecision =
                await openingDecisionTestingRepository.findByProcedureId(
                    procedureId,
                );
            expect(openingDecision?.procedureId).toBe(procedureId);
            expect(openingDecision?.isForProcedureAboveEuropeanThreshold).toBe(
                isAboveEuropeanThreshold,
            );
            expect(openingDecision?.announcementType).toBe(
                OpeningDecisionAnnouncementType.National,
            );
        });

        it("creates an opening decision with no announcement type for an above-threshold procedure", async () => {
            // Arrange
            const isAboveEuropeanThreshold = true;

            // Act
            const { procedureId } = await createProcedureAsOfficer({
                organizationName: "OpeningDecision Ridgecrest Municipality",
                concedentName: "OpeningDecision Ridgecrest Roads Concedent",
                concessionName: "OpeningDecision Ridgecrest Tunnel Concession",
                isAboveEuropeanThreshold,
            });

            // Assert
            const openingDecision =
                await openingDecisionTestingRepository.findByProcedureId(
                    procedureId,
                );
            expect(openingDecision?.isForProcedureAboveEuropeanThreshold).toBe(
                isAboveEuropeanThreshold,
            );
            expect(openingDecision?.announcementType).toBeNull();
        });
    });
});
