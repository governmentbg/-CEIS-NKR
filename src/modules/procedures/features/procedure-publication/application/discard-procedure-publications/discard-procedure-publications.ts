import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { publicationFormService } from "@/building-blocks/publication-forms-shared";
import { ProcedurePublicationStatus } from "../../domain/procedure-publication-status";
import {
    type ProcedurePublicationListRow,
    procedurePublicationReadOnlyRepository,
} from "../../infrastructure/procedure-publication-read-only-repository";
import { procedurePublicationRepository } from "../../infrastructure/procedure-publication-repository";

const liveProcedurePublicationStatuses = new Set<ProcedurePublicationStatus>([
    ProcedurePublicationStatus.Submitting,
    ProcedurePublicationStatus.Submitted,
    ProcedurePublicationStatus.Published,
]);

// Loads the publications a procedure owns — the corrigendum draft an amendment
// authored — and confirms none has reached TED, so the caller may delete them
// before removing the procedure. Refuses once any owned publication is live: a
// notice handed to TED must not be silently discarded. This is a pure read, run
// before the caller opens its transaction, so a validation failure never opens
// one.
export async function loadDiscardableProcedurePublications(
    procedureId: string,
): Promise<Result<{ publications: ProcedurePublicationListRow[] }>> {
    const publications =
        await procedurePublicationReadOnlyRepository.findAllByProcedureId(
            procedureId,
        );

    const hasLivePublication = publications.some((publication) =>
        liveProcedurePublicationStatuses.has(publication.status),
    );
    if (hasLivePublication) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.procedures.errors.amendmentHasLivePublication,
        });
    }

    return success({ publications });
}

// Deletes the given publications together with their backing forms. A
// procedure_publication is FK-restricted from its procedure and its form has no
// cross-module foreign key, so both must be cleared explicitly. Runs inside a
// transaction; a caller that already opened one reuses it, keeping the deletes
// atomic with its own writes. Assumes the publications were already validated
// as discardable.
export async function deleteProcedurePublications(
    publications: readonly ProcedurePublicationListRow[],
): Promise<void> {
    await executeInTransaction(async () => {
        for (const publication of publications) {
            await publicationFormService.deleteForm(
                publication.publicationFormId,
            );
            await procedurePublicationRepository.delete(publication.id);
        }
    });
}
