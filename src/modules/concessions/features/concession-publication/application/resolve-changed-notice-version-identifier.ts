import "server-only";

import { publicationFormService } from "@/building-blocks/publication-forms-shared";
import type { PublishedConcessionPublicationLink } from "../infrastructure/concession-publication-read-only-repository";

// The identifier of the publication version a notice changes — the concession's
// most recent published notice, cited by an amendment notice as the notice it
// modifies (BT-1501(n)-Contract on the eForms side). Its identity is stamped on
// the link row at publication; a publication from before that stamp existed is
// read back off its submission.
//
// Every notice this register emits is version "01" of its own notice id, so its
// version identifier is the minted notice identifier plus "-01" — which is also
// the only shape TED's own pattern for the field accepts besides a publication
// number ("<number>-<year>"), the fallback here.
export async function resolveChangedNoticeVersionIdentifier(
    previousPublication: PublishedConcessionPublicationLink,
): Promise<string | null> {
    let { noticeIdentifier, publicationNumber } = previousPublication;

    if (!noticeIdentifier && !publicationNumber) {
        const reference =
            await publicationFormService.getPublishedNoticeReference(
                previousPublication.publicationFormId,
            );
        noticeIdentifier = reference?.noticeIdentifier ?? null;
        publicationNumber = reference?.publicationNumber ?? null;
    }

    if (noticeIdentifier) {
        return `${noticeIdentifier}-01`;
    }

    return publicationNumber ?? null;
}
