import "server-only";

import { cache } from "react";

import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import type { ConcessionDetailView } from "../../infrastructure/models/concession-read-models";
import { getConcession } from "../get-concession/get-concession";

// Reached from the detail layout, which only establishes the active
// organization, so it authorizes itself. The entity overload is used because the
// concession has already been loaded here — resolving it a second time through
// the id overload would spend a read to answer a question this row already
// answers.
//
// Memoized per request so the layout and the page's generateMetadata, which
// cannot share a fetch, resolve the concession once. The authorization check is
// inside the memoized call, which is correct: one request is one caller, so a
// cached answer cannot leak across users.
export const getConcessionDetail = cache(async function getConcessionDetail(
    concessionId: string,
): Promise<ConcessionDetailView | null> {
    const concession = await getConcession(concessionId);

    if (!concession) {
        return null;
    }

    await concessionAuthorizationService.canManageConcession(concession);

    return {
        id: concession.id,
        concedentOrganizationId: concession.concedentOrganizationId,
        concessionName: concession.concessionName,
        law: concession.law,
        origin: concession.origin,
        status: concession.status,
        publicationNumber: concession.publicationNumber,
        isAboveEuropeanThreshold: concession.isAboveEuropeanThreshold,
        isMigrated: concession.isMigrated,
        isAwaitingEnrichment: concession.isAwaitingEnrichment,
        isEnrichedThroughWorkingCopy: concession.isEnrichedThroughWorkingCopy,
        isZkConcession: concession.isZkConcession,
        procedureId: concession.procedureId,
        procedurePublicationNumber: concession.procedurePublicationNumber,
    };
});
