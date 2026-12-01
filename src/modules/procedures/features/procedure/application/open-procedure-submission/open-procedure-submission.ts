import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransactionForResult } from "@/building-blocks/infrastructure/database";
import { publicationNumberSequenceRepository } from "@/building-blocks/infrastructure/publication-numbering";
import { getConcedentOrganizationNameAndType } from "@/modules/core/contract";
import type { Procedure } from "../../domain/procedure";
import { ProcedureBatch } from "../../domain/procedure-batch";
import { ProcedureStatus } from "../../domain/procedure-status";
import { procedureBatchRepository } from "../../infrastructure/procedure-batch-repository";
import { procedureRepository } from "../../infrastructure/procedure-repository";

// The single, registry-wide counter every procedure Lot ID draws its sequence
// number from. Persisted as the counter row key, so it must stay stable.
const procedureLotSequenceName = "procedure";

// Both the already-open guard and the allocation condition read the procedure
// under its row lock inside the transaction that allocates and stamps, so two
// simultaneous deliveries of the publication event cannot both find it unopened
// and without a registry file: the second waits for the first to commit and
// then sees the file it opened. A burnt sequence value is a permanent gap in a
// nationally numbered register.
//
// For result, not the plain transaction variant: a failure Result is an ordinary
// return value that would commit the allocation the failing call already made.
// The rollback is what keeps a refused open — a stale event finding the
// procedure back in Draft, an unmapped concedent type — from spending a sequence
// value and leaving a registry file no procedure is entered in.
export async function openProcedureSubmission(
    procedureId: string,
    publishedAt: Date,
): Promise<Result> {
    return executeInTransactionForResult(async () => {
        const procedure =
            await procedureRepository.findByIdForUpdate(procedureId);

        if (!procedure) {
            return failure({
                kind: failureKind.notFound,
                messageKeyword: str.procedures.errors.notFound,
            });
        }

        // A redelivered publication event finds the procedure already open:
        // opening is idempotent, and no second registry file or sequence
        // number is allocated.
        if (procedure.status === ProcedureStatus.Open) {
            return success();
        }

        const concedent = await getConcedentOrganizationNameAndType(
            procedure.concedentOrganizationId,
        );

        if (!concedent) {
            return failure({
                kind: failureKind.notFound,
                messageKeyword: str.procedures.errors.notFound,
            });
        }

        const batchResult = procedure.requiresBatch
            ? await openBatch(procedure, concedent.concedentType, publishedAt)
            : await ensureBatchOpen(procedure);

        if (!batchResult.isSuccess) {
            return batchResult;
        }

        const openResult = procedure.open({
            batchId: batchResult.value,
        });

        if (!openResult.isSuccess) {
            return openResult;
        }

        await procedureRepository.update(procedure);

        return success();
    });
}

// An original opens a new registry file: the counter is drawn and the file
// created inside the same transaction that opens the procedure, so a refused
// open rolls both back.
async function openBatch(
    procedure: Procedure,
    concedentType: string,
    publishedAt: Date,
): Promise<Result<string>> {
    const sequence = await publicationNumberSequenceRepository.nextValue(
        procedureLotSequenceName,
    );

    const batchResult = ProcedureBatch.open({
        concedentOrganizationId: procedure.concedentOrganizationId,
        concedentType,
        isJointProcedure: procedure.isJointProcedure,
        concessionSubjectType: procedure.concessionSubjectType,
        isAboveEuropeanThreshold: procedure.isAboveEuropeanThreshold,
        sequence,
        publishedAt,
    });

    if (!batchResult.isSuccess) {
        return batchResult;
    }

    const { procedureBatch } = batchResult.value;
    await procedureBatchRepository.create(procedureBatch);

    return success(procedureBatch.id);
}

// A repeat continues the file it was created in and allocates nothing. A batch
// cannot be closed while a repeat is still a draft or pending, so a closed one
// here means the data was edited by hand; refusing turns that into a logged
// failure rather than a procedure running under a closed file.
async function ensureBatchOpen(procedure: Procedure): Promise<Result<null>> {
    const batch = procedure.batchId
        ? await procedureBatchRepository.findById(procedure.batchId)
        : null;

    if (!batch) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.batchNotFound,
        });
    }

    if (!batch.isOpen) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.procedures.errors.batchClosed,
        });
    }

    return success(null);
}
