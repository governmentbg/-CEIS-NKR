import "server-only";

import { cache } from "react";

import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
// Imported past the feature barrel: the barrel pulls in the publication
// components and handlers, which import back into this feature.
import { getConcessionAwaitingGazetteConfirmation } from "../../../concession-publication/application/get-concession-awaiting-gazette-confirmation/get-concession-awaiting-gazette-confirmation";
import { ConcessionStatus } from "../../domain/concession-status";
import { concessionReadOnlyRepository } from "../../infrastructure/concession-read-only-repository";
import { getConcession } from "../get-concession/get-concession";

const requiredPermission = {
    concessions: [authorizationPermissions.concessions.manage],
} as const;

/**
 * What the concession workspace chrome should offer for amendments:
 * - `amendment` — the concession being viewed is itself an amendment;
 *   `isEnrichmentWorkingCopy` says whether it is the working copy a migrated
 *   ЗПБ or ЗВ concession is enriched through, which cannot be discarded.
 * - `original` — the concession is not an amendment; `existingAmendmentId` says
 *   whether one can be jumped to and `canCreate` whether a new one may be
 *   started. An existing amendment stays reachable whatever the original's
 *   status, so there is never a copy with no way back to it — except while
 *   apply-back may delete it at any moment, when the jump would land on a 404.
 *
 *   That is narrower than "pending publication": a ЗК amendment's national
 *   notice awaiting its Държавен вестник issue is pending publication for as
 *   long as the Gazette takes, and nothing will merge until an officer reports
 *   the issue — on the amendment itself. Locking it away would stall the
 *   publication it is waiting on.
 * - `none` — the concession does not exist.
 */
export type ConcessionAmendmentView =
    | { readonly kind: "none" }
    | {
          readonly kind: "amendment";
          readonly amendmentId: string;
          readonly originalConcessionId: string;
          readonly canDiscard: boolean;
          readonly isEnrichmentWorkingCopy: boolean;
      }
    | {
          readonly kind: "original";
          readonly concessionId: string;
          readonly existingAmendmentId: string | null;
          readonly existingAmendmentIsPendingPublication: boolean;
          readonly canCreate: boolean;
      };

const none: ConcessionAmendmentView = { kind: "none" };

// Whether the amendment is parked waiting for an officer to report the Gazette
// issue rather than for a merge that could land at any moment. Asked only once
// the amendment is already pending publication, which is the rare case; the load
// itself is request-cached, so the callers that go on to render the amendment
// share this read rather than repeating it.
async function isAwaitingGazetteConfirmation(
    amendmentId: string | null,
): Promise<boolean> {
    if (amendmentId === null) {
        return false;
    }

    const amendment = await getConcession(amendmentId);

    if (!amendment) {
        return false;
    }

    return (await getConcessionAwaitingGazetteConfirmation(amendment)) !== null;
}

// Authorizes on its own because the workspace layout calls it, which no page has
// authorized by the time it runs. Memoized per request because the layout and
// the step completion it also loads both ask for the same view.
export const getConcessionAmendmentView = cache(
    async (concessionId: string): Promise<ConcessionAmendmentView> => {
        const context =
            await concessionReadOnlyRepository.findAmendmentContext(
                concessionId,
            );

        if (!context) {
            return none;
        }

        await authorizationService.requirePermissions({
            organizationId: context.concedentOrganizationId,
            permissions: requiredPermission,
        });

        if (context.amendmentOfConcessionId !== null) {
            const original = await getConcession(
                context.amendmentOfConcessionId,
            );

            return {
                kind: "amendment",
                amendmentId: context.id,
                originalConcessionId: context.amendmentOfConcessionId,
                canDiscard: context.status === ConcessionStatus.Draft,
                isEnrichmentWorkingCopy:
                    original?.isEnrichedThroughWorkingCopy ?? false,
            };
        }

        const isAmendmentPendingPublication =
            context.amendmentStatus === ConcessionStatus.PendingPublication;

        return {
            kind: "original",
            concessionId: context.id,
            existingAmendmentId: context.amendmentId,
            existingAmendmentIsPendingPublication:
                isAmendmentPendingPublication &&
                !(await isAwaitingGazetteConfirmation(context.amendmentId)),
            canCreate:
                context.amendmentId === null &&
                context.status === ConcessionStatus.Open,
        };
    },
);
