import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    type ApplicationLogOperationType,
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
} from "@/building-blocks/application-log";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransactionForResult } from "@/building-blocks/infrastructure/database";
// Imported by file path rather than the concession-documents barrel: that feature
// already depends on the concession feature, so routing this back-edge through
// its index would make the feature dependency graph cyclic.
import {
    buildAmendmentConcessionDocumentCopies,
    saveConcessionDocuments,
} from "../../../concession-documents/application/copy-concession-documents-to-amendment/copy-concession-documents-to-amendment";
import type { Concession } from "../../domain/concession";
import { concessionRepository } from "../../infrastructure/concession-repository";

// Creates the isolated, editable copy an in-force concession is amended through.
// The "only one amendment per concession" rule is pre-checked here (a repository
// query the entity cannot make) so the expected case returns a localized failure;
// the `@unique` self-FK remains the race-proof guarantee behind it. The original's
// active non-termination documents are copied onto the amendment so the concedent
// can edit them in isolation; the copies reuse the shared document blob and record
// a source back-reference for apply-back.
//
// The insert takes the original's row lock and re-reads it before writing — the
// same lock terminate-concession holds while it checks for an amendment. Without
// it the two interleave and an amendment lands on a concession that has just been
// terminated, which is the state that termination check exists to prevent.
export function createConcessionAmendmentUseCase(
    original: Concession,
): Promise<Result<{ amendmentId: string }>> {
    return createAmendmentCopy(original, {
        createCopy: (concession) => concession.createAmendment(),
        operationType: applicationLogOperationType.createConcessionAmendment,
    });
}

// The same copy, created for a migrated ЗПБ or ЗВ concession still awaiting
// enrichment, which an ordinary amendment is refused for.
export function createConcessionEnrichmentWorkingCopyUseCase(
    original: Concession,
): Promise<Result<{ amendmentId: string }>> {
    return createAmendmentCopy(original, {
        createCopy: (concession) => concession.createEnrichmentWorkingCopy(),
        operationType:
            applicationLogOperationType.createConcessionEnrichmentWorkingCopy,
    });
}

interface AmendmentCopyOptions {
    readonly createCopy: (
        original: Concession,
    ) => Result<{ amendment: Concession }>;
    readonly operationType: ApplicationLogOperationType;
}

async function createAmendmentCopy(
    original: Concession,
    { createCopy, operationType }: AmendmentCopyOptions,
): Promise<Result<{ amendmentId: string }>> {
    const existingAmendment =
        await concessionRepository.findAmendmentByOriginalId(original.id);
    if (existingAmendment) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.concessions.errors.amendmentAlreadyExists,
        });
    }

    const amendmentResult = createCopy(original);
    if (!amendmentResult.isSuccess) {
        return amendmentResult;
    }

    const { amendment } = amendmentResult.value;

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.concession,
        operationType,
    });

    return executeInTransactionForResult(async () => {
        const lockedOriginal = await concessionRepository.findByIdForUpdate(
            original.id,
        );
        if (!lockedOriginal) {
            return failure({
                kind: failureKind.notFound,
                messageKeyword: str.concessions.errors.notFound,
            });
        }

        const lockedCopyResult = createCopy(lockedOriginal);
        if (!lockedCopyResult.isSuccess) {
            return lockedCopyResult;
        }

        const concurrentAmendment =
            await concessionRepository.findAmendmentByOriginalId(original.id);
        if (concurrentAmendment) {
            return failure({
                kind: failureKind.state,
                messageKeyword: str.concessions.errors.amendmentAlreadyExists,
            });
        }

        // Built under the lock the document writes take too, so a document
        // written to the original cannot land between the copy and the insert
        // and leave the amendment without it. A copy failure rolls the
        // transaction back before anything is written.
        const documentCopiesResult =
            await buildAmendmentConcessionDocumentCopies({
                sourceConcessionId: original.id,
                amendmentConcessionId: amendment.id,
            });
        if (!documentCopiesResult.isSuccess) {
            return documentCopiesResult;
        }

        // The amendment row is inserted first: the copied documents' concessionId
        // FK is onDelete: Restrict and requires the row to exist.
        await concessionRepository.create(amendment);
        await saveConcessionDocuments(documentCopiesResult.value.documents);
        await writeLog({
            concessionId: original.id,
            amendmentId: amendment.id,
        });

        return success({ amendmentId: amendment.id });
    });
}
