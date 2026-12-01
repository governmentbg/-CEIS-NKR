import { describe, expect, it } from "vitest";

import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { failureKind } from "@/building-blocks/domain/result";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import {
    createConcedent,
    fillConcedentContactDetails,
} from "@/tests/integration/shared-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { createProcedureAction } from "../../../procedure/application/create-procedure/create-procedure.action";
import { getOpeningDecisionView } from "../../application/get-opening-decision-view/get-opening-decision-view";
import { updateOpeningDecisionInitialDataAction } from "../../application/update-opening-decision-initial-data/update-opening-decision-initial-data.action";
import { OpeningDecisionAnnouncementType } from "../../domain/opening-decision-announcement-type";
import { OpeningDecisionStatus } from "../../domain/opening-decision-status";
import { openingDecisionTestingRepository } from "./opening-decision-testing-repository";

async function createProcedureAsOfficer(
    concessionName: string,
    concedentType?: ConcedentType,
): Promise<{
    readonly organizationId: string;
    readonly procedureId: string;
    readonly openingDecisionId: string;
}> {
    const concedent = await createConcedent({
        organizationName: uniqueName("OpeningDecisionView Municipality"),
        concedentName: uniqueName("OpeningDecisionView Concedent"),
        concedentType,
        roles: [
            authorizationRoleNames.organizationAdministrator,
            authorizationRoleNames.organizationOfficer,
        ],
        signInAsConcedent: true,
    });
    await fillConcedentContactDetails(concedent.concedentId);
    const createResult = await createProcedureAction({
        concessionName,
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
        procedureId: createResult.value.procedureId,
        openingDecisionId: openingDecision.id,
    };
}

describe("getOpeningDecisionView", () => {
    describe("success", () => {
        it("returns the freshly created decision in draft with the allowed announcement types", async () => {
            // Arrange
            const concessionName = uniqueName("View Draft Concession");
            const { organizationId, procedureId, openingDecisionId } =
                await createProcedureAsOfficer(concessionName);

            // Act
            const result = await getOpeningDecisionView(procedureId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.procedure.id).toBe(procedureId);
            expect(result.value.procedure.concedentOrganizationId).toBe(
                organizationId,
            );
            expect(result.value.decision.id).toBe(openingDecisionId);
            expect(result.value.decision.status).toBe(
                OpeningDecisionStatus.Draft,
            );
            expect(result.value.decision.allowedAnnouncementTypes).toEqual([
                OpeningDecisionAnnouncementType.National,
            ]);
            expect(result.value.decision.legalBasisArt17).toBe(
                "чл. 17, ал. 5 от Закона за концесиите",
            );
            expect(result.value.concedentType).toBe(ConcedentType.Municipal);
            expect(result.value.documents).toEqual([]);
        });

        it("reports a state concedent's type with its чл. 17, ал. 4 clause", async () => {
            // Arrange
            const concedentType = ConcedentType.State;
            const { procedureId } = await createProcedureAsOfficer(
                uniqueName("View State Concession"),
                concedentType,
            );

            // Act
            const result = await getOpeningDecisionView(procedureId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.concedentType).toBe(concedentType);
            expect(result.value.decision.legalBasisArt17).toBe(
                "чл. 17, ал. 4 от Закона за концесиите",
            );
        });

        it("reflects the saved initial data and ready-for-approval status", async () => {
            // Arrange
            const additionalLegalBasis = "Reference to the enabling ordinance";
            const { procedureId, openingDecisionId } =
                await createProcedureAsOfficer(
                    uniqueName("View Ready Concession"),
                );
            const updateResult = await updateOpeningDecisionInitialDataAction({
                openingDecisionId,
                announcementType: OpeningDecisionAnnouncementType.National,
                additionalLegalBasis,
                hasEntryConditions: false,
            });
            expectSuccessResult(updateResult);

            // Act
            const result = await getOpeningDecisionView(procedureId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.decision.additionalLegalBasis).toBe(
                additionalLegalBasis,
            );
            expect(result.value.decision.hasEntryConditions).toBe(false);
            expect(result.value.decision.status).toBe(
                OpeningDecisionStatus.ReadyForApproval,
            );
        });
    });

    describe("failure", () => {
        it("returns a not-found result for an unknown procedure", async () => {
            // Arrange
            const unknownProcedureId = "00000000-0000-4000-8000-000000000000";

            // Act
            const result = await getOpeningDecisionView(unknownProcedureId);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });
    });
});
