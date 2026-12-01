import "server-only";

import { cache } from "react";
import { success } from "@/building-blocks/domain/result";
import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { getAmendmentDecisionByProcedureId } from "../../../amendment-decision";
import { getConcessionaireSelectionDecisions } from "../../../concessionaire-selection-decision";
import { getProcedureOpeningAct } from "../../../opening-decision";
import { getProcedureComplaintsSummary } from "../../../procedure-complaint";
import {
    ensureProcedureDocumentsAddable,
    validateAmendmentDocumentationChange,
    validateProcedureDocuments,
} from "../../../procedure-documents";
import {
    getProcedureAwaitingGazetteConfirmation,
    getProcedurePublicationNav,
    getProcedurePublicationSubmitState,
} from "../../../procedure-publication";
import { getProcedureCorrigendumSubmitState } from "../../../procedure-publication/application/get-procedure-corrigendum-submit-state/get-procedure-corrigendum-submit-state";
import { getTerminationDecisionByProcedureId } from "../../../termination-decision";
import { getProcedure } from "../get-procedure/get-procedure";
import { getProcedureBatchView } from "../get-procedure-batch-view/get-procedure-batch-view";
import { getProcedureDecisionsNav } from "../get-procedure-decisions-nav/get-procedure-decisions-nav";
import { resolveAmendmentDocumentsResult } from "../publish-procedure-amendment/validate-amendment-for-publishing/validate-amendment-for-publishing";
import {
    type ProcedureStepCompletion,
    resolveProcedureStepCompletion,
} from "./procedure-step-completion-rules";

const requiredPermission = {
    procedures: [authorizationPermissions.procedures.manage],
} as const;

// The completion marker of every entry in the procedure step navigation,
// derived from the same readers the publish gate runs so the menu and the
// publish checklist never disagree. Memoized per request because the workspace
// layout and the pages it wraps render in one pass. Publication form states come
// from the forms themselves rather than the ProcedurePublication mirror, which a
// queued handler updates and which therefore trails a validation the officer
// just ran.
export const getProcedureStepCompletion = cache(
    async (procedureId: string): Promise<ProcedureStepCompletion | null> => {
        const procedure = await getProcedure(procedureId);

        if (!procedure) {
            return null;
        }

        await authorizationService.requirePermissions({
            organizationId: procedure.concedentOrganizationId,
            permissions: requiredPermission,
        });

        const [
            publicationNavs,
            ownPublicationForm,
            decisionsNav,
            openingAct,
            amendmentDecision,
            concessionaireSelectionDecisions,
            terminationDecision,
            requiredDocumentsValidation,
            documentationChangeValidation,
            documentsAddable,
            awaitingGazetteConfirmation,
            batch,
            complaintsSummary,
        ] = await Promise.all([
            getProcedurePublicationNav(procedureId),
            procedure.isAmendment
                ? getProcedureCorrigendumSubmitState(procedureId)
                : getProcedurePublicationSubmitState(procedureId),
            getProcedureDecisionsNav(procedureId),
            procedure.isAmendment ? null : getProcedureOpeningAct(procedureId),
            procedure.isAmendment
                ? getAmendmentDecisionByProcedureId(procedureId)
                : null,
            getConcessionaireSelectionDecisions(procedureId),
            getTerminationDecisionByProcedureId(procedureId),
            validateProcedureDocuments(procedureId),
            procedure.isAmendment
                ? validateAmendmentDocumentationChange(procedureId)
                : success(),
            ensureProcedureDocumentsAddable(procedure),
            getProcedureAwaitingGazetteConfirmation(procedure),
            getProcedureBatchView(procedureId),
            getProcedureComplaintsSummary(procedureId),
        ]);

        const documentsValidation = resolveAmendmentDocumentsResult({
            requiredDocumentsResult: requiredDocumentsValidation,
            documentationChangeResult: documentationChangeValidation,
            requiresDocumentationChange:
                amendmentDecision?.hasDocumentationChanges === true,
        });

        return resolveProcedureStepCompletion({
            procedureStatus: procedure.status,
            isAmendment: procedure.isAmendment,
            isAwaitingEnrichment: procedure.isAwaitingEnrichment,
            isBasicDataComplete: procedure.validateForPublication().isSuccess,
            hasOwnPublicationForm: ownPublicationForm.isSuccess,
            publicationForms: publicationNavs.flatMap((nav) =>
                nav.status === null
                    ? []
                    : [
                          {
                              publicationId: nav.publicationId,
                              status: nav.status,
                          },
                      ],
            ),
            isOpeningDecisionSigned: openingAct?.isSigned ?? false,
            amendmentDecisions: (decisionsNav?.amendmentDecisions ?? []).map(
                (decision) => ({
                    id: decision.amendmentDecisionId,
                    isBeingPrepared: decision.isBeingPrepared,
                    isSigned:
                        amendmentDecision?.id ===
                            decision.amendmentDecisionId &&
                        amendmentDecision.ensureSigned().isSuccess,
                }),
            ),
            concessionaireSelectionDecisions:
                concessionaireSelectionDecisions.map((decision) => ({
                    id: decision.id,
                    kind: decision.kind,
                    isSigned: decision.ensureSigned().isSuccess,
                })),
            terminationDecision:
                terminationDecision === null
                    ? null
                    : {
                          isSigned:
                              terminationDecision.ensureSigned().isSuccess,
                      },
            areDocumentsComplete: documentsValidation.isSuccess,
            areDocumentsLockedByAmendment: !documentsAddable.isSuccess,
            isAwaitingGazetteConfirmation: awaitingGazetteConfirmation !== null,
            complaints: complaintsSummary,
            batch:
                batch === null
                    ? null
                    : { status: batch.status, isClosable: batch.isClosable },
        });
    },
);

export type { ProcedureStepCompletion };
