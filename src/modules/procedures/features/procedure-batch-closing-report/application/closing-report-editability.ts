import { str } from "@/building-blocks/application/localization";
import {
    type FailureResult,
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { ProcedureBatchStatus, type ProcedureBatchView } from "../../procedure";
import type { ClosingReportSource } from "./closing-report-source";

export interface ClosingReportEditabilityScope {
    readonly batch: Pick<ProcedureBatchView, "status">;
    readonly source: ClosingReportSource | null;
    readonly isLatestProcedure: boolean;
}

// The report is the file's, so it is edited — and the file closed — from one
// place: the batch page of the procedure whose ending made the file closable.
// The other procedures of the file show it read-only.
export function ensureClosingReportEditable(
    scope: ClosingReportEditabilityScope,
): Result<{ source: ClosingReportSource }> {
    if (scope.batch.status !== ProcedureBatchStatus.Open) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.procedures.errors.batchNotOpen,
        });
    }

    if (scope.source === null) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.procedures.errors.batchNotClosable,
        });
    }

    if (!scope.isLatestProcedure) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.procedures.errors.closingReportNotEditable,
        });
    }

    return success({ source: scope.source });
}

export function closingReportBatchNotFound(): FailureResult {
    return failure({
        kind: failureKind.notFound,
        messageKeyword: str.procedures.errors.batchNotFound,
    });
}

export function isClosingReportEditable(
    scope: ClosingReportEditabilityScope,
): boolean {
    return ensureClosingReportEditable(scope).isSuccess;
}
