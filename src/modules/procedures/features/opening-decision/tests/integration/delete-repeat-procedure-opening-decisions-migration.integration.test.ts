import { describe, expect, it } from "vitest";

import { expectSuccessResult } from "@/tests/default-assertions";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { terminateProcedureAction } from "../../../procedure/application/terminate-procedure/terminate-procedure.action";
import { RepeatProcedureConditionType } from "../../../termination-decision/domain/repeat-procedure-condition-type";
import { TerminationDecisionType } from "../../../termination-decision/domain/termination-decision-type";
import {
    createLiveProcedureWithTerminationDecision,
    reachSigned,
} from "../../../termination-decision/tests/integration/termination-decision-initial-data-factory";
import { openingDecisionTestingRepository } from "./opening-decision-testing-repository";

const migrationName =
    "20261116075249_delete_repeat_procedure_opening_decisions";

describe("delete_repeat_procedure_opening_decisions migration", {
    timeout: 180_000,
}, () => {
    describe("success", () => {
        it("deletes a repeat's signed opening decision with its documents and keeps the original's", async () => {
            // Arrange
            const { procedureId, terminationDecisionId, employeeUserId } =
                await createLiveProcedureWithTerminationDecision({
                    organizationName: uniqueName("Repeat cleanup Muni"),
                    concedentName: uniqueName("Repeat cleanup Concedent"),
                    concessionName: uniqueName("Repeat cleanup Concession"),
                });
            await reachSigned(terminationDecisionId, {
                terminationDecisionType:
                    TerminationDecisionType.TerminateAndRepeatProcedure,
                repeatProcedureConditionType:
                    RepeatProcedureConditionType.SameConditionsExceptDeadlines,
            });
            const termination = await terminateProcedureAction({
                procedureId,
            });
            expectSuccessResult(termination);
            const repeatProcedureId = termination.value
                .repeatProcedureId as string;
            const legacy =
                await openingDecisionTestingRepository.insertLegacyRepeatOpeningDecision(
                    repeatProcedureId,
                    employeeUserId,
                );

            // Act
            await openingDecisionTestingRepository.runMigration(migrationName);

            // Assert
            expect(
                await openingDecisionTestingRepository.findByProcedureId(
                    repeatProcedureId,
                ),
            ).toBeNull();
            expect(
                await openingDecisionTestingRepository.countDocumentsByOpeningDecisionId(
                    legacy.openingDecisionId,
                ),
            ).toBe(0);
            expect(
                await openingDecisionTestingRepository.countDocumentsByIds(
                    legacy.documentIds,
                ),
            ).toBe(0);
            expect(
                await openingDecisionTestingRepository.findByProcedureId(
                    procedureId,
                ),
            ).not.toBeNull();
        });
    });
});
