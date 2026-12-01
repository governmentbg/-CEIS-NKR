import "server-only";

import {
    type PublicationFormAnswers,
    publicationFormReadOnlyRepository,
} from "@/building-blocks/publication-forms-shared";
import type { ConcessionPublicationFormKey } from "../../domain/concession-publication-form-key";
import { concessionPublicationReadOnlyRepository } from "../../infrastructure/concession-publication-read-only-repository";

export interface PublishedConcessionFormAnswers {
    readonly formKey: string;
    readonly publishedAt: Date | null;
    readonly answers: PublicationFormAnswers;
}

// The concession's published publications of the given kinds, newest first.
// Under a special law these are the record of the concession's data, so a
// reader walks them back until one states the value it needs
// (docs/adr/0037-special-law-concession-basic-data-reduction.md).
export async function getPublishedConcessionFormAnswersHistory(
    concessionId: string,
    formKeys: readonly ConcessionPublicationFormKey[],
): Promise<PublishedConcessionFormAnswers[]> {
    const publications =
        await concessionPublicationReadOnlyRepository.findPublishedPublications(
            concessionId,
            formKeys,
        );
    const forms = await Promise.all(
        publications.map((publication) =>
            publicationFormReadOnlyRepository.findById(
                publication.publicationFormId,
            ),
        ),
    );

    return publications.flatMap((publication, index) => {
        const form = forms[index];

        return form
            ? [
                  {
                      formKey: publication.formKey,
                      publishedAt: publication.publishedAt,
                      answers: form.answers,
                  },
              ]
            : [];
    });
}
