import { describe, expect, it } from "vitest";

import { success } from "@/building-blocks/domain/result";
import { expectSuccessResult } from "@/tests/default-assertions";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { openingDecisionTestingRepository } from "../../../opening-decision/tests/integration/opening-decision-testing-repository";
import { RepeatProcedureConditionType } from "../../../termination-decision/domain/repeat-procedure-condition-type";
import { TerminationDecisionType } from "../../../termination-decision/domain/termination-decision-type";
import {
    createLiveProcedureWithTerminationDecision,
    reachSigned,
} from "../../../termination-decision/tests/integration/termination-decision-initial-data-factory";
import { getProcedure } from "../../application/get-procedure/get-procedure";
import { terminateProcedureAction } from "../../application/terminate-procedure/terminate-procedure.action";
import { validateProcedureForPublishing } from "../../application/validate-procedure-for-publishing/validate-procedure-for-publishing";

describe("validateProcedureForPublishing", { timeout: 180_000 }, () => {
    describe("success", () => {
        it("accepts a repeat's opening act although the repeat has no opening decision of its own", async () => {
            // Arrange
            const { procedureId, terminationDecisionId } =
                await createLiveProcedureWithTerminationDecision({
                    organizationName: uniqueName("Validate repeat Muni"),
                    concedentName: uniqueName("Validate repeat Concedent"),
                    concessionName: uniqueName("Validate repeat Concession"),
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
            const repeat = await getProcedure(
                termination.value.repeatProcedureId as string,
            );
            if (!repeat) {
                throw new Error("Expected the repeat procedure to exist.");
            }

            // Act
            const validation = await validateProcedureForPublishing(repeat);

            // Assert
            expect(
                await openingDecisionTestingRepository.findByProcedureId(
                    repeat.id,
                ),
            ).toBeNull();
            expect(validation.openingDecision).toEqual(success());
        });
    });
});
