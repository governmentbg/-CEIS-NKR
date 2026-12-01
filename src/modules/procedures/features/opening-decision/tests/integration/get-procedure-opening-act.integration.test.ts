import { describe, expect, it } from "vitest";

import { expectSuccessResult } from "@/tests/default-assertions";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { createProcedureAction } from "../../../procedure/application/create-procedure/create-procedure.action";
import { createProcedureAmendmentAction } from "../../../procedure/application/create-procedure-amendment/create-procedure-amendment.action";
import { terminateProcedureAction } from "../../../procedure/application/terminate-procedure/terminate-procedure.action";
import { createConcedentOfficer } from "../../../procedure/tests/integration/procedure-initial-data-factory";
import { procedureTestingRepository } from "../../../procedure/tests/integration/procedure-testing-repository";
import { createTerminationDecisionAction } from "../../../termination-decision/application/create-termination-decision/create-termination-decision.action";
import { RepeatProcedureConditionType } from "../../../termination-decision/domain/repeat-procedure-condition-type";
import { TerminationDecisionType } from "../../../termination-decision/domain/termination-decision-type";
import {
    createLiveProcedureWithTerminationDecision,
    reachSigned,
    TERMINATION_DECISION_DATE,
    TERMINATION_DECISION_NUMBER,
} from "../../../termination-decision/tests/integration/termination-decision-initial-data-factory";
import { deleteProcedureOpeningDecision } from "../../application/delete-procedure-opening-decision/delete-procedure-opening-decision";
import {
    getAuthorizedProcedureOpeningAct,
    getProcedureOpeningAct,
} from "../../application/get-procedure-opening-act/get-procedure-opening-act";
import { openingDecisionTestingRepository } from "./opening-decision-testing-repository";

const repeatDecisionInput = {
    terminationDecisionType:
        TerminationDecisionType.TerminateAndRepeatProcedure,
    repeatProcedureConditionType:
        RepeatProcedureConditionType.SameConditionsExceptDeadlines,
} as const;

function createLiveProcedure(label: string) {
    return createLiveProcedureWithTerminationDecision({
        organizationName: uniqueName(`OpeningAct ${label} Muni`),
        concedentName: uniqueName(`OpeningAct ${label} Concedent`),
        concessionName: uniqueName(`OpeningAct ${label} Concession`),
    });
}

async function terminateIntoRepeat(
    procedureId: string,
    terminationDecisionId: string,
): Promise<string> {
    await reachSigned(terminationDecisionId, repeatDecisionInput);
    const result = await terminateProcedureAction({ procedureId });
    expectSuccessResult(result);
    const { repeatProcedureId } = result.value;
    if (!repeatProcedureId) {
        throw new Error("Expected the termination to create a repeat.");
    }

    return repeatProcedureId;
}

