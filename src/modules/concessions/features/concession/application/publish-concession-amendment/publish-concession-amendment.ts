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
import { ConcessionStatus } from "../../domain/concession-status";
import { concessionRepository } from "../../infrastructure/concession-repository";
import {
    type ConcessionAmendmentPublishingValidation,
    validateConcessionAmendmentForPublishing,
} from "./validate-concession-amendment-for-publishing/validate-concession-amendment-for-publishing";

export interface PublishConcessionAmendmentCommand {
    readonly concession: Concession;
    readonly noticeAuthorEmail: string;
}

export type PublishConcessionAmendmentOutcome =
    | {
          readonly outcome: "submitted";
          readonly submissionId: string;
          readonly originalConcessionId: string;
          // Whether the notice parks until an officer reports the Държавен
          // вестник issue that carried it. While it does, the amendment is still
          // its own copy and the operator stays on it to finish the step, rather
          // than being sent to an original nothing has merged into yet.
          readonly awaitsGazetteConfirmation: boolean;
      }
    | {
          readonly outcome: "notReadyToPublish";
          readonly validation: ConcessionAmendmentPublishingValidation;
      }
    | {
          readonly outcome: "validationFailed";
          readonly validationReport: PublicationFormValidationReport;
      };

// Hands every form of the amendment's own notice set over for publication, in
// one transaction. beginPublication()
// freezes the amendment's basic data and documents exactly as it freezes a
// first-time draft's, and the published notice is what triggers apply-back.
//
// A notice the provider refuses schedules nothing and so must leave the amendment
// publishable: beginPublication() is applied in memory only, and the
// validationFailed branch returns before the repository update, so the status the
// author sees is still Draft.
export async function publishConcessionAmendment({
    concession,
    noticeAuthorEmail,
}: PublishConcessionAmendmentCommand): Promise<
    Result<PublishConcessionAmendmentOutcome>
> {
    if (!concession.isAmendment) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.concessions.errors.notAnAmendment,
        });
    }

    // Nothing new may be announced for a dead register entry. A notice the
    // publisher has already accepted is public reality and still applies back;
    // this closes the window before the hand-over.
    const originalResult = await ensureOriginalNotTerminated(concession);
    if (!originalResult.isSuccess) {
        return originalResult;
    }

    const { originalConcessionId, originalContractDurationMonths } =
        originalResult.value;

    const draftStatusResult = concession.ensureInDraftStatus();
    if (!draftStatusResult.isSuccess) {
        return draftStatusResult;
    }

    const validation =
        await validateConcessionAmendmentForPublishing(concession);

    if (!validation.isValid || !validation.publicationForm.isSuccess) {
        return success({ outcome: "notReadyToPublish" as const, validation });
    }

    const beginResult = concession.beginPublication({
        originalContractDurationMonths,
    });
    if (!beginResult.isSuccess) {
        return beginResult;
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.concession,
        operationType:
            applicationLogOperationType.submitConcessionAmendmentForPublication,
    });

    const submitResult = await submitConcessionPublicationSet({
        concessionPublicationIds: validation.publicationForm.value.forms.map(
            (form) => form.concessionPublicationId,
        ),
        concession,
        noticeAuthorEmail,
        onSubmitted: async (submissionIds) => {
            const [submissionId, ...companionSubmissionIds] = submissionIds;

            await concessionRepository.update(concession);
            await writeLog({
                concessionId: originalConcessionId,
                amendmentId: concession.id,
                submissionId,
                ...(companionSubmissionIds.length > 0
                    ? { companionSubmissionIds }
                    : {}),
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

    return success({
        outcome: "submitted" as const,
        submissionId,
        originalConcessionId,
        awaitsGazetteConfirmation: submitResult.value.awaitsGazetteConfirmation,
    });
}

async function ensureOriginalNotTerminated(amendment: Concession): Promise<
    Result<{
        originalConcessionId: string;
        originalContractDurationMonths: number | null;
    }>
> {
    const originalId = amendment.amendmentOfConcessionId;
    if (originalId === null) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.concessions.errors.notAnAmendment,
        });
    }

    const original = await concessionRepository.findById(originalId);
    if (!original) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.concessions.errors.notFound,
        });
    }

    if (original.status === ConcessionStatus.Terminated) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.concessions.errors.amendmentOriginalTerminated,
        });
    }

    return success({
        originalConcessionId: originalId,
        originalContractDurationMonths: original.contractDurationMonths,
    });
}
