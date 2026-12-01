import "server-only";

import { str } from "@/building-blocks/application/localization";
import { documentService } from "@/building-blocks/document";
import type { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import type { ConcessionDocument } from "../../domain/concession-document";
import {
    type ConcessionDocumentType,
    getRequiredConcessionDocumentTypes,
} from "../../domain/concession-document-type";
import { concessionDocumentRepository } from "../../infrastructure/concession-document-repository";

export interface AmendmentConcessionDocumentMerge {
    readonly updatedOriginals: ConcessionDocument[];
    readonly newDocumentIds: string[];
}

export async function buildAmendmentConcessionDocumentMerge({
    amendmentConcessionId,
    originalConcessionId,
    law,
}: {
    amendmentConcessionId: string;
    originalConcessionId: string;
    law: ConcessionLaw;
}): Promise<Result<AmendmentConcessionDocumentMerge>> {
    const [amendmentDocuments, originalDocuments] = await Promise.all([
        concessionDocumentRepository.findAllByConcessionId(
            amendmentConcessionId,
        ),
        concessionDocumentRepository.findAllByConcessionId(
            originalConcessionId,
        ),
    ]);

    const originalById = new Map(
        originalDocuments.map((document) => [document.id, document]),
    );

    // Snapshotted before the loop below mutates the originals in place: apply-back
    // must not strip the original of the last active document of a type its law
    // requires. Checked against the whole merged set rather than per deleted
    // document, so an amendment that replaces a required document — deleting the
    // copy of the original and adding a new one of the same type — still applies.
    // The award-notice required set is the one that matters here: what must
    // survive apply-back is what the published register entry has to carry. The
    // amendment's own required documents were checked by the publish gate.
    const requiredTypes = new Set(getRequiredConcessionDocumentTypes(law));
    const requiredTypesBeforeMerge = new Set(
        originalDocuments
            .filter(
                (document) =>
                    !document.isDeleted && requiredTypes.has(document.type),
            )
            .map((document) => document.type),
    );

    const updatedOriginals: ConcessionDocument[] = [];
    const newDocumentIds: string[] = [];
    const movedInTypes: ConcessionDocumentType[] = [];

    for (const document of amendmentDocuments) {
        const sourceId = document.sourceConcessionDocumentId;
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
                messageKeyword: str.concessions.errors.documentNotFound,
            });
        }

        const applyResult = original.applyAmendmentCopy(document);
        if (!applyResult.isSuccess) {
            return applyResult;
        }
        updatedOriginals.push(original);
    }

    const activeTypesAfterMerge = new Set<ConcessionDocumentType>([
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
                str.concessions.errors.documentLastRequiredCannotBeDeleted,
        });
    }

    return success({ updatedOriginals, newDocumentIds });
}

// Runs in FK-safe order: updated originals first, then the documents added inside
// the amendment re-parented onto the original, then every leftover amendment copy
// deleted with its entries before the amendment concession row is removed (the
// ConcessionDocument FK is onDelete: Restrict). The copies are deleted last so a
// blob is judged unreferenced — and reclaimed — only after every entry the merge
// keeps has been written.
export async function saveAmendmentConcessionDocumentMerge({
    merge,
    amendmentConcessionId,
    originalConcessionId,
}: {
    merge: AmendmentConcessionDocumentMerge;
    amendmentConcessionId: string;
    originalConcessionId: string;
}): Promise<void> {
    await executeInTransaction(async () => {
        for (const original of merge.updatedOriginals) {
            await concessionDocumentRepository.save(original);
        }
        for (const documentId of merge.newDocumentIds) {
            await concessionDocumentRepository.reassignToConcession(
                documentId,
                originalConcessionId,
            );
        }
        const unreferencedDocumentIds =
            await concessionDocumentRepository.deleteByConcessionId(
                amendmentConcessionId,
            );

        for (const documentId of unreferencedDocumentIds) {
            await documentService.deleteById(documentId);
        }
    });
}
