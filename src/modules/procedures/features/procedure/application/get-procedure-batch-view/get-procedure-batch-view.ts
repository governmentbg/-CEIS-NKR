import "server-only";

import { cache } from "react";

import { documentService } from "@/building-blocks/document";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import type { ProcedureBatchStatus } from "../../domain/procedure-batch-status";
import { isEndedProcedureStatus } from "../../domain/procedure-status";
import type { ProcedureBatchProcedureRow } from "../../infrastructure/models/procedure-read-models";
import { procedureBatchReadOnlyRepository } from "../../infrastructure/procedure-batch-read-only-repository";

export type ProcedureBatchClosingDocumentView = {
    readonly id: string;
    readonly name: string;
};

export type ProcedureBatchView = {
    readonly id: string;
    readonly publicationNumber: string;
    readonly concedentOrganizationId: string;
    readonly status: ProcedureBatchStatus;
    readonly closedOn: Date | null;
    readonly closingDocument: ProcedureBatchClosingDocumentView | null;
    readonly procedures: readonly ProcedureBatchProcedureRow[];
    /** Whether every procedure in the file has ended, which is what the close action still needs a document for. */
    readonly isClosable: boolean;
};

// The registry file a procedure belongs to, as its "Партида" page, the step
// completion marker and the closing-document download all read it. Memoized per
// request because the workspace layout reaches it through step completion and
// the page reads it again in the same pass. It authorizes itself for that
// reason — by the file's concedent, the same rule the batch actions apply —
// because the layout is the caller, and the layout does not authorize.
export const getProcedureBatchView = cache(
    async (procedureId: string): Promise<ProcedureBatchView | null> => {
        const batch =
            await procedureBatchReadOnlyRepository.findViewByProcedureId(
                procedureId,
            );

        if (!batch) {
            return null;
        }

        await procedureAuthorizationService.canManageProcedureBatch(batch.id);

        const closingDocument =
            batch.closingDocumentId === null
                ? null
                : await documentService.findNameAndScopeById(
                      batch.closingDocumentId,
                  );

        return {
            id: batch.id,
            publicationNumber: batch.publicationNumber,
            concedentOrganizationId: batch.concedentOrganizationId,
            status: batch.status,
            closedOn: batch.closedOn,
            closingDocument:
                batch.closingDocumentId !== null && closingDocument
                    ? {
                          id: batch.closingDocumentId,
                          name: closingDocument.name,
                      }
                    : null,
            procedures: batch.procedures,
            isClosable: batch.procedures.every((procedure) =>
                isEndedProcedureStatus(procedure.status),
            ),
        };
    },
);
