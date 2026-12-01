import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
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
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { AmendmentDecision } from "../../../amendment-decision/domain/amendment-decision";
import { amendmentDecisionRepository } from "../../../amendment-decision/infrastructure/amendment-decision-repository";
// Imported by file path rather than the procedure-documents barrel: that feature
// already depends on the procedure feature, so routing this back-edge through
// its index would make the feature dependency graph cyclic.
import {
    buildAmendmentProcedureDocumentCopies,
    saveProcedureDocuments,
} from "../../../procedure-documents/application/copy-procedure-documents-to-amendment/copy-procedure-documents-to-amendment";
import type { Procedure } from "../../domain/procedure";
import { procedureRepository } from "../../infrastructure/procedure-repository";

// Creates the isolated, editable copy an open procedure is amended through. The
// "only one amendment per procedure" rule is pre-checked here (a repository
// query the entity cannot make) so the expected case returns a localized
// failure; the `@unique` self-FK remains the race-proof guarantee behind it.
// The original's active documents are copied onto the amendment so the concedent
// can edit them in isolation; the copies reuse the shared document blob and
// record a source back-reference for apply-back.
export async function createProcedureAmendmentUseCase(
    original: Procedure,
): Promise<Result<{ amendmentId: string }>> {
    const existingAmendment =
        await procedureRepository.findAmendmentByOriginalId(original.id);
    if (existingAmendment) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.procedures.errors.amendmentAlreadyExists,
        });
    }

    const amendmentResult = original.createAmendment();
    if (!amendmentResult.isSuccess) {
        return amendmentResult;
    }

    const { amendment } = amendmentResult.value;

    const amendmentDecisionResult = AmendmentDecision.create({
        procedureId: amendment.id,
    });
    if (!amendmentDecisionResult.isSuccess) {
        return amendmentDecisionResult;
    }

    const { amendmentDecision } = amendmentDecisionResult.value;

    // Built before the transaction so a copy failure surfaces as a Result
    // without leaving a half-created amendment behind.
    const documentCopiesResult = await buildAmendmentProcedureDocumentCopies({
        sourceProcedureId: original.id,
        amendmentProcedureId: amendment.id,
    });
    if (!documentCopiesResult.isSuccess) {
        return documentCopiesResult;
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.procedure,
        operationType: applicationLogOperationType.createProcedureAmendment,
    });

    await executeInTransaction(async () => {
        // The amendment row is inserted first: the copied documents' procedureId
        // FK is onDelete: Restrict and requires the row to exist.
        await procedureRepository.create(amendment);
        await amendmentDecisionRepository.create(amendmentDecision);
        await saveProcedureDocuments(documentCopiesResult.value.documents);
        await writeLog({ procedureId: original.id, amendmentId: amendment.id });
    });

    return success({ amendmentId: amendment.id });
}
