import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
} from "@/building-blocks/domain/result";
// Imported by file path rather than the sibling feature barrel: the
// amendment-decision feature already depends on the procedure feature, so
// routing this back-edge through its index would make the feature dependency
// graph cyclic.
import { getAmendmentDecisionByProcedureId } from "../../../../amendment-decision/application/get-amendment-decision-by-procedure-id/get-amendment-decision-by-procedure-id";
import {
    validateAmendmentDocumentationChange,
    validateProcedureDocuments,
} from "../../../../procedure-documents";
import type { ProcedurePublicationSubmitState } from "../../../../procedure-publication";
import { getProcedureCorrigendumSubmitState } from "../../../../procedure-publication/application/get-procedure-corrigendum-submit-state/get-procedure-corrigendum-submit-state";
import type { Procedure } from "../../../domain/procedure";

export interface ProcedureAmendmentPublishingValidation {
    readonly isValid: boolean;
    readonly procedure: Result;
    readonly amendmentDecision: Result;
    readonly publicationForm: Result<ProcedurePublicationSubmitState>;
    readonly documents: Result;
}

// The amendment counterpart of validateProcedureForPublishing: the corrigendum
// replaces the notice and the amendment decision replaces the opening decision.
// The corrigendum must hold the ReadyToSubmit checkpoint for the same reason the
// notice does — the submit flow revalidates anyway, but requiring a deliberate
// validation pass first keeps the operator from handing an unchecked corrigendum
// to the publisher.
export async function validateAmendmentForPublishing(
    procedure: Procedure,
): Promise<ProcedureAmendmentPublishingValidation> {
    const [
        amendmentDecision,
        publicationFormResult,
        requiredDocumentsResult,
        documentationChangeResult,
    ] = await Promise.all([
        getAmendmentDecisionByProcedureId(procedure.id),
        getProcedureCorrigendumSubmitState(procedure.id),
        validateProcedureDocuments(procedure.id),
        validateAmendmentDocumentationChange(procedure.id),
    ]);

    const procedureResult = procedure.validateForPublication();
    const amendmentDecisionResult = amendmentDecision
        ? amendmentDecision.ensureSigned()
        : failure({
              kind: failureKind.state,
              messageKeyword: str.procedures.errors.amendmentDecisionNotSigned,
          });
    const documentsResult = resolveAmendmentDocumentsResult({
        requiredDocumentsResult,
        documentationChangeResult,
        requiresDocumentationChange:
            amendmentDecision?.hasDocumentationChanges === true,
    });

    return {
        isValid:
            procedureResult.isSuccess &&
            amendmentDecisionResult.isSuccess &&
            publicationFormResult.isSuccess &&
            publicationFormResult.value.readyToSubmit.isSuccess &&
            documentsResult.isSuccess,
        procedure: procedureResult,
        amendmentDecision: amendmentDecisionResult,
        publicationForm: publicationFormResult,
        documents: documentsResult,
    };
}

// A decision announcing documentation changes is honoured only once the
// documents actually changed. The step menu reads the documents step through
// this too, so it never disagrees with the publish gate.
export function resolveAmendmentDocumentsResult({
    requiredDocumentsResult,
    documentationChangeResult,
    requiresDocumentationChange,
}: {
    readonly requiredDocumentsResult: Result;
    readonly documentationChangeResult: Result;
    readonly requiresDocumentationChange: boolean;
}): Result {
    if (!requiredDocumentsResult.isSuccess || !requiresDocumentationChange) {
        return requiredDocumentsResult;
    }

    return documentationChangeResult;
}
