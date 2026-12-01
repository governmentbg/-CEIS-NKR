import "server-only";

import { cache } from "react";

import { getConcession, getConcessionAmendmentView } from "../../../concession";
import { validateConcessionTerminationDocuments } from "../../../concession-documents";
import {
    type ConcessionManagementAmendmentInput,
    type ConcessionManagementView,
    resolveConcessionManagementView,
} from "./concession-management-rules";

export interface ConcessionManagementPageView extends ConcessionManagementView {
    readonly concessionId: string;
    readonly concedentOrganizationId: string;
}

const noAmendment: ConcessionManagementAmendmentInput = {
    existingAmendmentId: null,
    existingAmendmentIsPendingPublication: false,
};

// Everything the management page shows, read in one pass from the readers the
// terminate use case already runs. Reached only through its route, which
// authorizes the caller before rendering it.
export const getConcessionManagementView = cache(
    async (
        concessionId: string,
    ): Promise<ConcessionManagementPageView | null> => {
        const concession = await getConcession(concessionId);

        if (!concession) {
            return null;
        }

        const [amendmentView, terminationDocuments] = await Promise.all([
            getConcessionAmendmentView(concessionId),
            validateConcessionTerminationDocuments(concessionId),
        ]);

        return {
            concessionId: concession.id,
            concedentOrganizationId: concession.concedentOrganizationId,
            ...resolveConcessionManagementView({
                status: concession.status,
                isAmendment: concession.isAmendment,
                isAwaitingEnrichment: concession.isAwaitingEnrichment,
                terminatedOn: concession.terminatedOn,
                amendment:
                    amendmentView.kind === "original"
                        ? {
                              existingAmendmentId:
                                  amendmentView.existingAmendmentId,
                              existingAmendmentIsPendingPublication:
                                  amendmentView.existingAmendmentIsPendingPublication,
                          }
                        : noAmendment,
                hasTerminationDocument: terminationDocuments.isSuccess,
            }),
        };
    },
);
