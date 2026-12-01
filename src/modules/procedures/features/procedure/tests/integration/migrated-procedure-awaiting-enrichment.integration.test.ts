import { describe, expect, it } from "vitest";

import { keywords } from "@/building-blocks/domain/domain-keywords";
import type { Result } from "@/building-blocks/domain/result";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { createConcessionaireSelectionDecisionAction } from "../../../concessionaire-selection-decision/application/create-concessionaire-selection-decision/create-concessionaire-selection-decision.action";
import { ConcessionaireSelectionDecisionKind } from "../../../concessionaire-selection-decision/domain/concessionaire-selection-decision-kind";
import { createProcedureComplaintAction } from "../../../procedure-complaint/application/create-procedure-complaint/create-procedure-complaint.action";
import { createTerminationDecisionAction } from "../../../termination-decision/application/create-termination-decision/create-termination-decision.action";
import { createProcedureAmendmentAction } from "../../application/create-procedure-amendment/create-procedure-amendment.action";
import { ProcedureStatus } from "../../domain/procedure-status";
import {
    createConcedentOfficer,
    createMigratedOpenProcedureForOfficer,
} from "./procedure-initial-data-factory";
import { procedureTestingRepository } from "./procedure-testing-repository";

const pastDeadline = new Date("2025-03-14T09:00:00.000Z");

async function createMigratedProcedure(
    label: string,
    status: typeof ProcedureStatus.Open | typeof ProcedureStatus.Suspended,
): Promise<string> {
    await createConcedentOfficer({
        organizationName: uniqueName(`Awaiting ${label} Municipality`),
        concedentName: uniqueName(`Awaiting ${label} Concedent`),
    });
    const { procedureId } = await createMigratedOpenProcedureForOfficer({
        concessionName: uniqueName(`Awaiting ${label} Concession`),
        status,
        submissionDeadline: pastDeadline,
    });

    return procedureId;
}

describe("actions on a migrated procedure awaiting enrichment", () => {
    describe("success", () => {
        it("lets a complaint be lodged once the basic data is enriched", async () => {
            // Arrange
            const procedureId = await createMigratedProcedure(
                "Enriched",
                ProcedureStatus.Open,
            );
            await procedureTestingRepository.stampBasicDataEnriched(
                procedureId,
            );

            // Act
            const result = await createProcedureComplaintAction({
                procedureId,
            });

            // Assert
            expectSuccessResult(result);
        });
    });

    describe("failure", () => {
        it.each([
            {
                action: "lodging a complaint",
                status: ProcedureStatus.Open,
                act: (procedureId: string): Promise<Result<unknown>> =>
                    createProcedureComplaintAction({ procedureId }),
            },
            {
                action: "starting an amendment",
                status: ProcedureStatus.Open,
                act: (procedureId: string): Promise<Result<unknown>> =>
                    createProcedureAmendmentAction({ procedureId }),
            },
            {
                action: "creating a termination decision",
                status: ProcedureStatus.Open,
                act: (procedureId: string): Promise<Result<unknown>> =>
                    createTerminationDecisionAction({ procedureId }),
            },
            {
                action: "creating a concessionaire selection decision",
                status: ProcedureStatus.Open,
                act: (procedureId: string): Promise<Result<unknown>> =>
                    createConcessionaireSelectionDecisionAction({
                        procedureId,
                        kind: ConcessionaireSelectionDecisionKind.FirstRanked,
                    }),
            },
        ])("refuses $action", async ({ action, status, act }) => {
            // Arrange
            const procedureId = await createMigratedProcedure(action, status);

            // Act
            const result = await act(procedureId);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.migratedRecord.errors.awaitingEnrichment,
            );
            const row = await procedureTestingRepository.findById(procedureId);
            expect(row?.status).toBe(status);
        });
    });
});
