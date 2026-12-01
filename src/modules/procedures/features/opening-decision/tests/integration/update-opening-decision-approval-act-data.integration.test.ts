import { describe, expect, it } from "vitest";

import { keywords } from "@/building-blocks/domain/domain-keywords";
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

import { createProcedureAction } from "../../../procedure/application/create-procedure/create-procedure.action";
import { updateOpeningDecisionApprovalActDataAction } from "../../application/update-opening-decision-approval-act-data/update-opening-decision-approval-act-data.action";
import { openingDecisionTestingRepository } from "./opening-decision-testing-repository";

describe("updateOpeningDecisionApprovalActDataAction", () => {
    describe("failure", () => {
        it("rejects filling approval act data before the decision is sent for approval", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: "OpeningDecision ApprovalAct Municipality",
                concedentName: "OpeningDecision ApprovalAct Roads Concedent",
                roles: [
                    authorizationRoleNames.organizationAdministrator,
                    authorizationRoleNames.organizationOfficer,
                ],
                signInAsConcedent: true,
            });
            await fillConcedentContactDetails(concedent.concedentId);
            const createResult = await createProcedureAction({
                concessionName: "OpeningDecision ApprovalAct Bridge Concession",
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

            // Act
            const result = await updateOpeningDecisionApprovalActDataAction({
                openingDecisionId: openingDecision.id,
                approvalActAuthority: "Municipal Council",
                approvalActNumber: "RA-123/2026",
                approvalActDate: new Date("2026-06-25T12:00:00.000Z"),
                signatoryName: "Ivan Petrov",
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.openingDecisionNotApproved,
            );
            const persisted = await openingDecisionTestingRepository.findById(
                openingDecision.id,
            );
            expect(persisted?.approvalActNumber).toBeNull();
        });
    });
});
