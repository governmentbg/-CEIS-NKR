import "server-only";

import type { Procedure } from "../../procedure";
import {
    type ProcedurePublicationListRow,
    procedurePublicationReadOnlyRepository,
} from "../infrastructure/procedure-publication-read-only-repository";

export interface ProcedurePublicationLinks {
    // The publication-owning procedure's rows (the original's notice history,
    // read through the amendment self-relation): the notice first, then
    // corrigenda in creation order.
    readonly owningLinks: ProcedurePublicationListRow[];
    // The procedure's own rows when it is an amendment (its in-flight
    // corrigendum); empty when the procedure owns its publications directly.
    readonly ownLinks: ProcedurePublicationListRow[];
    // `owningLinks` followed by `ownLinks` — the full list a publication page
    // renders.
    readonly links: ProcedurePublicationListRow[];
}

// Resolves the publications a procedure's publication page lists. An amendment
// reads the original's history through `publicationOwningProcedureId` and
// appends its own in-flight corrigendum; any other procedure owns its
// publications directly.
export async function resolveProcedurePublicationLinks(
    procedure: Procedure,
): Promise<ProcedurePublicationLinks> {
    const owningProcedureId = procedure.publicationOwningProcedureId;
    const ownsItsPublications = owningProcedureId === procedure.id;

    const [owningLinks, ownLinks] = await Promise.all([
        procedurePublicationReadOnlyRepository.findAllByProcedureId(
            owningProcedureId,
        ),
        ownsItsPublications
            ? Promise.resolve<ProcedurePublicationListRow[]>([])
            : procedurePublicationReadOnlyRepository.findAllByProcedureId(
                  procedure.id,
              ),
    ]);

    return { owningLinks, ownLinks, links: [...owningLinks, ...ownLinks] };
}
