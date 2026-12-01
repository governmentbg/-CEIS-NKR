import { describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { withExclusiveSequenceCounters } from "@/tests/integration/sequence-counter-lock";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { closeBatchWithCompleteReport } from "../../../procedure-batch-closing-report/tests/integration/closing-report-initial-data-factory";
import { createComplaintPdfDocument } from "../../../procedure-complaint/tests/integration/procedure-complaint-initial-data-factory";
import { RepeatProcedureConditionType } from "../../../termination-decision/domain/repeat-procedure-condition-type";
import { TerminationDecisionType } from "../../../termination-decision/domain/termination-decision-type";
import {
    createLiveProcedureWithTerminationDecision,
    reachSigned,
} from "../../../termination-decision/tests/integration/termination-decision-initial-data-factory";
import { isProcedureBatchOpen } from "../../application/is-procedure-batch-open/is-procedure-batch-open";
import { openProcedureSubmission } from "../../application/open-procedure-submission/open-procedure-submission";
import { terminateProcedureAction } from "../../application/terminate-procedure/terminate-procedure.action";
import { ProcedureStatus } from "../../domain/procedure-status";
import {
    createConcedentOfficer,
    createProcedureForOfficer,
} from "./procedure-initial-data-factory";
import { procedureTestingRepository } from "./procedure-testing-repository";

type LiveProcedureInBatch = {
    readonly procedureId: string;
    readonly organizationId: string;
    readonly employeeUserId: string;
    readonly terminationDecisionId: string;
    readonly batchId: string;
};

// A procedure open for submission, entered in its own registry file, with a
// fresh termination decision — the state every batch spec starts from.
async function createLiveProcedureInBatch(
    label: string,
): Promise<LiveProcedureInBatch> {
    const live = await createLiveProcedureWithTerminationDecision({
        organizationName: uniqueName(`Batch ${label} Muni`),
        concedentName: uniqueName(`Batch ${label} Concedent`),
        concessionName: uniqueName(`Batch ${label} Concession`),
    });
    const procedure = await procedureTestingRepository.findById(
        live.procedureId,
    );
    if (!procedure?.batchId) {
        throw new Error("Expected the open procedure to be in a batch.");
    }

    return {
        procedureId: live.procedureId,
        organizationId: live.organizationId,
        employeeUserId: live.employeeUserId,
        terminationDecisionId: live.terminationDecisionId,
        batchId: procedure.batchId,
    };
}

// The file after its only procedure was terminated: every procedure in it has
// ended, so the file is closable once a document is attached.
async function createEndedBatch(label: string): Promise<LiveProcedureInBatch> {
    const live = await createLiveProcedureInBatch(label);
    await reachSigned(live.terminationDecisionId);
    expectSuccessResult(
        await terminateProcedureAction({ procedureId: live.procedureId }),
    );

    return live;
}

// The file after a terminate-and-repeat decision: the original has ended and
// the repeat sits in it as a draft.
async function createBatchWithDraftRepeat(
    label: string,
): Promise<LiveProcedureInBatch & { readonly repeatProcedureId: string }> {
    const live = await createLiveProcedureInBatch(label);
    await reachSigned(live.terminationDecisionId, {
        terminationDecisionType:
            TerminationDecisionType.TerminateAndRepeatProcedure,
        repeatProcedureConditionType:
            RepeatProcedureConditionType.SameConditionsExceptDeadlines,
    });
    const terminateResult = await terminateProcedureAction({
        procedureId: live.procedureId,
    });
    expectSuccessResult(terminateResult);
    const repeatProcedureId = terminateResult.value.repeatProcedureId;
    if (!repeatProcedureId) {
        throw new Error("Expected the termination to create a repeat.");
    }

    return { ...live, repeatProcedureId };
}

// A closing document uploaded under the file's id as its scope, through the
// same presigned-upload and create actions the drop zone runs.
function createClosingDocument(batchId: string) {
    return createComplaintPdfDocument(batchId);
}

describe("openProcedureSubmission", { timeout: 180_000 }, () => {
    describe("success", () => {
        it("enters a repeat procedure in the registry file it continues without opening a new one", async () => {
            // Arrange
            const { batchId, repeatProcedureId } =
                await createBatchWithDraftRepeat("RepeatOpen");
            await procedureTestingRepository.setStatusAndSubmissionDeadline(
                repeatProcedureId,
                ProcedureStatus.PendingPublication,
                null,
            );
            await withExclusiveSequenceCounters(async () => {
                const sequenceBefore =
                    await procedureTestingRepository.findProcedureLotSequenceValue();

                // Act
                const result = await openProcedureSubmission(
                    repeatProcedureId,
                    new Date("2026-07-11T00:00:00.000Z"),
                );

                // Assert
                expectSuccessResult(result);
                const repeat =
                    await procedureTestingRepository.findById(
                        repeatProcedureId,
                    );
                expect(repeat?.status).toBe(ProcedureStatus.Open);
                expect(repeat?.batchId).toBe(batchId);
                expect(
                    await procedureTestingRepository.findProcedureLotSequenceValue(),
                ).toBe(sequenceBefore);
            });
        });
    });

    describe("failure", () => {
        it("refuses to open a repeat whose registry file has been closed", async () => {
            // Arrange
            const { batchId, repeatProcedureId } =
                await createBatchWithDraftRepeat("RepeatClosed");
            await procedureTestingRepository.setStatusAndSubmissionDeadline(
                repeatProcedureId,
                ProcedureStatus.PendingPublication,
                null,
            );
            const { documentId } = await createClosingDocument(batchId);
            await procedureTestingRepository.markBatchClosed(
                batchId,
                documentId,
            );

            // Act
            const result = await openProcedureSubmission(
                repeatProcedureId,
                new Date("2026-07-11T00:00:00.000Z"),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.batchClosed,
            );
            const repeat =
                await procedureTestingRepository.findById(repeatProcedureId);
            expect(repeat?.status).toBe(ProcedureStatus.PendingPublication);
        });
    });
});

describe("isProcedureBatchOpen", { timeout: 180_000 }, () => {
    describe("success", () => {
        it("returns true for a procedure whose batch is open", async () => {
            // Arrange
            const { procedureId } =
                await createLiveProcedureInBatch("IsOpenLive");

            // Act
            const isOpen = await isProcedureBatchOpen(procedureId);

            // Assert
            expect(isOpen).toBe(true);
        });

        it("returns false for a procedure whose batch is closed", async () => {
            // Arrange
            const { procedureId } = await createEndedBatch("IsOpenClosed");
            await closeBatchWithCompleteReport(procedureId);

            // Act
            const isOpen = await isProcedureBatchOpen(procedureId);

            // Assert
            expect(isOpen).toBe(false);
        });

        it("returns false for a procedure that is in no batch", async () => {
            // Arrange
            await createConcedentOfficer({
                organizationName: uniqueName("Batch IsOpenNone Muni"),
                concedentName: uniqueName("Batch IsOpenNone Concedent"),
            });
            const { procedureId } = await createProcedureForOfficer({
                concessionName: uniqueName("Batch IsOpenNone Concession"),
            });

            // Act
            const isOpen = await isProcedureBatchOpen(procedureId);

            // Assert
            expect(isOpen).toBe(false);
        });
    });

    describe("failure", () => {
        it("rejects an officer of another organization", async () => {
            // Arrange
            const { procedureId } =
                await createLiveProcedureInBatch("IsOpenTenant");
            await createConcedentOfficer({
                organizationName: uniqueName("Batch IsOpen Other Muni"),
                concedentName: uniqueName("Batch IsOpen Other Concedent"),
            });

            // Act / Assert
            await expect(isProcedureBatchOpen(procedureId)).rejects.toThrow();
        });
    });
});
