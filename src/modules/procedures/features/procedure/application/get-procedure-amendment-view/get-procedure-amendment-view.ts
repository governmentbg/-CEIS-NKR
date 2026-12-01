import "server-only";

import { cache } from "react";

import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
// Imported past the feature barrel, as the sibling reads of this feature are:
// the barrel pulls in the publication components and handlers, which import back
// into this feature.
import { getProcedureAwaitingGazetteConfirmation } from "../../../procedure-publication/application/get-procedure-awaiting-gazette-confirmation/get-procedure-awaiting-gazette-confirmation";
import {
    isAmendableProcedureStatus,
    ProcedureStatus,
} from "../../domain/procedure-status";
import { procedureReadOnlyRepository } from "../../infrastructure/procedure-read-only-repository";
import { getProcedure } from "../get-procedure/get-procedure";

const requiredPermission = {
    procedures: [authorizationPermissions.procedures.manage],
} as const;

/**
 * What the procedure workspace chrome should offer for amendments:
 * - `amendment` — the procedure being viewed is itself an amendment.
 * - `original` — the procedure is not an amendment; `existingAmendmentId` says
 *   whether one can be jumped to and `canCreate` whether a new one may be
 *   started. An existing amendment stays reachable whatever the original's
 *   status, because a complaint decision can create one on a suspended
 *   procedure and there would otherwise be no way back to it — except while
 *   apply-back may delete it at any moment, when the jump would land on a 404.
 *
 *   That is narrower than "pending publication": a corrigendum awaiting its
 *   Държавен вестник issue is pending publication for as long as the Gazette
 *   takes, and nothing will merge until an officer reports the issue — on the
 *   amendment itself. Locking it away would stall the publication it is waiting
 *   on (docs/adr/0022-procedure-amendment-gazette-publication.md).
 * - `none` — the procedure does not exist.
 */
export type ProcedureAmendmentView =
    | { readonly kind: "none" }
    | {
          readonly kind: "amendment";
          readonly amendmentId: string;
          readonly originalProcedureId: string;
          readonly canDiscard: boolean;
      }
    | {
          readonly kind: "original";
          readonly procedureId: string;
          readonly existingAmendmentId: string | null;
          readonly existingAmendmentIsPendingPublication: boolean;
          readonly canCreate: boolean;
      };

const none: ProcedureAmendmentView = { kind: "none" };

// Whether the amendment is parked waiting for an officer to report the Gazette
// issue rather than for a merge that could land at any moment. Asked only once
// the amendment is already pending publication, which is the rare case; the load
// itself is request-cached, so the callers that go on to render the amendment
// share this read rather than repeating it.
async function isAwaitingGazetteConfirmation(
    amendmentId: string,
): Promise<boolean> {
    const amendment = await getProcedure(amendmentId);

    if (!amendment) {
        return false;
    }

    return (await getProcedureAwaitingGazetteConfirmation(amendment)) !== null;
}

// Memoized per request: the workspace layout, the management routes and the
// management page all resolve the same context in one render pass.
export const getProcedureAmendmentView = cache(
    async (procedureId: string): Promise<ProcedureAmendmentView> => {
        const context =
            await procedureReadOnlyRepository.findAmendmentContext(procedureId);

        if (!context) {
            return none;
        }

        await authorizationService.requirePermissions({
            organizationId: context.concedentOrganizationId,
            permissions: requiredPermission,
        });

        if (context.amendmentOfProcedureId !== null) {
            return {
                kind: "amendment",
                amendmentId: context.id,
                originalProcedureId: context.amendmentOfProcedureId,
                canDiscard: context.status === ProcedureStatus.Draft,
            };
        }

        const { amendmentId } = context;
        const isAmendmentPendingPublication =
            amendmentId !== null &&
            context.amendmentStatus === ProcedureStatus.PendingPublication;

        return {
            kind: "original",
            procedureId: context.id,
            existingAmendmentId: amendmentId,
            existingAmendmentIsPendingPublication:
                isAmendmentPendingPublication &&
                !(await isAwaitingGazetteConfirmation(amendmentId)),
            canCreate: isAmendableProcedureStatus(context.status),
        };
    },
);
