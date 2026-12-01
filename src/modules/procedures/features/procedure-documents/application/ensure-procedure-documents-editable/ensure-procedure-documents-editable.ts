import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { findProcedureAmendmentId, type Procedure } from "../../../procedure";

export async function ensureProcedureDocumentsAddable(
    procedure: Procedure,
): Promise<Result> {
    const enrichedResult = procedure.ensureNotAwaitingEnrichment();
    if (!enrichedResult.isSuccess) {
        return enrichedResult;
    }

    return ensureProcedureDocumentsAddableIgnoringEnrichment(procedure);
}

// The documents page renders the actions a pending enrichment blocks, disabled
// with the reason, so it asks what would be allowed once the record is enriched.
export async function ensureProcedureDocumentsAddableIgnoringEnrichment(
    procedure: Procedure,
): Promise<Result> {
    if (procedure.isAmendment) {
        return success();
    }

    const amendmentId = await findProcedureAmendmentId(procedure.id);
    if (amendmentId !== null) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                str.procedures.errors.procedureDocumentsLockedByAmendment,
        });
    }

    return success();
}

export async function ensureExistingProcedureDocumentsEditable(
    procedure: Procedure,
): Promise<Result> {
    const addableResult = await ensureProcedureDocumentsAddable(procedure);
    if (!addableResult.isSuccess) {
        return addableResult;
    }

    return procedure.ensureExistingDocumentsEditable();
}
