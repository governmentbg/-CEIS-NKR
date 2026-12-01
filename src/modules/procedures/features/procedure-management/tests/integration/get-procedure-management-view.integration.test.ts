import { describe, expect, it } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import { expectSuccessResult } from "@/tests/default-assertions";
import { createConcedent } from "@/tests/integration/shared-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import { ConcessionaireSelectionDecisionStatus } from "../../../concessionaire-selection-decision/domain/concessionaire-selection-decision-status";
import {
    createDraftConcessionaireSelectionDecision,
    reachSigned as reachSelectionDecisionSigned,
} from "../../../concessionaire-selection-decision/tests/integration/concessionaire-selection-decision-initial-data-factory";
import { createProcedureAmendmentAction } from "../../../procedure/application/create-procedure-amendment/create-procedure-amendment.action";
import { ProcedureStatus } from "../../../procedure/domain/procedure-status";
import { procedureTestingRepository } from "../../../procedure/tests/integration/procedure-testing-repository";
import {
    createFilledProcedureComplaint,
    createPublishedProcedure,
} from "../../../procedure-complaint/tests/integration/procedure-complaint-initial-data-factory";
import { TerminationDecisionStatus } from "../../../termination-decision/domain/termination-decision-status";
import {
    createLiveProcedureWithTerminationDecision,
    reachSigned as reachTerminationDecisionSigned,
} from "../../../termination-decision/tests/integration/termination-decision-initial-data-factory";
import { getProcedureManagementView } from "../../application/get-procedure-management-view/get-procedure-management-view";

const daysAhead = 30;
const futureDeadline = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);

// The route authorizes before it reads, and the reader relies on that; the
// same two steps in the same order stand in for the route here.
async function readAsRoute(procedureId: string) {
    await procedureAuthorizationService.canManageProcedure(procedureId);

    return getProcedureManagementView(procedureId);
}