describe("getProcedureOpeningAct", { timeout: 180_000 }, () => {
    describe("success", () => {
        it("resolves an original procedure to its own opening decision", async () => {
            // Arrange
            const { procedureId } = await createLiveProcedure("Original");
            const openingDecision =
                await openingDecisionTestingRepository.findByProcedureId(
                    procedureId,
                );

            // Act
            const openingAct = await getProcedureOpeningAct(procedureId);

            // Assert
            expect(openingAct).toEqual({
                kind: "openingDecision",
                decisionId: openingDecision?.id,
                isSigned: false,
                decisionNumber: null,
                decisionDate: null,
            });
        });

        it("resolves a repeat to the signed decision that terminated its predecessor", async () => {
            // Arrange
            const { procedureId, terminationDecisionId } =
                await createLiveProcedure("Repeat");
            const repeatProcedureId = await terminateIntoRepeat(
                procedureId,
                terminationDecisionId,
            );

            // Act
            const openingAct = await getProcedureOpeningAct(repeatProcedureId);

            // Assert
            expect(openingAct).toEqual({
                kind: "repeatTerminationDecision",
                decisionId: terminationDecisionId,
                sourceProcedureId: procedureId,
                isSigned: true,
                decisionNumber: TERMINATION_DECISION_NUMBER,
                decisionDate: TERMINATION_DECISION_DATE,
            });
        });

        it("resolves a repeat of a repeat to the decision that terminated its direct predecessor", async () => {
            // Arrange
            const { procedureId, terminationDecisionId } =
                await createLiveProcedure("RepeatOfRepeat");
            const firstRepeatId = await terminateIntoRepeat(
                procedureId,
                terminationDecisionId,
            );
            await procedureTestingRepository.markOpenForSubmission(
                firstRepeatId,
            );
            const secondDecision = await createTerminationDecisionAction({
                procedureId: firstRepeatId,
            });
            expectSuccessResult(secondDecision);
            const secondDecisionId = secondDecision.value.terminationDecisionId;
            const secondRepeatId = await terminateIntoRepeat(
                firstRepeatId,
                secondDecisionId,
            );

            // Act
            const openingAct = await getProcedureOpeningAct(secondRepeatId);

            // Assert
            expect(openingAct).toMatchObject({
                kind: "repeatTerminationDecision",
                decisionId: secondDecisionId,
                sourceProcedureId: firstRepeatId,
            });
        });

        it("resolves an amendment of a repeat through the repeat it amends", async () => {
            // Arrange
            const { procedureId, terminationDecisionId } =
                await createLiveProcedure("AmendedRepeat");
            const repeatProcedureId = await terminateIntoRepeat(
                procedureId,
                terminationDecisionId,
            );
            await procedureTestingRepository.markOpenForSubmission(
                repeatProcedureId,
            );
            const amendmentResult = await createProcedureAmendmentAction({
                procedureId: repeatProcedureId,
            });
            expectSuccessResult(amendmentResult);

            // Act
            const openingAct = await getProcedureOpeningAct(
                amendmentResult.value.amendmentId,
            );

            // Assert
            expect(openingAct).toMatchObject({
                kind: "repeatTerminationDecision",
                decisionId: terminationDecisionId,
                sourceProcedureId: procedureId,
            });
        });

        it("returns null for a migrated procedure without an opening decision", async () => {
            // Arrange
            await createLiveProcedure("Migrated");
            const createResult = await createProcedureAction({
                concessionName: uniqueName("OpeningAct Migrated Concession"),
                isAboveEuropeanThreshold: false,
                jointConcedentOrganizationIds: [],
            });
            expectSuccessResult(createResult);
            const { procedureId } = createResult.value;
            await deleteProcedureOpeningDecision(procedureId);
            await procedureTestingRepository.stampMigrated(procedureId);

            // Act
            const openingAct = await getProcedureOpeningAct(procedureId);

            // Assert
            expect(openingAct).toBeNull();
        });
    });
});

describe("getAuthorizedProcedureOpeningAct", { timeout: 180_000 }, () => {
    describe("success", () => {
        it("resolves the opening act for an officer of the procedure's organization", async () => {
            // Arrange
            const { procedureId } = await createLiveProcedure("Authorized");
            const openingDecision =
                await openingDecisionTestingRepository.findByProcedureId(
                    procedureId,
                );

            // Act
            const openingAct =
                await getAuthorizedProcedureOpeningAct(procedureId);

            // Assert
            expect(openingAct).toMatchObject({
                kind: "openingDecision",
                decisionId: openingDecision?.id,
            });
        });
    });

    describe("failure", () => {
        it("rejects an officer of another organization", async () => {
            // Arrange
            const { procedureId } = await createLiveProcedure("Unauthorized");
            await createConcedentOfficer({
                organizationName: uniqueName("OpeningAct Other Muni"),
                concedentName: uniqueName("OpeningAct Other Concedent"),
            });

            // Act / Assert
            await expect(
                getAuthorizedProcedureOpeningAct(procedureId),
            ).rejects.toThrow();
        });
    });
});
