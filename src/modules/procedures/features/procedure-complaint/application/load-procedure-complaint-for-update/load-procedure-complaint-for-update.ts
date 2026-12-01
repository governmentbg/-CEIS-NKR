import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { getProcedureForUpdate, type Procedure } from "../../../procedure";
import type { ProcedureComplaint } from "../../domain/procedure-complaint";
import { procedureComplaintRepository } from "../../infrastructure/procedure-complaint-repository";

type ProcedureComplaintForUpdate = {
    readonly procedureComplaint: ProcedureComplaint;
    readonly procedure: Procedure;
};

// The aggregates a publish, a decision or a ruling writes, re-read under lock
// inside the caller's transaction. The copies the Server Action authorized were
// read before the lock, so a concurrent request that already committed the same
// write is invisible on them; re-reading after the lock is what lets the entity
// checks (FILLED, files already attached) reject the second request instead of
// letting it publish twice or attach the same file twice.
export async function loadProcedureComplaintForUpdate({
    procedureComplaintId,
    procedureId,
}: {
    readonly procedureComplaintId: string;
    readonly procedureId: string;
}): Promise<Result<ProcedureComplaintForUpdate>> {
    await procedureComplaintRepository.lockByProcedureId(procedureId);

    const [procedureComplaint, procedure] = await Promise.all([
        procedureComplaintRepository.findById(procedureComplaintId),
        getProcedureForUpdate(procedureId),
    ]);

    if (!procedureComplaint || !procedure) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    return success({ procedureComplaint, procedure });
}
