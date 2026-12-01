import "server-only";

import {
    type PublishedNoticeReference,
    publicationFormSubmissionReadOnlyRepository,
} from "../../infrastructure/publication-form-submission-read-only-repository";

export type { PublishedNoticeReference };

// The TED identity (BT-701 notice identifier and publication number) of a
// published notice form, for a later corrigendum to reference it. Reads the
// latest published submission attempt; returns null when the form has none.
export function getPublishedNoticeReference(
    publicationFormId: string,
): Promise<PublishedNoticeReference | null> {
    return publicationFormSubmissionReadOnlyRepository.findPublishedNoticeReference(
        publicationFormId,
    );
}
