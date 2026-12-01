import { describe, expect, it } from "vitest";

import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { createProcedureAction } from "../../../procedure/application/create-procedure/create-procedure.action";
import { generateTerminationDecisionDocumentAction } from "../../application/generate-termination-decision-document/generate-termination-decision-document.action";
import { getProcedureTerminationView } from "../../application/get-procedure-termination-view/get-procedure-termination-view";
import { getTerminationDecisionView } from "../../application/get-termination-decision-view/get-termination-decision-view";
import { RepeatProcedureConditionType } from "../../domain/repeat-procedure-condition-type";
import { TerminationDecisionDocumentType } from "../../domain/termination-decision-document-type";
import { TerminationDecisionStatus } from "../../domain/termination-decision-status";
import { TerminationDecisionType } from "../../domain/termination-decision-type";
import {
    createLiveProcedureWithTerminationDecision,
    reachReadyForApproval,
    reachSigned,
} from "./termination-decision-initial-data-factory";

describe("getTerminationDecisionView", { timeout: 120_000 }, () => {
    describe("success", () => {
        it("returns the draft decision with no documents and no terminate affordance", async () => {
            // Arrange
            const { procedureId, organizationId } =
                await createLiveProcedureWithTerminationDecision({
                    organizationName: uniqueName("ViewTD Draft Muni"),
                    concedentName: uniqueName("ViewTD Draft Concedent"),
                    concessionName: uniqueName("ViewTD Draft Concession"),
                });

            // Act
            const result = await getTerminationDecisionView(procedureId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.procedure.concedentOrganizationId).toBe(
                organizationId,
            );
            expect(result.value.decision.status).toBe(
                TerminationDecisionStatus.Draft,
            );
            expect(result.value.documents).toHaveLength(0);
            expect(result.value.concedentType).toBe(ConcedentType.Municipal);
            expect(result.value.canTerminateProcedure).toBe(false);
            expect(result.value.createsRepeatProcedure).toBe(false);
        });

        it("lists the generated documents", async () => {
            // Arrange
            const { procedureId, terminationDecisionId } =
                await createLiveProcedureWithTerminationDecision({
                    organizationName: uniqueName("ViewTD Docs Muni"),
                    concedentName: uniqueName("ViewTD Docs Concedent"),
                    concessionName: uniqueName("ViewTD Docs Concession"),
                });
            await reachReadyForApproval(terminationDecisionId);
            const generated = await generateTerminationDecisionDocumentAction({
                terminationDecisionId,
                type: TerminationDecisionDocumentType.CouncilApproval,
            });
            expectSuccessResult(generated);

            // Act
            const result = await getTerminationDecisionView(procedureId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.documents).toHaveLength(1);
            expect(result.value.documents[0]?.type).toBe(
                TerminationDecisionDocumentType.CouncilApproval,
            );
        });

        it("offers the terminate affordance once the decision is signed and flags a repeat procedure", async () => {
            // Arrange
            const { procedureId, terminationDecisionId } =
                await createLiveProcedureWithTerminationDecision({
                    organizationName: uniqueName("ViewTD Signed Muni"),
                    concedentName: uniqueName("ViewTD Signed Concedent"),
                    concessionName: uniqueName("ViewTD Signed Concession"),
                });
            await reachSigned(terminationDecisionId, {
                terminationDecisionType:
                    TerminationDecisionType.TerminateAndRepeatProcedure,
                repeatProcedureConditionType:
                    RepeatProcedureConditionType.SameConditionsExceptDeadlines,
            });

            // Act
            const result = await getTerminationDecisionView(procedureId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.canTerminateProcedure).toBe(true);
            expect(result.value.createsRepeatProcedure).toBe(true);
        });
    });

    describe("failure", () => {
        it("reports not found for a procedure without a termination decision", async () => {
            // Arrange
            await createLiveProcedureWithTerminationDecision({
                organizationName: uniqueName("ViewTD None Muni"),
                concedentName: uniqueName("ViewTD None Concedent"),
                concessionName: uniqueName("ViewTD None Concession"),
            });
            const otherProcedure = await createProcedureAction({
                concessionName: uniqueName("ViewTD None Other Concession"),
                isAboveEuropeanThreshold: false,
                jointConcedentOrganizationIds: [],
            });
            expectSuccessResult(otherProcedure);

            // Act
            const result = await getTerminationDecisionView(
                otherProcedure.value.procedureId,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });
    });
});

describe("getProcedureTerminationView", { timeout: 120_000 }, () => {
    describe("success", () => {
        it("points at the existing decision and stops offering to start another", async () => {
            // Arrange
            const { procedureId, terminationDecisionId } =
                await createLiveProcedureWithTerminationDecision({
                    organizationName: uniqueName("NavTD Existing Muni"),
                    concedentName: uniqueName("NavTD Existing Concedent"),
                    concessionName: uniqueName("NavTD Existing Concession"),
                });

            // Act
            const view = await getProcedureTerminationView(procedureId);

            // Assert
            expect(view.terminationDecisionId).toBe(terminationDecisionId);
            expect(view.canStartTermination).toBe(false);
        });

        it("offers no termination affordance for a draft procedure", async () => {
            // Arrange
            await createLiveProcedureWithTerminationDecision({
                organizationName: uniqueName("NavTD Draft Muni"),
                concedentName: uniqueName("NavTD Draft Concedent"),
                concessionName: uniqueName("NavTD Draft Concession"),
            });
            const draftProcedure = await createProcedureAction({
                concessionName: uniqueName("NavTD Draft Other Concession"),
                isAboveEuropeanThreshold: false,
                jointConcedentOrganizationIds: [],
            });
            expectSuccessResult(draftProcedure);

            // Act
            const view = await getProcedureTerminationView(
                draftProcedure.value.procedureId,
            );

            // Assert
            expect(view.terminationDecisionId).toBeNull();
            expect(view.canStartTermination).toBe(false);
        });
    });
});
