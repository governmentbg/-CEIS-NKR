import { describe, expect, it } from "vitest";

import {
    applicationLogModuleType,
    applicationLogOperationType,
} from "@/building-blocks/application-log";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import { expectSuccessResult } from "@/tests/default-assertions";
import { applicationLogTestingRepository } from "@/tests/integration/application-log-testing-repository";
import {
    createConcedent,
    fillConcedentContactDetails,
} from "@/tests/integration/shared-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { createProcedureAction } from "../../../procedure/application/create-procedure/create-procedure.action";
import { createProcedurePublicationAction } from "../../../procedure-publication";
import { generateOpeningDecisionDocumentAction } from "../../application/generate-opening-decision-document/generate-opening-decision-document.action";
import { updateOpeningDecisionInitialDataAction } from "../../application/update-opening-decision-initial-data/update-opening-decision-initial-data.action";
import { OpeningDecisionAnnouncementType } from "../../domain/opening-decision-announcement-type";
import { OpeningDecisionDocumentType } from "../../domain/opening-decision-document-type";
import { openingDecisionTestingRepository } from "./opening-decision-testing-repository";

async function createReadyForApprovalOpeningDecision(label: string): Promise<{
    readonly procedureId: string;
    readonly openingDecisionId: string;
    readonly employeeUserId: string;
}> {
    const concedent = await createConcedent({
        organizationName: uniqueName(`AppLogGenerateOD ${label} Muni`),
        concedentName: uniqueName(`AppLogGenerateOD ${label} Concedent`),
        roles: [
            authorizationRoleNames.organizationAdministrator,
            authorizationRoleNames.organizationOfficer,
        ],
        signInAsConcedent: true,
    });
    await fillConcedentContactDetails(concedent.concedentId);

    const createResult = await createProcedureAction({
        concessionName: uniqueName(`AppLogGenerateOD ${label} Concession`),
        isAboveEuropeanThreshold: false,
        jointConcedentOrganizationIds: [],
    });
    expectSuccessResult(createResult);
    const procedureId = createResult.value.procedureId;

    // A version is generated together with the notice it describes, so every
    // procedure that generates one has a publication first.
    const publicationResult = await createProcedurePublicationAction({
        procedureId,
    });
    expectSuccessResult(publicationResult);

    const openingDecision =
        await openingDecisionTestingRepository.findByProcedureId(procedureId);
    if (!openingDecision) {
        throw new Error("Expected an opening decision to be created.");
    }

    const initialDataResult = await updateOpeningDecisionInitialDataAction({
        openingDecisionId: openingDecision.id,
        announcementType: OpeningDecisionAnnouncementType.National,
        additionalLegalBasis: "Допълнително правно основание",
        hasEntryConditions: false,
        entryConditions: [],
    });
    expectSuccessResult(initialDataResult);

    return {
        procedureId,
        openingDecisionId: openingDecision.id,
        employeeUserId: concedent.employeeUserId,
    };
}

describe("generateOpeningDecisionDocumentAction", { timeout: 180_000 }, () => {
    describe("success", () => {
        it("records a Procedure/GenerateOpeningDecisionDocument entry with the generated document type", async () => {
            // Arrange
            const { procedureId, openingDecisionId, employeeUserId } =
                await createReadyForApprovalOpeningDecision("CouncilApproval");
            const documentType = OpeningDecisionDocumentType.CouncilApproval;

            // Act
            const result = await generateOpeningDecisionDocumentAction({
                openingDecisionId,
                type: documentType,
            });

            // Assert
            expectSuccessResult(result);
            const persisted =
                await applicationLogTestingRepository.findByOperationAndContextValue(
                    {
                        operationType:
                            applicationLogOperationType.generateOpeningDecisionDocument,
                        contextKey: "decisionDocumentId",
                        contextValue: result.value.openingDecisionDocumentId,
                    },
                );
            expect(persisted?.moduleType).toBe(
                applicationLogModuleType.procedure,
            );
            expect(persisted?.createdByUserId).toBe(employeeUserId);
            expect(persisted?.context).toEqual({
                procedureId,
                decisionId: openingDecisionId,
                decisionDocumentId: result.value.openingDecisionDocumentId,
                documentType,
            });
        });
    });
});
