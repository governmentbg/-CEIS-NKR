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
import { ProcedureStatus } from "../../domain/procedure-status";
import { procedureRepository } from "../../infrastructure/procedure-repository";
import {
    type ProcedureAmendmentPublishingValidation,
    validateAmendmentForPublishing,
} from "./validate-amendment-for-publishing/validate-amendment-for-publishing";

export interface PublishProcedureAmendmentCommand {
    readonly procedure: Procedure;
    readonly noticeAuthorEmail: string;
}

export type PublishProcedureAmendmentOutcome =
    | {
          readonly outcome: "submitted";
          readonly submissionId: string;
          readonly originalProcedureId: string;
          // Whether the corrigendum parks until an officer reports the Държавен
          // вестник issue that carried it. While it does, the amendment is still
          // its own editable copy and the operator stays on it to finish the
          // step, rather than being sent to an original nothing has merged into
          // yet (docs/adr/0022-procedure-amendment-gazette-publication.md).
          readonly awaitsGazetteConfirmation: boolean;
      }
    | {
          readonly outcome: "notReadyToPublish";
          readonly validation: ProcedureAmendmentPublishingValidation;
      }
    | {
          readonly outcome: "validationFailed";
          readonly validationReport: PublicationFormValidationReport;
      };

export async function publishProcedureAmendment({
    procedure,
    noticeAuthorEmail,
}: PublishProcedureAmendmentCommand): Promise<
    Result<PublishProcedureAmendmentOutcome>
> {
    if (!procedure.isAmendment) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.procedures.errors.notAnAmendment,
        });
    }

    // Nothing new may be submitted for a dead procedure. A corrigendum TED has
    // already accepted is public reality and still applies back — it simply does
    // not resume, since `terminate()` cleared the resume flag.
    const originalResult = await ensureOriginalNotTerminated(procedure);
    if (!originalResult.isSuccess) {
        return originalResult;
    }

    const { originalProcedureId } = originalResult.value;

    const draftStatusResult = procedure.ensureInDraftStatus();
    if (!draftStatusResult.isSuccess) {
        return draftStatusResult;
    }

    const validation = await validateAmendmentForPublishing(procedure);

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
            applicationLogOperationType.submitProcedureAmendmentForPublication,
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

        await writeLog({
            procedureId: originalProcedureId,
            amendmentId: procedure.id,
            submissionId,
        });

        return success({
            outcome: "submitted" as const,
            submissionId,
            originalProcedureId,
            awaitsGazetteConfirmation:
                submitResult.value.awaitsGazetteConfirmation,
        });
    });
}

async function ensureOriginalNotTerminated(
    amendment: Procedure,
): Promise<Result<{ originalProcedureId: string }>> {
    const originalId = amendment.amendmentOfProcedureId;
    if (originalId === null) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.procedures.errors.notAnAmendment,
        });
    }

    const original = await procedureRepository.findById(originalId);
    if (!original) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    if (original.status === ProcedureStatus.Terminated) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.procedures.errors.amendmentOriginalTerminated,
        });
    }

    return success({ originalProcedureId: originalId });
}
