import "server-only";

import { procedurePublicationRepository } from "../../infrastructure/procedure-publication-repository";

// Links a migrated corrigendum's correction notice, rendered from its legacy
// XML, where the register links its own corrigenda's. Runs inside the caller's
// transaction, which links the consolidated version alongside it; false rolls
// both back.
//
// Temporary migration code: used only by the legacy notice PDF migration and
// deleted after it, with the rest listed in src/workers/legacy-notice-pdfs/.
export async function attachLegacyCorrigendumNoticeDocument(
    publicationFormId: string,
    documentId: string,
): Promise<boolean> {
    const link =
        await procedurePublicationRepository.findByPublicationFormId(
            publicationFormId,
        );

    if (!link?.attachCorrigendumNoticeDocument(documentId).isSuccess) {
        return false;
    }

    return procedurePublicationRepository.attachCorrigendumNoticeDocumentIfUnset(
        link,
    );
}
