import {
    getProcedureDocumentTypeConfig,
    ProcedureDocumentType,
} from "../domain/procedure-document-type";
import type { ProcedureDocumentListItem } from "../infrastructure/procedure-document-read-only-repository";

export type ProcedureDocumentSection = {
    readonly type: ProcedureDocumentType;
    readonly isRequired: boolean;
    readonly documents: readonly ProcedureDocumentListItem[];
};

const orderedTypes = Object.values(ProcedureDocumentType);

/**
 * Required types are always listed so the operator can see what is still
 * missing; the rest appear only once they hold a document.
 */
export function toProcedureDocumentSections(
    documents: readonly ProcedureDocumentListItem[],
): readonly ProcedureDocumentSection[] {
    return orderedTypes.flatMap((type) => {
        const isRequired = getProcedureDocumentTypeConfig(type).isRequired;
        const documentsOfType = documents.filter(
            (document) => document.type === type,
        );

        if (!isRequired && documentsOfType.length === 0) {
            return [];
        }

        return [{ type, isRequired, documents: documentsOfType }];
    });
}

/**
 * Single-instance types drop out of the picker once they hold a document,
 * because uploading another would silently replace it with a new version
 * instead of creating a sibling.
 */
export function toAvailableProcedureDocumentTypes(
    documents: readonly ProcedureDocumentListItem[],
): readonly ProcedureDocumentType[] {
    const usedTypes = new Set(documents.map((document) => document.type));

    return orderedTypes.filter(
        (type) =>
            getProcedureDocumentTypeConfig(type).isMultiple ||
            !usedTypes.has(type),
    );
}

/**
 * The last remaining document of a required type cannot be deleted, so the
 * menu hides the action instead of offering a call that always fails.
 */
export function canDeleteProcedureDocument(
    document: ProcedureDocumentListItem,
    documentsOfSameType: readonly ProcedureDocumentListItem[],
): boolean {
    if (!getProcedureDocumentTypeConfig(document.type).isRequired) {
        return true;
    }

    return documentsOfSameType.length > 1;
}
