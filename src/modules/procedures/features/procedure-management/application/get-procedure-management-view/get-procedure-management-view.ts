import "server-only";

import { cache } from "react";

import { getConcessionaireSelectionDecisions } from "../../../concessionaire-selection-decision";
import { getProcedure, getProcedureAmendmentView } from "../../../procedure";
import { getProcedureComplaintsSummary } from "../../../procedure-complaint";
import { getTerminationDecisionByProcedureId } from "../../../termination-decision";
import {
    type ProcedureManagementAmendmentInput,
    type ProcedureManagementView,
    resolveProcedureManagementView,
} from "./procedure-management-rules";

export interface ProcedureManagementPageView extends ProcedureManagementView {
    readonly procedureId: string;
    readonly concedentOrganizationId: string;
}

const noAmendment: ProcedureManagementAmendmentInput = {
    existingAmendmentId: null,
    existingAmendmentIsPendingPublication: false,
};

// Everything the management page shows, read in one pass from the readers the
// terminate and complete use cases already run. Reached only through its route,
// which authorizes the caller before rendering it.
export const getProcedureManagementView = cache(
    async (
        procedureId: string,
    ): Promise<ProcedureManagementPageView | null> => {
        const procedure = await getProcedure(procedureId);

        if (!procedure) {
            return null;
        }

        const [
            amendmentView,
            terminationDecision,
            concessionaireSelectionDecisions,
            complaints,
        ] = await Promise.all([
            getProcedureAmendmentView(procedureId),
            getTerminationDecisionByProcedureId(procedureId),
            getConcessionaireSelectionDecisions(procedureId),
            getProcedureComplaintsSummary(procedureId),
        ]);

        return {
            procedureId: procedure.id,
            concedentOrganizationId: procedure.concedentOrganizationId,
            ...resolveProcedureManagementView({
                status: procedure.status,
                isAmendment: procedure.isAmendment,
                isAwaitingEnrichment: procedure.isAwaitingEnrichment,
                submissionDeadline: procedure.submissionDeadline,
                now: new Date(),
                amendment:
                    amendmentView.kind === "original"
                        ? {
                              existingAmendmentId:
                                  amendmentView.existingAmendmentId,
                              existingAmendmentIsPendingPublication:
                                  amendmentView.existingAmendmentIsPendingPublication,
                          }
                        : noAmendment,
                concessionaireSelectionDecisions:
                    concessionaireSelectionDecisions.map((decision) => ({
                        id: decision.id,
                        kind: decision.kind,
                        status: decision.status,
                        isSigned: decision.ensureSigned().isSuccess,
                    })),
                terminationDecision:
                    terminationDecision === null
                        ? null
                        : {
                              status: terminationDecision.status,
                              isSigned:
                                  terminationDecision.ensureSigned().isSuccess,
                              createsRepeatProcedure:
                                  terminationDecision.createsRepeatProcedure,
                          },
                complaints: {
                    hasLiveComplaint: complaints.hasLiveComplaint,
                },
            }),
        };
    },
);
