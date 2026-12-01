import "server-only";

import { type Concession, getConcession } from "../../concession";
import { concessionPublicationReadOnlyRepository } from "../infrastructure/concession-publication-read-only-repository";

export interface ConcessionPublicationActionTarget {
    readonly concession: Concession;
    readonly publicationFormId: string;
}

export async function loadPublicationForAction(
    concessionPublicationId: string,
): Promise<ConcessionPublicationActionTarget | null> {
    const link = await concessionPublicationReadOnlyRepository.findById(
        concessionPublicationId,
    );
    if (!link) {
        return null;
    }

    const concession = await getConcession(link.concessionId);
    if (!concession) {
        return null;
    }

    return { concession, publicationFormId: link.publicationFormId };
}