describe("getProcedureManagementView", { timeout: 180_000 }, () => {
    describe("success", () => {
        it("offers suspension and the amendment and points at the missing decisions while open", async () => {
            // Arrange
            const { procedureId, organizationId } =
                await createPublishedProcedure({ namePrefix: "Mgmt Open" });
            await procedureTestingRepository.setStatusAndSubmissionDeadline(
                procedureId,
                ProcedureStatus.Open,
                futureDeadline,
            );

            // Act
            const view = await readAsRoute(procedureId);

            // Assert
            expect(view).toMatchObject({
                procedureId,
                concedentOrganizationId: organizationId,
                stage: ProcedureStatus.Open,
                isFinal: false,
                submissionDeadline: { date: futureDeadline, hasPassed: false },
                cards: [
                    { kind: "suspend" },
                    { kind: "amendment", amendment: { kind: "none" } },
                    { kind: "complete", decision: { kind: "missing" } },
                    { kind: "terminate", decision: { kind: "missing" } },
                ],
                showsLiveComplaintWarning: false,
                hasExecutableAction: true,
            });
        });

        it("keeps every card, flagged as awaiting enrichment, while a migrated procedure awaits it", async () => {
            // Arrange
            const { procedureId } = await createPublishedProcedure({
                namePrefix: "Mgmt Migrated",
            });
            await procedureTestingRepository.setStatusAndSubmissionDeadline(
                procedureId,
                ProcedureStatus.Open,
                futureDeadline,
            );
            await procedureTestingRepository.stampMigrated(procedureId);

            // Act
            const view = await readAsRoute(procedureId);

            // Assert
            expect(view).toMatchObject({
                cards: [
                    { kind: "suspend" },
                    { kind: "amendment" },
                    { kind: "complete" },
                    { kind: "terminate" },
                ],
                isAwaitingEnrichment: true,
                hasExecutableAction: false,
            });
        });

        it("lifts the termination card above the amendment and the completion guidance once its decision is signed", async () => {
            // Arrange
            const { procedureId, terminationDecisionId } =
                await createLiveProcedureWithTerminationDecision({
                    organizationName: uniqueName("Mgmt Term Muni"),
                    concedentName: uniqueName("Mgmt Term Concedent"),
                    concessionName: uniqueName("Mgmt Term Concession"),
                });
            const beforeSigning = await readAsRoute(procedureId);
            await reachTerminationDecisionSigned(terminationDecisionId);

            // Act
            const afterSigning = await readAsRoute(procedureId);

            // Assert
            expect(beforeSigning).toMatchObject({
                cards: [
                    { kind: "suspend" },
                    { kind: "amendment", amendment: { kind: "none" } },
                    { kind: "complete", decision: { kind: "missing" } },
                    {
                        kind: "terminate",
                        decision: {
                            kind: "unsigned",
                            decisionStatus: TerminationDecisionStatus.Draft,
                        },
                    },
                ],
                hasExecutableAction: true,
            });
            expect(afterSigning).toMatchObject({
                cards: [
                    {
                        kind: "terminate",
                        decision: { kind: "signed" },
                        createsRepeatProcedure: false,
                    },
                    { kind: "suspend" },
                    { kind: "amendment", amendment: { kind: "none" } },
                    { kind: "complete", decision: { kind: "missing" } },
                ],
                hasExecutableAction: true,
            });
        });

        it("offers completion once the concessionaire selection decision is signed while open", async () => {
            // Arrange
            const { procedureId, concessionaireSelectionDecisionId } =
                await createDraftConcessionaireSelectionDecision({
                    namePrefix: "Mgmt Award",
                });
            const beforeSigning = await readAsRoute(procedureId);
            await reachSelectionDecisionSigned(
                concessionaireSelectionDecisionId,
            );

            // Act
            const afterSigning = await readAsRoute(procedureId);

            // Assert
            expect(beforeSigning).toMatchObject({
                stage: ProcedureStatus.Open,
                submissionDeadline: null,
                cards: [
                    { kind: "suspend" },
                    { kind: "amendment", amendment: { kind: "none" } },
                    {
                        kind: "complete",
                        decision: {
                            kind: "unsigned",
                            decisionStatus:
                                ConcessionaireSelectionDecisionStatus.Draft,
                        },
                    },
                    { kind: "terminate", decision: { kind: "missing" } },
                ],
                hasExecutableAction: true,
            });
            expect(afterSigning).toMatchObject({
                cards: [
                    {
                        kind: "complete",
                        decision: { kind: "signed" },
                        showsSecondPlaceHint: true,
                    },
                    { kind: "suspend" },
                    { kind: "amendment", amendment: { kind: "none" } },
                    { kind: "secondPlaceSelection" },
                    { kind: "terminate", decision: { kind: "missing" } },
                ],
                hasExecutableAction: true,
            });
        });

        it("offers resuming a suspended procedure and says no amendment exists yet", async () => {
            // Arrange
            const { procedureId } = await createPublishedProcedure({
                namePrefix: "Mgmt Resume",
            });
            await procedureTestingRepository.setSuspension(procedureId);

            // Act
            const view = await readAsRoute(procedureId);

            // Assert
            expect(view).toMatchObject({
                stage: ProcedureStatus.Suspended,
                cards: [
                    { kind: "resume", amendment: { kind: "none" } },
                    { kind: "amendment", amendment: { kind: "none" } },
                    { kind: "terminate", decision: { kind: "missing" } },
                ],
                hasExecutableAction: true,
            });
        });

        it("tells the resume card about a draft amendment", async () => {
            // Arrange
            const { procedureId } = await createPublishedProcedure({
                namePrefix: "Mgmt ResumeDraft",
            });
            const amendmentResult = await createProcedureAmendmentAction({
                procedureId,
            });
            expectSuccessResult(amendmentResult);
            const { amendmentId } = amendmentResult.value;
            await procedureTestingRepository.setSuspension(procedureId);

            // Act
            const view = await readAsRoute(procedureId);

            // Assert
            expect(view?.cards).toEqual([
                { kind: "resume", amendment: { kind: "draft", amendmentId } },
                {
                    kind: "terminate",
                    decision: { kind: "missing" },
                    createsRepeatProcedure: false,
                },
                {
                    kind: "amendment",
                    amendment: { kind: "draft", amendmentId },
                },
            ]);
        });

        it("reports the final status and the unpublished complaint of a terminated procedure", async () => {
            // Arrange
            const { procedureId } = await createFilledProcedureComplaint({
                namePrefix: "Mgmt End",
            });
            await procedureTestingRepository.setStatusAndSubmissionDeadline(
                procedureId,
                ProcedureStatus.Terminated,
                null,
            );

            // Act
            const view = await readAsRoute(procedureId);

            // Assert
            expect(view).toMatchObject({
                stage: ProcedureStatus.Terminated,
                isFinal: true,
                cards: [],
                showsLiveComplaintWarning: true,
                hasExecutableAction: false,
            });
        });

        it("returns null for a procedure that does not exist", async () => {
            // Arrange
            const procedureId = createUuid();

            // Act
            const view = await getProcedureManagementView(procedureId);

            // Assert
            expect(view).toBeNull();
        });
    });

    describe("failure", () => {
        it("forbids an officer of another organization through the route's authorization", async () => {
            // Arrange
            const { procedureId } = await createPublishedProcedure({
                namePrefix: "Mgmt Foreign",
            });
            await createConcedent({
                organizationName: uniqueName("Mgmt Other Org"),
                concedentName: uniqueName("Mgmt Other Conc"),
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });

            // Act / Assert
            await expect(readAsRoute(procedureId)).rejects.toThrow();
        });
    });
});
