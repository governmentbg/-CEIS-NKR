import "server-only";

import type { Concession } from "../../concession";
import {
    type ConcessionPublicationListRow,
    concessionPublicationReadOnlyRepository,
} from "../infrastructure/concession-publication-read-only-repository";

export interface ConcessionPublicationLinks {
    // The publication-owning concession's rows (the original's notice history,
    // read through the amendment self-relation): the award notice first, then
    // every amendment notice an applied amendment left behind, in creation order.
    readonly owningLinks: ConcessionPublicationListRow[];
    // The concession's own rows when it is an amendment (its in-flight amendment
    // notice); empty when the concession owns its publications directly.
    readonly ownLinks: ConcessionPublicationListRow[];
    // `owningLinks` followed by `ownLinks` — the full list a publication page
    // renders.
    readonly links: ConcessionPublicationListRow[];
}

// The concession whose publication history a screen should read. An amendment
// owns only the notice it is authoring; the published history stays on the
// original, where each notice sits in the terminal Published state and cannot be
// copied.
export function resolvePublicationOwningConcessionId(
    concession: Concession,
): string {
    return concession.amendmentOfConcessionId ?? concession.id;
}

// Resolves the publications a concession's publication page lists. An amendment
// reads the original's history and appends its own in-flight amendment notice;
// any other concession owns its publications directly.
export async function resolveConcessionPublicationLinks(
    concession: Concession,
): Promise<ConcessionPublicationLinks> {
    const owningConcessionId = resolvePublicationOwningConcessionId(concession);
    const ownsItsPublications = owningConcessionId === concession.id;

    const [owningLinks, ownLinks] = await Promise.all([
        concessionPublicationReadOnlyRepository.findAllByConcessionId(
            owningConcessionId,
        ),
        ownsItsPublications
            ? Promise.resolve<ConcessionPublicationListRow[]>([])
            : concessionPublicationReadOnlyRepository.findAllByConcessionId(
                  concession.id,
              ),
    ]);

    return { owningLinks, ownLinks, links: [...owningLinks, ...ownLinks] };
}
