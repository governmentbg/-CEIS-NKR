import { describe, expect, it } from "vitest";

import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import { expectSuccessResult } from "@/tests/default-assertions";
import {
    createConcedent,
    fillConcedentContactDetails,
} from "@/tests/integration/shared-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { amendmentDecisionTestingRepository } from "../../../amendment-decision/tests/integration/amendment-decision-testing-repository";
import { createConcessionaireSelectionDecisionAction } from "../../../concessionaire-selection-decision/application/create-concessionaire-selection-decision/create-concessionaire-selection-decision.action";
import { ConcessionaireSelectionDecisionKind } from "../../../concessionaire-selection-decision/domain/concessionaire-selection-decision-kind";
import { createOpenProcedure } from "../../../concessionaire-selection-decision/tests/integration/concessionaire-selection-decision-initial-data-factory";
import { publishProcedureComplaintAction } from "../../../procedure-complaint/application/publish-procedure-complaint/publish-procedure-complaint.action";
import {
    buildFillProcedureComplaintInput,
    createFilledProcedureComplaint,
} from "../../../procedure-complaint/tests/integration/procedure-complaint-initial-data-factory";
import { createProcedureCorrigendumAction } from "../../../procedure-publication/application/create-procedure-corrigendum/create-procedure-corrigendum.action";
import {
    confirmStateGazettePublication,
    createPublicationAwaitingConfirmation,
    createValidatedPublication,
    openPublishedProcedure,
} from "../../../procedure-publication/tests/integration/bgp001-publication-fixture";
import { RepeatProcedureConditionType } from "../../../termination-decision/domain/repeat-procedure-condition-type";
import { TerminationDecisionType } from "../../../termination-decision/domain/termination-decision-type";
import {
    createLiveProcedureWithTerminationDecision,
    reachSigned,
} from "../../../termination-decision/tests/integration/termination-decision-initial-data-factory";
import { createProcedureAction } from "../../application/create-procedure/create-procedure.action";
import { createProcedureAmendmentAction } from "../../application/create-procedure-amendment/create-procedure-amendment.action";
import { getProcedureStepCompletion } from "../../application/get-procedure-step-completion/get-procedure-step-completion";
import { terminateProcedureAction } from "../../application/terminate-procedure/terminate-procedure.action";
import { ProcedureStatus } from "../../domain/procedure-status";
import { procedureTestingRepository } from "./procedure-testing-repository";

async function createDraftProcedure(label: string): Promise<string> {
    const concedent = await createConcedent({
        organizationName: uniqueName(`StepCompletion ${label} Muni`),
        concedentName: uniqueName(`StepCompletion ${label} Concedent`),
        roles: [
            authorizationRoleNames.organizationAdministrator,
            authorizationRoleNames.organizationOfficer,
        ],
        signInAsConcedent: true,
    });
    await fillConcedentContactDetails(concedent.concedentId);

    const result = await createProcedureAction({
        concessionName: uniqueName(`StepCompletion ${label} Concession`),
        isAboveEuropeanThreshold: false,
        jointConcedentOrganizationIds: [],
    });
    expectSuccessResult(result);

    return result.value.procedureId;
}

async function openAmendment(): Promise<{
    readonly originalProcedureId: string;
    readonly noticePublicationId: string;
    readonly amendmentId: string;
    readonly amendmentDecisionId: string;
}> {
    const publication = await openPublishedProcedure();
    const amendmentResult = await createProcedureAmendmentAction({
        procedureId: publication.procedureId,
    });
    expectSuccessResult(amendmentResult);
    const { amendmentId } = amendmentResult.value;
    const amendmentDecision =
        await amendmentDecisionTestingRepository.findByProcedureId(amendmentId);
    if (!amendmentDecision) {
        throw new Error("Expected the amendment to carry a decision.");
    }

    return {
        originalProcedureId: publication.procedureId,
        noticePublicationId: publication.procedurePublicationId,
        amendmentId,
        amendmentDecisionId: amendmentDecision.id,
    };
}

