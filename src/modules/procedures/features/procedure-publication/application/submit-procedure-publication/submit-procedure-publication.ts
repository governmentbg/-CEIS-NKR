import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import {
    PublicationFormStatus,
    type PublicationFormValidationReport,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import type { Procedure } from "../../../procedure";
import { procedurePublicationRepository } from "../../infrastructure/procedure-publication-repository";
import { createProcedureBindingResolver } from "../procedure-binding-resolver";

export interface SubmitProcedurePublicationCommand {
    readonly procedurePublicationId: string;
    readonly procedure: Procedure;
    readonly noticeAuthorEmail: string;
}

export type SubmitProcedurePublicationOutcome =
    | {
          readonly outcome: "submitted";
          readonly submissionId: string;
          // Whether this publication parks until an officer reports the
          // Държавен вестник issue that carried it, rather than publishing as
          // the hand-over completes. Answered here because this is where the
          // publication — and so its form key and kind — is already loaded.
          readonly awaitsGazetteConfirmation: boolean;
      }
    | {
          readonly outcome: "validationFailed";
          readonly validationReport: PublicationFormValidationReport;
      };

// submitDraft validates (or reuses the ReadyToSubmit checkpoint), bakes the
// answers and schedules the external submission in one shared flow, so this
// use case only links the outcome back to the procedure. The call is not
// wrapped in a transaction: it awaits the provider validation HTTP request.
// The link mirror is written inside the hand-over's own transaction, so it
// commits with the form and the event the worker completes the pass from.
export async function submitProcedurePublication({
    procedurePublicationId,
    procedure,
    noticeAuthorEmail,
}: SubmitProcedurePublicationCommand): Promise<
    Result<SubmitProcedurePublicationOutcome>
> {
    const procedurePublication = await procedurePublicationRepository.findById(
        procedurePublicationId,
    );

    if (!procedurePublication) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    const submitResult = await publicationFormService.submitDraft(
        procedurePublication.publicationFormId,
        noticeAuthorEmail,
        createProcedureBindingResolver(procedure),
        {
            onSubmitted: async () => {
                procedurePublication.syncStatus(
                    PublicationFormStatus.Submitting,
                );
                await procedurePublicationRepository.update(
                    procedurePublication,
                );
            },
        },
    );

    if (!submitResult.isSuccess) {
        return submitResult;
    }

    if (submitResult.value.outcome === "validationFailed") {
        return success({
            outcome: "validationFailed" as const,
            validationReport: submitResult.value.report,
        });
    }

    return success({
        outcome: "submitted" as const,
        submissionId: submitResult.value.submissionId,
        awaitsGazetteConfirmation:
            publicationFormService.awaitsPublicationConfirmation(
                procedurePublication.formKey,
                { isCorrigendum: procedurePublication.isCorrigendum },
            ),
    });
}
