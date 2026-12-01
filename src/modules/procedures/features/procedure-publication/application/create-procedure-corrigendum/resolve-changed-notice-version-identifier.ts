import "server-only";

import { publicationFormService } from "@/building-blocks/publication-forms-shared";
import type { PublishedPublicationLink } from "../../infrastructure/procedure-publication-read-only-repository";

// The identifier of the publication version a corrigendum changes — the notice,
// or the latest prior corrigendum when the change set builds on an earlier one
// (BT-758-notice on the eForms side). Its identity is stamped on the link row at
// publication; a publication from before that stamp existed is read back off its
// submission.
//
// Every notice and corrigendum this register emits is version "01" of its own
// notice id, so its version identifier is the minted notice identifier plus
// "-01" — for both families, since neither versions a notice any further. The
// TED publication number ("<number>-<year>") is the fallback shape.
export async function resolveChangedNoticeVersionIdentifier(
    previousPublication: PublishedPublicationLink,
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
