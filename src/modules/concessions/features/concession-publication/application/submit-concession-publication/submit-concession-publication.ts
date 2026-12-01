import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransactionForResult } from "@/building-blocks/infrastructure/database";
import {
    PublicationFormStatus,
    type PublicationFormValidationReport,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import type { Concession } from "../../../concession";
import { concessionPublicationRepository } from "../../infrastructure/concession-publication-repository";
import { createConcessionBindingResolver } from "../concession-binding-resolver";

export interface SubmitConcessionPublicationCommand {
    readonly concessionPublicationId: string;
    readonly concession: Concession;
    readonly noticeAuthorEmail: string;
}

export type SubmitConcessionPublicationOutcome =
    | {
          readonly outcome: "submitted";
          readonly submissionId: string;
          // Whether this notice parks until an officer reports the Държавен
          // вестник issue that carried it, rather than publishing as the
          // hand-over completes. Answered here because this is where the
          // notice's form key and the concession's law are both in hand.
          readonly awaitsGazetteConfirmation: boolean;
      }
    | {
          readonly outcome: "validationFailed";
          readonly validationReport: PublicationFormValidationReport;
      };

// submitDraft validates (or reuses the ReadyToSubmit checkpoint), bakes the
// answers and schedules the external submission in one shared flow, so this use
// case only links the outcome back to the concession. The link mirror is written
// inside the hand-over's own transaction, so it commits with the form and the
// event the worker completes the pass from.
export async function submitConcessionPublication({
    concessionPublicationId,
    concession,
    noticeAuthorEmail,
}: SubmitConcessionPublicationCommand): Promise<
    Result<SubmitConcessionPublicationOutcome>
> {
    const concessionPublication =
        await concessionPublicationRepository.findById(concessionPublicationId);

    if (!concessionPublication) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.concessions.errors.notFound,
        });
    }

    const submitResult = await publicationFormService.submitDraft(
        concessionPublication.publicationFormId,
        noticeAuthorEmail,
        createConcessionBindingResolver(concession),
        {
            onSubmitted: async () => {
                concessionPublication.syncStatus(
                    PublicationFormStatus.Submitting,
                );
                await concessionPublicationRepository.update(
                    concessionPublication,
                );
            },
        },
    );

    if (!submitResult.isSuccess) {
        return submitResult;
    }

    // A refused notice leaves the form where it was and schedules nothing, so
    // the report travels back to the author and the link keeps its status.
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
                concessionPublication.formKey,
                { concessionLaw: concession.law },
            ),
    });
}

export interface SubmitConcessionPublicationSetCommand {
    readonly concessionPublicationIds: readonly string[];
    readonly concession: Concession;
    readonly noticeAuthorEmail: string;
    // The caller's own writes — the concession's status, its audit entry — made
    // inside the same transaction once every form is handed over.
    readonly onSubmitted: (submissionIds: readonly string[]) => Promise<void>;
}

export type SubmitConcessionPublicationSetOutcome =
    | {
          readonly outcome: "submitted";
          readonly submissionIds: readonly string[];
          readonly awaitsGazetteConfirmation: boolean;
      }
    | {
          readonly outcome: "validationFailed";
          readonly validationReport: PublicationFormValidationReport;
      };

// Hands over every form of a publication step's required set in one
// transaction, which this function opens and owns: a form the provider refuses,
// or any failure, rolls back every hand-over already made, so the concession is
// never left with half its set submitted
// (docs/adr/0023-zk-annex4-exception-concessions.md). A refusal is not a failed
// Result, so it leaves the transaction as a sentinel and returns as the
// validationFailed outcome once the rollback is done.
export async function submitConcessionPublicationSet({
    concessionPublicationIds,
    concession,
    noticeAuthorEmail,
    onSubmitted,
}: SubmitConcessionPublicationSetCommand): Promise<
    Result<SubmitConcessionPublicationSetOutcome>
> {
    try {
        return await executeInTransactionForResult(async () => {
            const submissionIds: string[] = [];
            let awaitsGazetteConfirmation = false;

            for (const concessionPublicationId of concessionPublicationIds) {
                const submitResult = await submitConcessionPublication({
                    concessionPublicationId,
                    concession,
                    noticeAuthorEmail,
                });

                if (!submitResult.isSuccess) {
                    return submitResult;
                }

                if (submitResult.value.outcome === "validationFailed") {
                    throw new PublicationSetValidationFailed(
                        submitResult.value.validationReport,
                    );
                }

                submissionIds.push(submitResult.value.submissionId);
                awaitsGazetteConfirmation ||=
                    submitResult.value.awaitsGazetteConfirmation;
            }

            await onSubmitted(submissionIds);

            return success({
                outcome: "submitted" as const,
                submissionIds,
                awaitsGazetteConfirmation,
            });
        });
    } catch (error) {
        if (error instanceof PublicationSetValidationFailed) {
            return success({
                outcome: "validationFailed" as const,
                validationReport: error.validationReport,
            });
        }

        throw error;
    }
}

class PublicationSetValidationFailed extends Error {
    constructor(readonly validationReport: PublicationFormValidationReport) {
        super("A form of the publication set failed validation at submit.");
    }
}
