import "server-only";

import { documentService } from "@/building-blocks/document";
import { type Result, success } from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import type { Procedure } from "../../../procedure";
import type { ProcedureComplaint } from "../../domain/procedure-complaint";
import { procedureComplaintRepository } from "../../infrastructure/procedure-complaint-repository";
import type { FillProcedureComplaintInput } from "./fill-procedure-complaint.validation";

// Sections I-III are written all-or-nothing: fill() either validates every field
// and returns the whole set, or persists nothing.
export async function fillProcedureComplaintUseCase(
    procedureComplaint: ProcedureComplaint,
    procedure: Procedure,
    input: FillProcedureComplaintInput,
): Promise<Result> {
    const enrichedResult = procedure.ensureNotAwaitingEnrichment();
    if (!enrichedResult.isSuccess) {
        return enrichedResult;
    }

    const fillResult = fillProcedureComplaint(procedureComplaint, input);
    if (!fillResult.isSuccess) {
        return fillResult;
    }

    const attachResult = await ensureNewDocumentsBelongToComplaint(
        procedureComplaint,
        fillResult.value.newAdditionalDocumentIds,
    );
    if (!attachResult.isSuccess) {
        return attachResult;
    }

    await executeInTransaction(async () => {
        await procedureComplaintRepository.update(procedureComplaint);
    });

    return success();
}

// Runs fill() and reports which accompanying documents it attached for the
// first time, so the caller can prove those were uploaded for this complaint.
// Shared with publishing, which submits the same form.
export function fillProcedureComplaint(
    procedureComplaint: ProcedureComplaint,
    input: FillProcedureComplaintInput,
): Result<{ newAdditionalDocumentIds: readonly string[] }> {
    const attachedDocumentIds = new Set(
        procedureComplaint.additionalDocuments.map(
            (document) => document.documentId,
        ),
    );

    const fillResult = procedureComplaint.fill({
        complainantType: input.complainantType,
        complainantName: input.complainantName,
        complainantRepresentative: input.complainantRepresentative,
        isParticipant: input.isParticipant,
        complaintRegNumber: input.complaintRegNumber,
        complaintSubmitDate: input.complaintSubmitDate,
        complaintReceiptDate: input.complaintReceiptDate,
        reviewBody: input.reviewBody,
        complaintSubject: input.complaintSubject,
        complaintDocumentId: input.complaintDocumentId,
        additionalDocumentIds: input.additionalDocumentIds,
    });
    if (!fillResult.isSuccess) {
        return fillResult;
    }

    return success({
        newAdditionalDocumentIds: input.additionalDocumentIds.filter(
            (documentId) => !attachedDocumentIds.has(documentId),
        ),
    });
}

// A complaint's PDF is uploaded under this complaint's id as its scope, so
// matching that scope is what proves the document was uploaded for this
// complaint. Without it the form could name any document id in the registry and
// the complaint would hand it out through its own download action.
export async function ensureNewDocumentsBelongToComplaint(
    procedureComplaint: ProcedureComplaint,
    newDocumentIds: readonly string[],
): Promise<Result> {
    const attachResults = await Promise.all(
        newDocumentIds.map((documentId) =>
            documentService.validateForAttach({
                documentId,
                scopeId: procedureComplaint.id,
            }),
        ),
    );

    const failedResult = attachResults.find((result) => !result.isSuccess);

    return failedResult ?? success();
}
