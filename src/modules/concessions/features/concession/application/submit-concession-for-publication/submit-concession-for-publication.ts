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
import type { PublicationFormValidationReport } from "@/building-blocks/publication-forms-shared";
import { submitConcessionPublicationSet } from "../../../concession-publication";
import type { Concession } from "../../domain/concession";
import { concessionRepository } from "../../infrastructure/concession-repository";
import { isConcessionAwaitingProcedureBatchClosing } from "../is-concession-awaiting-procedure-batch-closing/is-concession-awaiting-procedure-batch-closing";
import {
    type ConcessionPublishingValidation,
    validateConcessionForPublishing,
} from "../validate-concession-for-publishing/validate-concession-for-publishing";

export interface SubmitConcessionForPublicationCommand {
    readonly concession: Concession;
    readonly noticeAuthorEmail: string;
}

export type SubmitConcessionForPublicationOutcome =
    | { readonly outcome: "submitted"; readonly submissionId: string }
    | {
          readonly outcome: "notReadyToPublish";
          readonly validation: ConcessionPublishingValidation;
      }
    | { readonly outcome: "procedureBatchNotClosed" }
    | {
          readonly outcome: "validationFailed";
          readonly validationReport: PublicationFormValidationReport;
      };

// The single entry point for handing a concession's forms over for
// publication: gates on the publish preconditions, transitions the concession
// in memory and hands every form of its required set over through the shared
// submit flow inside one transaction, so the hand-overs and the
// PendingPublication status commit or roll back together.
//
// Named for what it does rather than for what follows it: on four of the five
// award notices the hand-over publishes seconds later without further input,
// but the below-threshold ЗК notice waits for the officer to report the
// Държавен вестник issue, so this call can leave a concession unpublished for
// as long as the Gazette takes.
//
// A notice the provider refuses schedules nothing and so must leave the
// concession publishable: beginPublication() is applied in memory only, and the
// validationFailed branch returns before concessionRepository.update, so the
// status the author sees is still Draft. That is also why notReadyToPublish is a
// success carrying an invalid checklist rather than a failure — the publish step
// renders every row's value.
export async function submitConcessionForPublication({
    concession,
    noticeAuthorEmail,
}: SubmitConcessionForPublicationCommand): Promise<
    Result<SubmitConcessionForPublicationOutcome>
> {
    // An amendment publishes through publishConcessionAmendment, whose gates
    // include the amendment's own required documents. Taking this path would be
    // announcing the working copy as a register entry of its own, so it is
    // refused here as well as in the affordance that offers it.
    if (concession.isAmendment) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.concessions.errors.amendmentCannotGoLive,
        });
    }

    const draftStatusResult = concession.ensureInDraftStatus();
    if (!draftStatusResult.isSuccess) {
        return draftStatusResult;
    }

    const validation = await validateConcessionForPublishing(concession);
    if (!validation.isValid || !validation.publicationForm.isSuccess) {
        return success({ outcome: "notReadyToPublish" as const, validation });
    }

    if (await isConcessionAwaitingProcedureBatchClosing(concession)) {
        return success({ outcome: "procedureBatchNotClosed" as const });
    }

    const beginResult = concession.beginPublication();
    if (!beginResult.isSuccess) {
        return beginResult;
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.concession,
        operationType:
            applicationLogOperationType.submitConcessionForPublication,
    });

    const submitResult = await submitConcessionPublicationSet({
        concessionPublicationIds: validation.publicationForm.value.forms.map(
            (form) => form.concessionPublicationId,
        ),
        concession,
        noticeAuthorEmail,
        onSubmitted: async (submissionIds) => {
            await concessionRepository.update(concession);
            await writeLog({
                concessionId: concession.id,
                origin: concession.origin,
                ...toSubmissionLogContext(submissionIds),
            });
        },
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

    const [submissionId = ""] = submitResult.value.submissionIds;

    return success({ outcome: "submitted" as const, submissionId });
}

// The first form's submission, plus any companion's, so a set of one keeps
// the entry it always had.
function toSubmissionLogContext(submissionIds: readonly string[]): {
    readonly submissionId: string | undefined;
    readonly companionSubmissionIds?: readonly string[];
} {
    const [submissionId, ...companionSubmissionIds] = submissionIds;

    return companionSubmissionIds.length > 0
        ? { submissionId, companionSubmissionIds }
        : { submissionId };
}
