import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
} from "@/building-blocks/application-log";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import type { PublicationFormValidationReport } from "@/building-blocks/publication-forms-shared";
import { submitProcedurePublication } from "../../../procedure-publication";
import type { Procedure } from "../../domain/procedure";
import { procedureRepository } from "../../infrastructure/procedure-repository";
import {
    type ProcedurePublishingValidation,
    validateProcedureForPublishing,
} from "../validate-procedure-for-publishing/validate-procedure-for-publishing";

export interface PublishProcedureCommand {
    readonly procedure: Procedure;
    readonly noticeAuthorEmail: string;
}

export type PublishProcedureOutcome =
    | { readonly outcome: "submitted"; readonly submissionId: string }
    | {
          readonly outcome: "notReadyToPublish";
          readonly validation: ProcedurePublishingValidation;
      }
    | {
          readonly outcome: "validationFailed";
          readonly validationReport: PublicationFormValidationReport;
      };

// The single entry point for publishing a procedure: gates on the publish
// preconditions, transitions the procedure in memory and hands the notice
// over through the shared submit flow inside one transaction — the nested
// submit transactions join the ambient one, so the submission hand-over and
// the PendingPublication status commit or roll back together. A form that
// already holds the ReadyToSubmit checkpoint is submitted as-is; otherwise
// submitDraft validates it against the provider first, an external call the
// transaction timeout accommodates.
export async function publishProcedure({
    procedure,
    noticeAuthorEmail,
}: PublishProcedureCommand): Promise<Result<PublishProcedureOutcome>> {
    if (procedure.isAmendment) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.procedures.errors.amendmentCannotGoLive,
        });
    }

    const draftStatusResult = procedure.ensureInDraftStatus();

    if (!draftStatusResult.isSuccess) {
        return draftStatusResult;
    }

    const validation = await validateProcedureForPublishing(procedure);

    if (!validation.isValid || !validation.publicationForm.isSuccess) {
        return success({ outcome: "notReadyToPublish" as const, validation });
    }

    const beginResult = procedure.beginPublication();

    if (!beginResult.isSuccess) {
        return beginResult;
    }

    const { procedurePublicationId } = validation.publicationForm.value;

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.procedure,
        operationType:
            applicationLogOperationType.submitProcedureForPublication,
    });

    return executeInTransaction(async () => {
        const submitResult = await submitProcedurePublication({
            procedurePublicationId,
            procedure,
            noticeAuthorEmail,
        });

        if (!submitResult.isSuccess) {
            return submitResult;
        }

        if (submitResult.value.outcome === "validationFailed") {
            return success({
                outcome: "validationFailed" as const,
                validationReport: submitResult.value.validationReport,
            });
        }

        await procedureRepository.update(procedure);

        const { submissionId } = submitResult.value;

        await writeLog({ procedureId: procedure.id, submissionId });

        return success({
            outcome: "submitted" as const,
            submissionId,
        });
    });
}
