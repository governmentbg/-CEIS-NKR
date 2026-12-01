import "server-only";

import { str } from "@/building-blocks/application/localization";
import { documentService } from "@/building-blocks/document";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import type { ProcedureDocument } from "../../domain/procedure-document";
import {
    getProcedureDocumentTypeConfig,
    type ProcedureDocumentType,
} from "../../domain/procedure-document-type";
import { procedureDocumentRepository } from "../../infrastructure/procedure-document-repository";

export interface AmendmentProcedureDocumentMerge {
    readonly updatedOriginals: ProcedureDocument[];
    readonly newDocumentIds: string[];
}

export async function buildAmendmentProcedureDocumentMerge({
    amendmentProcedureId,
    originalProcedureId,
}: {
    amendmentProcedureId: string;
    originalProcedureId: string;
}): Promise<Result<AmendmentProcedureDocumentMerge>> {
    const [amendmentDocuments, originalDocuments] = await Promise.all([
        procedureDocumentRepository.findAllByProcedureId(amendmentProcedureId),
        procedureDocumentRepository.findAllByProcedureId(originalProcedureId),
    ]);

    const originalById = new Map(
        originalDocuments.map((document) => [document.id, document]),
    );

    // Snapshotted before the loop below mutates the originals in place: apply-back
    // must not strip the original of the last active document of a required type,
    // the same rule updateProcedureDocumentStatus enforces on a direct delete.
    // Checked against the whole merged set rather than per deleted document, so an
    // amendment that replaces a required document — deleting the copy of the
    // original and adding a new one of the same type — still applies.
    const requiredTypesBeforeMerge = new Set(
        originalDocuments
            .filter(
                (document) =>
                    !document.isDeleted &&
                    getProcedureDocumentTypeConfig(document.type).isRequired,
            )
            .map((document) => document.type),
    );

    const updatedOriginals: ProcedureDocument[] = [];
    const newDocumentIds: string[] = [];
    const movedInTypes: ProcedureDocumentType[] = [];

    for (const document of amendmentDocuments) {
        const sourceId = document.sourceProcedureDocumentId;
        if (sourceId === null) {
            if (!document.isDeleted) {
                newDocumentIds.push(document.id);
                movedInTypes.push(document.type);
            }
            continue;
        }

        const original = originalById.get(sourceId);
        if (!original) {
            return failure({
                kind: failureKind.notFound,
                messageKeyword: str.procedures.errors.procedureDocumentNotFound,
            });
        }

        const applyResult = original.applyAmendmentCopy(document);
        if (!applyResult.isSuccess) {
            return applyResult;
        }
        updatedOriginals.push(original);
    }

    const activeTypesAfterMerge = new Set<ProcedureDocumentType>([
        ...originalDocuments
            .filter((document) => !document.isDeleted)
            .map((document) => document.type),
        ...movedInTypes,
    ]);

    const strippedRequiredType = [...requiredTypesBeforeMerge].find(
        (type) => !activeTypesAfterMerge.has(type),
    );
    if (strippedRequiredType !== undefined) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                str.procedures.errors
                    .procedureDocumentLastRequiredCannotBeDeleted,
        });
    }

    return success({ updatedOriginals, newDocumentIds });
}

// Runs in FK-safe order: updated originals first, then the documents added
// inside the amendment re-parented onto the original, then every leftover
// amendment copy deleted with its entries before the amendment procedure row is
// removed. The copies are deleted last so a blob is judged unreferenced - and
// reclaimed - only after every entry the merge keeps has been written.
export async function saveAmendmentProcedureDocumentMerge({
    merge,
    amendmentProcedureId,
    originalProcedureId,
}: {
    merge: AmendmentProcedureDocumentMerge;
    amendmentProcedureId: string;
    originalProcedureId: string;
}): Promise<void> {
    await executeInTransaction(async () => {
        for (const original of merge.updatedOriginals) {
            await procedureDocumentRepository.save(original);
        }
        for (const documentId of merge.newDocumentIds) {
            await procedureDocumentRepository.reassignToProcedure(
                documentId,
                originalProcedureId,
            );
        }
        const unreferencedDocumentIds =
            await procedureDocumentRepository.deleteByProcedureId(
                amendmentProcedureId,
            );

        for (const documentId of unreferencedDocumentIds) {
            await documentService.deleteById(documentId);
        }
    });
}
