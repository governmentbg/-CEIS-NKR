import "server-only";

import {
    procedureCorrigendumConsolidatedFileName,
    procedureCorrigendumNoticeFileName,
} from "../../documents/procedure-corrigendum-notice-content";
import {
    type CorrigendumNoticeReference,
    procedurePublicationReadOnlyRepository,
} from "../../infrastructure/procedure-publication-read-only-repository";

interface LegacyCorrigendumNoticeReference extends CorrigendumNoticeReference {
    readonly correctionNoticeFileName: string;
    readonly consolidatedVersionFileName: string;
}

// A corrigendum and the notice it corrects share a form key, so only this
// module's link row tells them apart; the forms it does not return are not
// corrigenda. A migrated corrigendum's two documents are named as the register
// names a corrigendum's own (ADR 0036).
//
// Temporary migration code: used only by the legacy notice PDF migration and
// deleted after it, with the rest listed in src/workers/legacy-notice-pdfs/.
export async function findCorrigendumNoticeReferences(
    publicationFormIds: readonly string[],
): Promise<LegacyCorrigendumNoticeReference[]> {
    const references =
        await procedurePublicationReadOnlyRepository.findCorrigendumNoticeReferences(
            publicationFormIds,
        );

    return references.map((reference) => ({
        ...reference,
        correctionNoticeFileName: procedureCorrigendumNoticeFileName,
        consolidatedVersionFileName: procedureCorrigendumConsolidatedFileName,
    }));
}
