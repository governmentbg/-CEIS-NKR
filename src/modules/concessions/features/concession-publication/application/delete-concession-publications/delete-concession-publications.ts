import "server-only";

import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { publicationFormService } from "@/building-blocks/publication-forms-shared";
import { concessionPublicationReadOnlyRepository } from "../../infrastructure/concession-publication-read-only-repository";
import { concessionPublicationRepository } from "../../infrastructure/concession-publication-repository";

// Deletes every publication a concession owns together with the backing form. A
// concession_publication is FK-restricted from its concession and its form has
// no cross-module foreign key, so both must be cleared explicitly before the
// concession row can go.
//
// No live-publication check: a concession leaves DRAFT the moment its notice is
// submitted, and every caller only reaches here for a draft (a discarded
// amendment or a deleted draft), so a notice that reached the publisher is
// unreachable from here.
//
// Runs inside a transaction; a caller that already opened one reuses it, keeping
// the deletes atomic with the concession-row deletion.
export async function deleteConcessionPublications(
    concessionId: string,
): Promise<void> {
    const publications =
        await concessionPublicationReadOnlyRepository.findAllByConcessionId(
            concessionId,
        );

    await executeInTransaction(async () => {
        for (const publication of publications) {
            await publicationFormService.deleteForm(
                publication.publicationFormId,
            );
            await concessionPublicationRepository.deleteById(publication.id);
        }
    });
}