describe("getProcedureStepCompletion", { timeout: 180_000 }, () => {
    describe("success", () => {
        it("marks every step of a freshly created draft as in progress", async () => {
            // Arrange
            const procedureId = await createDraftProcedure("Fresh");

            // Act
            const completion = await getProcedureStepCompletion(procedureId);

            // Assert
            expect(completion).toEqual({
                basicData: "inProgress",
                publicationForms: "inProgress",
                publicationFormsById: {},
                decisions: "inProgress",
                openingDecision: "inProgress",
                amendmentDecisionsById: {},
                concessionaireSelectionDecisionsById: {},
                terminationDecision: null,
                documents: "inProgress",
                complaints: "inProgress",
                publication: null,
                management: null,
                batch: null,
            });
        });

        it("marks every publish precondition of a validated draft as complete", async () => {
            // Arrange
            const { procedureId, procedurePublicationId } =
                await createValidatedPublication();

            // Act
            const completion = await getProcedureStepCompletion(procedureId);

            // Assert
            expect(completion).toMatchObject({
                basicData: "complete",
                publicationForms: "complete",
                publicationFormsById: { [procedurePublicationId]: "complete" },
                decisions: "complete",
                openingDecision: "complete",
                documents: "complete",
            });
        });

        it("locks the frozen steps of a published original and keeps its documents open", async () => {
            // Arrange
            const { procedureId, procedurePublicationId } =
                await openPublishedProcedure();

            // Act
            const completion = await getProcedureStepCompletion(procedureId);

            // Assert
            expect(completion).toMatchObject({
                basicData: "locked",
                publicationForms: "locked",
                publicationFormsById: { [procedurePublicationId]: "locked" },
                decisions: "locked",
                openingDecision: "locked",
                documents: "inProgress",
                complaints: "inProgress",
                publication: null,
            });
        });

        it("shows the pencil on the publication step while the notice awaits its Държавен вестник issue and clears it once recorded", async () => {
            // Arrange
            const publication = await createPublicationAwaitingConfirmation();
            const whileAwaiting = await getProcedureStepCompletion(
                publication.procedureId,
            );
            await confirmStateGazettePublication(publication);

            // Act
            const afterConfirmation = await getProcedureStepCompletion(
                publication.procedureId,
            );

            // Assert
            expect(whileAwaiting).toMatchObject({
                basicData: "locked",
                publicationForms: "locked",
                publicationFormsById: {
                    [publication.procedurePublicationId]: "locked",
                },
                publication: "inProgress",
            });
            expect(afterConfirmation).toMatchObject({ publication: null });
        });

        it("keeps the pencil on the notices step of an amendment without a corrigendum", async () => {
            // Arrange
            const {
                originalProcedureId,
                noticePublicationId,
                amendmentId,
                amendmentDecisionId,
            } = await openAmendment();

            // Act
            const [amendmentCompletion, originalCompletion] = await Promise.all(
                [
                    getProcedureStepCompletion(amendmentId),
                    getProcedureStepCompletion(originalProcedureId),
                ],
            );

            // Assert
            expect(amendmentCompletion).toMatchObject({
                basicData: "complete",
                publicationForms: "inProgress",
                publicationFormsById: { [noticePublicationId]: "locked" },
                decisions: "inProgress",
                openingDecision: "locked",
                amendmentDecisionsById: { [amendmentDecisionId]: "inProgress" },
                documents: "complete",
            });
            expect(originalCompletion?.documents).toBe("locked");
        });

        it("tracks the corrigendum and the signed decision of an amendment", async () => {
            // Arrange
            const { noticePublicationId, amendmentId, amendmentDecisionId } =
                await openAmendment();
            await amendmentDecisionTestingRepository.markSigned(amendmentId);
            const corrigendumResult = await createProcedureCorrigendumAction({
                procedureId: amendmentId,
            });
            expectSuccessResult(corrigendumResult);
            const corrigendumPublicationId =
                corrigendumResult.value.procedurePublicationId;

            // Act
            const completion = await getProcedureStepCompletion(amendmentId);

            // Assert
            expect(completion).toMatchObject({
                publicationForms: "inProgress",
                publicationFormsById: {
                    [noticePublicationId]: "locked",
                    [corrigendumPublicationId]: "inProgress",
                },
                decisions: "complete",
                openingDecision: "locked",
                amendmentDecisionsById: { [amendmentDecisionId]: "complete" },
            });
        });

        it("marks a draft repeat's opening act complete without an opening decision of its own", async () => {
            // Arrange
            const { procedureId, terminationDecisionId } =
                await createLiveProcedureWithTerminationDecision({
                    organizationName: uniqueName("StepCompletion Repeat Muni"),
                    concedentName: uniqueName(
                        "StepCompletion Repeat Concedent",
                    ),
                    concessionName: uniqueName(
                        "StepCompletion Repeat Concession",
                    ),
                });
            await reachSigned(terminationDecisionId, {
                terminationDecisionType:
                    TerminationDecisionType.TerminateAndRepeatProcedure,
                repeatProcedureConditionType:
                    RepeatProcedureConditionType.SameConditionsExceptDeadlines,
            });
            const terminateResult = await terminateProcedureAction({
                procedureId,
            });
            expectSuccessResult(terminateResult);

            // Act
            const completion = await getProcedureStepCompletion(
                terminateResult.value.repeatProcedureId as string,
            );

            // Assert
            expect(completion?.openingDecision).toBe("complete");
        });

        it("turns a signed termination decision gray once the procedure is terminated", async () => {
            // Arrange
            const { procedureId, terminationDecisionId } =
                await createLiveProcedureWithTerminationDecision({
                    organizationName: uniqueName("StepCompletion Term Muni"),
                    concedentName: uniqueName("StepCompletion Term Concedent"),
                    concessionName: uniqueName(
                        "StepCompletion Term Concession",
                    ),
                });
            await reachSigned(terminationDecisionId);
            const beforeTermination =
                await getProcedureStepCompletion(procedureId);
            const terminateResult = await terminateProcedureAction({
                procedureId,
            });
            expectSuccessResult(terminateResult);

            // Act
            const afterTermination =
                await getProcedureStepCompletion(procedureId);

            // Assert
            expect(beforeTermination).toMatchObject({
                terminationDecision: "complete",
                decisions: "complete",
            });
            expect(afterTermination).toMatchObject({
                basicData: "locked",
                publicationForms: "locked",
                decisions: "locked",
                openingDecision: "locked",
                terminationDecision: "locked",
                documents: "inProgress",
                complaints: null,
            });
        });

        it("keeps the pencil on the complaints step of an ended procedure until its complaint is published", async () => {
            // Arrange
            const { procedureId, procedureComplaintId, complaintDocumentId } =
                await createFilledProcedureComplaint({
                    namePrefix: "StepCompletion Cmpl",
                });
            await procedureTestingRepository.setStatusAndSubmissionDeadline(
                procedureId,
                ProcedureStatus.Terminated,
                null,
            );
            const whileUnpublished =
                await getProcedureStepCompletion(procedureId);
            expectSuccessResult(
                await publishProcedureComplaintAction(
                    buildFillProcedureComplaintInput(
                        procedureComplaintId,
                        complaintDocumentId,
                    ),
                ),
            );

            // Act
            const afterPublishing =
                await getProcedureStepCompletion(procedureId);

            // Assert
            expect(whileUnpublished).toMatchObject({
                complaints: "inProgress",
            });
            expect(afterPublishing).toMatchObject({ complaints: "locked" });
        });

        it("shows no marker on the decisions step of an open procedure until a concessionaire selection decision exists", async () => {
            // Arrange
            const { procedureId } = await createOpenProcedure({
                namePrefix: "StepCompletion Open",
            });
            const withoutDecision =
                await getProcedureStepCompletion(procedureId);
            const decisionResult =
                await createConcessionaireSelectionDecisionAction({
                    procedureId,
                    kind: ConcessionaireSelectionDecisionKind.FirstRanked,
                });
            expectSuccessResult(decisionResult);

            // Act
            const withDecision = await getProcedureStepCompletion(procedureId);

            // Assert
            expect(withoutDecision).toMatchObject({
                decisions: "locked",
                concessionaireSelectionDecisionsById: {},
            });
            expect(withDecision).toMatchObject({
                decisions: "inProgress",
                concessionaireSelectionDecisionsById: {
                    [decisionResult.value.concessionaireSelectionDecisionId]:
                        "inProgress",
                },
            });
        });
    });

    describe("failure", () => {
        it("forbids an officer from reading the step completion of another organization's procedure", async () => {
            // Arrange
            const procedureId = await createDraftProcedure("Foreign");
            await createConcedent({
                organizationName: uniqueName("StepCompletion Other Muni"),
                concedentName: uniqueName("StepCompletion Other Concedent"),
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });

            // Act / Assert
            await expect(
                getProcedureStepCompletion(procedureId),
            ).rejects.toThrow();
        });
    });
});
