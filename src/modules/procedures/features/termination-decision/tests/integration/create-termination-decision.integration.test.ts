import { describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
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
import { ProcedureStatus } from "../../../procedure/domain/procedure-status";
import { procedureTestingRepository } from "../../../procedure/tests/integration/procedure-testing-repository";
import { createTerminationDecisionAction } from "../../application/create-termination-decision/create-termination-decision.action";
import { TerminationDecisionStatus } from "../../domain/termination-decision-status";
import { createLiveProcedureWithTerminationDecision } from "./termination-decision-initial-data-factory";
import { terminationDecisionTestingRepository } from "./termination-decision-testing-repository";

async function createProcedureInStatus(
    status: ProcedureStatus,
): Promise<string> {
    const concedent = await createConcedent({
        organizationName: uniqueName("CreateTD Municipality"),
        concedentName: uniqueName("CreateTD Concedent"),
        roles: [
            authorizationRoleNames.organizationAdministrator,
            authorizationRoleNames.organizationOfficer,
        ],
        signInAsConcedent: true,
    });
    await fillConcedentContactDetails(concedent.concedentId);

    const createResult = await createProcedureAction({
        concessionName: uniqueName("CreateTD Concession"),
        isAboveEuropeanThreshold: false,
        jointConcedentOrganizationIds: [],
    });
    expectSuccessResult(createResult);

    if (status !== ProcedureStatus.Draft) {
        await procedureTestingRepository.setStatusAndSubmissionDeadline(
            createResult.value.procedureId,
            status,
            null,
        );
    }

    return createResult.value.procedureId;
}

describe("createTerminationDecisionAction", { timeout: 60_000 }, () => {
    describe("success", () => {
        it.each([ProcedureStatus.Open, ProcedureStatus.Suspended])(
            "creates an empty draft decision for a procedure in %s",
            async (status) => {
                // Arrange
                const procedureId = await createProcedureInStatus(status);

                // Act
                const result = await createTerminationDecisionAction({
                    procedureId,
                });

                // Assert
                expectSuccessResult(result);
                const persisted =
                    await terminationDecisionTestingRepository.findByProcedureId(
                        procedureId,
                    );
                expect(persisted?.id).toBe(result.value.terminationDecisionId);
                expect(persisted?.status).toBe(TerminationDecisionStatus.Draft);
                expect(persisted?.terminationDecisionType).toBeNull();
                expect(persisted?.terminationLegalBasis).toBeNull();
                expect(persisted?.additionalDispositiveItems).toEqual([]);
            },
        );

        it("records the procedure's threshold on the decision", async () => {
            // Arrange
            const procedureId = await createProcedureInStatus(
                ProcedureStatus.Open,
            );

            // Act
            const result = await createTerminationDecisionAction({
                procedureId,
            });

            // Assert
            expectSuccessResult(result);
            const persisted =
                await terminationDecisionTestingRepository.findById(
                    result.value.terminationDecisionId,
                );
            expect(persisted?.isForProcedureAboveEuropeanThreshold).toBe(false);
            expect(persisted?.isForOpenProcedure).toBe(false);
        });
    });

    describe("failure", () => {
        it.each([
            ProcedureStatus.Draft,
            ProcedureStatus.PendingPublication,
            ProcedureStatus.Completed,
            ProcedureStatus.Terminated,
        ])("rejects a procedure in %s", async (status) => {
            // Arrange
            const procedureId = await createProcedureInStatus(status);

            // Act
            const result = await createTerminationDecisionAction({
                procedureId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.procedureNotTerminable,
            );
            expect(
                await terminationDecisionTestingRepository.findByProcedureId(
                    procedureId,
                ),
            ).toBeNull();
        });

        it("rejects a second decision for the same procedure", async () => {
            // Arrange
            const { procedureId, terminationDecisionId } =
                await createLiveProcedureWithTerminationDecision({
                    organizationName: uniqueName("CreateTD Duplicate Muni"),
                    concedentName: uniqueName("CreateTD Duplicate Concedent"),
                    concessionName: uniqueName("CreateTD Duplicate Concession"),
                });

            // Act
            const result = await createTerminationDecisionAction({
                procedureId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.terminationDecisionAlreadyExists,
            );
            const persisted =
                await terminationDecisionTestingRepository.findByProcedureId(
                    procedureId,
                );
            expect(persisted?.id).toBe(terminationDecisionId);
        });

        it("forbids an officer from another organization", async () => {
            // Arrange
            const { procedureId } =
                await createLiveProcedureWithTerminationDecision({
                    organizationName: uniqueName("CreateTD Foreign Muni"),
                    concedentName: uniqueName("CreateTD Foreign Concedent"),
                    concessionName: uniqueName("CreateTD Foreign Concession"),
                });
            await createConcedent({
                organizationName: uniqueName("CreateTD Outsider Muni"),
                concedentName: uniqueName("CreateTD Outsider Concedent"),
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });

            // Act / Assert
            await expect(
                createTerminationDecisionAction({ procedureId }),
            ).rejects.toThrow();
        });
    });
});
