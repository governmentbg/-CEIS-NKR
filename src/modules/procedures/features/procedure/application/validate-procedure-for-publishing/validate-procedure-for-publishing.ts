import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { getProcedureOpeningAct } from "../../../opening-decision";
import { validateProcedureDocuments } from "../../../procedure-documents";
import {
    getProcedurePublicationSubmitState,
    type ProcedurePublicationSubmitState,
} from "../../../procedure-publication";
import type { Procedure } from "../../domain/procedure";

export interface ProcedurePublishingValidation {
    readonly isValid: boolean;
    readonly procedure: Result;
    readonly openingDecision: Result;
    readonly publicationForm: Result<ProcedurePublicationSubmitState>;
    readonly documents: Result;
}

// The publish precondition report: the checks the procedure must satisfy
// before its concession notice may be handed to the publisher, plus the
// mirrored publication status for display. The form must hold the
// ReadyToSubmit checkpoint: the submit flow would revalidate anyway, but
// requiring a deliberate validation pass first keeps the operator from
// handing an unchecked notice to the publisher. Editing a validated form
// returns it to Draft, so the checkpoint always reflects the current
// answers. Shared by the publish use case (as the gate) and the procedure
// pages (to list the values).
export async function validateProcedureForPublishing(
    procedure: Procedure,
): Promise<ProcedurePublishingValidation> {
    const [openingAct, publicationFormResult, documentsResult] =
        await Promise.all([
            getProcedureOpeningAct(procedure.id),
            getProcedurePublicationSubmitState(procedure.id),
            validateProcedureDocuments(procedure.id),
        ]);

    const procedureResult = procedure.validateForPublication();
    const openingDecisionResult = openingAct?.isSigned
        ? success()
        : failure({
              kind: failureKind.state,
              messageKeyword: str.procedures.errors.openingDecisionNotSigned,
          });

    return {
        isValid:
            procedureResult.isSuccess &&
            openingDecisionResult.isSuccess &&
            publicationFormResult.isSuccess &&
            publicationFormResult.value.readyToSubmit.isSuccess &&
            documentsResult.isSuccess,
        procedure: procedureResult,
        openingDecision: openingDecisionResult,
        publicationForm: publicationFormResult,
        documents: documentsResult,
    };
}
