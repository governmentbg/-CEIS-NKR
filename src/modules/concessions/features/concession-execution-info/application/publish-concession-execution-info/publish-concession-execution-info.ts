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
import type { Concession } from "../../../concession";
import type { ConcessionExecutionInfo } from "../../domain/concession-execution-info";
import { concessionExecutionInfoRepository } from "../../infrastructure/concession-execution-info-repository";
import { createConcessionExecutionInfoBindingResolver } from "../concession-execution-info-binding-resolver";

export interface PublishConcessionExecutionInfoCommand {
    readonly executionInfo: ConcessionExecutionInfo;
    readonly concession: Concession;
    readonly noticeAuthorEmail: string;
}

export type PublishConcessionExecutionInfoOutcome =
    | { readonly outcome: "submitted" }
    | {
          readonly outcome: "validationFailed";
          readonly validationReport: PublicationFormValidationReport;
      };

// Publishing is the shared submit: it always re-validates, because the bg
// provider validates against the current day, so a report whose bound values
// changed since its checkpoint cannot publish stale answers. The bg provider
// then publishes the form in the worker pass this schedules. The row's mirror
// is written inside the hand-over's own transaction, so it commits with the
// form and the event that pass completes from. A published report is
// immutable; a correction is a new report for the same year.
export async function publishConcessionExecutionInfo({
    executionInfo,
    concession,
    noticeAuthorEmail,
}: PublishConcessionExecutionInfoCommand): Promise<
    Result<PublishConcessionExecutionInfoOutcome>
> {
    const enrichedResult = concession.ensureNotAwaitingEnrichment();
    if (!enrichedResult.isSuccess) {
        return enrichedResult;
    }

    if (executionInfo.isPublished) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                str.concessions.executionInfo.errors.alreadyPublished,
        });
    }

    const submitResult = await publicationFormService.submitDraft(
        executionInfo.publicationFormId,
        noticeAuthorEmail,
        createConcessionExecutionInfoBindingResolver(concession, executionInfo),
        {
            onSubmitted: async () => {
                executionInfo.syncStatus(PublicationFormStatus.Submitting);
                await concessionExecutionInfoRepository.save(executionInfo);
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

    return success({ outcome: "submitted" as const });
}
