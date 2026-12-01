import "server-only";

import { cache } from "react";

import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { procedureReadOnlyRepository } from "../../infrastructure/procedure-read-only-repository";

const requiredPermission = {
    procedures: [authorizationPermissions.procedures.manage],
} as const;

export interface ProcedureDecisionsNavItem {
    readonly amendmentDecisionId: string;
    readonly decisionNumber: string | null;
    readonly decisionDate: Date | null;
    readonly isBeingPrepared: boolean;
}

export interface ProcedureDecisionsNavView {
    readonly hasOpeningDecision: boolean;
    readonly isRepeat: boolean;
    readonly isMigrated: boolean;
    readonly amendmentDecisions: readonly ProcedureDecisionsNavItem[];
}

// Memoized per request: the workspace layout and the step completion it loads
// alongside both read the same decision list in one render.
export const getProcedureDecisionsNav = cache(
    async function getProcedureDecisionsNav(
        procedureId: string,
    ): Promise<ProcedureDecisionsNavView | null> {
        const nav =
            await procedureReadOnlyRepository.findDecisionsNav(procedureId);

        if (!nav) {
            return null;
        }

        await authorizationService.requirePermissions({
            organizationId: nav.concedentOrganizationId,
            permissions: requiredPermission,
        });

        const applied = nav.appliedAmendmentDecisions.map((decision) => ({
            ...decision,
            isBeingPrepared: false,
        }));
        const current = nav.currentAmendmentDecision
            ? [{ ...nav.currentAmendmentDecision, isBeingPrepared: true }]
            : [];

        return {
            hasOpeningDecision: nav.hasOpeningDecision,
            isRepeat: nav.isRepeat,
            isMigrated: nav.isMigrated,
            amendmentDecisions: [...applied, ...current].map((decision) => ({
                amendmentDecisionId: decision.id,
                decisionNumber: decision.decisionNumber,
                decisionDate: decision.decisionDate,
                isBeingPrepared: decision.isBeingPrepared,
            })),
        };
    },
);
