"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import {
    formValidationService,
    useFormAction,
} from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { NkrMessage } from "@/components/common/nkr-message";
import { NkrConfirmationDialog } from "@/components/dialogs/nkr-confirmation-dialog";
import { NkrDatePicker } from "@/components/forms/nkr-date-picker";
import { NkrForm } from "@/components/forms/nkr-form";
import { NkrTextInput } from "@/components/forms/nkr-input";
import { useRefreshWhile } from "@/components/hooks/use-refresh-while";
import { Button } from "@/components/ui/button";
import { FieldSet } from "@/components/ui/field";
import { confirmConcessionGazettePublicationAction } from "../../application/confirm-concession-gazette-publication/confirm-concession-gazette-publication.action";
import { publishConcessionWithoutStateGazetteIssueAction } from "../../application/publish-concession-without-state-gazette-issue/publish-concession-without-state-gazette-issue.action";
import { withdrawConcessionPublicationAction } from "../../application/withdraw-concession-publication/withdraw-concession-publication.action";
import { maxStateGazetteIssueNumberLength } from "../../domain/concession-publication";

// Step two of publishing a below-threshold ЗК concession, and of publishing a ЗК
// amendment's national notice. The two values are submitted together rather
// than autosaved the way notice answers are: half an issue reference means
// nothing, and persisting one would leave the row claiming a Държавен вестник
// issue that no publication confirmed.
//
// Two things differ for an amendment. The description says that confirming
// applies the amendment, which the officer is told before they confirm rather
// than after. And the confirmation is where the amendment ceases to exist —
// apply-back deletes it — so the operator is carried to the original with the
// merge notice, which is the moment that notice describes.
export type ConcessionStateGazetteTarget =
    | { readonly kind: "awardNotice" }
    | {
          readonly kind: "amendmentNotice";
          readonly originalConcessionHref: string;
      };

export function ConcessionStateGazettePanel({
    concessionPublicationId,
    isSubmitted,
    target,
}: {
    readonly concessionPublicationId: string;
    readonly isSubmitted: boolean;
    readonly target: ConcessionStateGazetteTarget;
}) {
    const t = useTranslator();
    const router = useRouter();
    const [issueNumber, setIssueNumber] = useState("");
    const [issueDate, setIssueDate] = useState<Date | null>(null);
    const [isWithdrawing, startWithdrawing] = useTransition();
    const [isPublishWithoutIssueOpen, setIsPublishWithoutIssueOpen] =
        useState(false);
    const [isPublishingWithoutIssue, startPublishingWithoutIssue] =
        useTransition();

    useRefreshWhile(!isSubmitted);

    // Publishing, with the issue or without it, starts the apply-back that
    // deletes an amendment, so staying would leave the operator on a route about
    // to 404: they go to the original, where the merge notice explains the wait.
    // Otherwise the panel is replaced by the published outcome, and without the
    // refetch the author is left looking at the form they just submitted.
    function leaveAfterPublishing() {
        if (target.kind === "amendmentNotice") {
            router.push(target.originalConcessionHref);
            return;
        }

        router.refresh();
    }

    const { isPending, error, formProps } = useFormAction({
        action: confirmConcessionGazettePublicationAction,
        successMessage: str.concessions.publication.stateGazette.confirmed,
        onSuccessAction: leaveAfterPublishing,
        // Both values go over as the officer left them, unanswered included: the
        // entity answers a blank field with a localized required issue against
        // that field's own path, which is what puts the message under the input
        // rather than surfacing a wire-level type complaint.
        toInputAction: () => ({
            concessionPublicationId,
            stateGazetteIssueNumber: issueNumber,
            stateGazetteIssueDate: issueDate,
        }),
    });

    function withdraw() {
        startWithdrawing(async () => {
            const result = await withdrawConcessionPublicationAction({
                concessionPublicationId,
            });

            if (!result.isSuccess) {
                formValidationService.showToastError(result.error, t, true);
                return;
            }

            toast.success(
                t(str.concessions.publication.stateGazette.withdrawn),
            );
            // The withdraw returns the concession to Draft, which replaces this
            // panel with the publish checklist.
            router.refresh();
        });
    }

    function publishWithoutIssue() {
        startPublishingWithoutIssue(async () => {
            const result =
                await publishConcessionWithoutStateGazetteIssueAction({
                    concessionPublicationId,
                });

            if (!result.isSuccess) {
                formValidationService.showToastError(result.error, t, true);
                return;
            }

            setIsPublishWithoutIssueOpen(false);
            toast.success(
                t(
                    target.kind === "amendmentNotice"
                        ? str.concessions.publication.stateGazette
                              .publishedAmendmentWithoutIssue
                        : str.concessions.publication.stateGazette
                              .publishedWithoutIssue,
                ),
            );
            leaveAfterPublishing();
        });
    }

    const isBusy = isPending || isWithdrawing || isPublishingWithoutIssue;

    function description() {
        if (!isSubmitted) {
            return str.concessions.publication.stateGazette.awaitingSubmission;
        }

        return target.kind === "amendmentNotice"
            ? str.concessions.publication.stateGazette.amendmentDescription
            : str.concessions.publication.stateGazette.description;
    }

    return (
        <div className="flex flex-col gap-4">
            <NkrMessage
                description={description()}
                title={str.concessions.publication.stateGazette.title}
                variant="info"
            />
            <NkrForm className="grid gap-6" {...formProps}>
                {/* One disabled boundary over the inputs and every button,
                    rather than a prop per control: each way out of this state
                    locks the others out, and a guard repeated per button is one
                    a later control can be added without. */}
                <FieldSet className="gap-6" disabled={isBusy || !isSubmitted}>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <NkrTextInput
                            autoComplete="off"
                            characterLimit={maxStateGazetteIssueNumberLength}
                            label={t(
                                str.concessions.publication.stateGazette
                                    .issueNumber,
                            )}
                            name="stateGazetteIssueNumber"
                            onChange={(event) =>
                                setIssueNumber(event.target.value)
                            }
                            required
                            resultError={error}
                            showRequiredMark
                            value={issueNumber}
                        />
                        <NkrDatePicker
                            label={
                                str.concessions.publication.stateGazette
                                    .issueDate
                            }
                            name="stateGazetteIssueDate"
                            onValueChange={(date) => setIssueDate(date ?? null)}
                            required
                            resultError={error}
                            showRequiredMark
                            value={issueDate}
                        />
                    </div>
                    <div className="flex flex-wrap gap-3">
                        <Button color="orange" type="submit">
                            {t(
                                isPending
                                    ? str.concessions.publication.stateGazette
                                          .confirming
                                    : str.concessions.publication.stateGazette
                                          .confirm,
                            )}
                        </Button>
                        <Button
                            emphasis="secondary"
                            onClick={() => setIsPublishWithoutIssueOpen(true)}
                            type="button"
                        >
                            {t(
                                str.concessions.publication.stateGazette
                                    .publishWithoutIssue,
                            )}
                        </Button>
                        <Button
                            emphasis="secondary"
                            onClick={withdraw}
                            type="button"
                        >
                            {t(
                                isWithdrawing
                                    ? str.concessions.publication.stateGazette
                                          .withdrawing
                                    : str.concessions.publication.stateGazette
                                          .withdraw,
                            )}
                        </Button>
                    </div>
                </FieldSet>
            </NkrForm>
            <NkrConfirmationDialog
                cancel={{ disabled: isPublishingWithoutIssue }}
                confirm={{
                    color: "orange",
                    disabled: isPublishingWithoutIssue,
                    labelKeyword: isPublishingWithoutIssue
                        ? str.concessions.publication.stateGazette
                              .publishingWithoutIssue
                        : str.concessions.publication.stateGazette
                              .publishWithoutIssue,
                    onClick: publishWithoutIssue,
                }}
                description={
                    target.kind === "amendmentNotice"
                        ? str.concessions.publication.stateGazette
                              .publishWithoutIssueAmendmentDescription
                        : str.concessions.publication.stateGazette
                              .publishWithoutIssueDescription
                }
                onOpenChangeAction={setIsPublishWithoutIssueOpen}
                open={isPublishWithoutIssueOpen}
                title={
                    str.concessions.publication.stateGazette
                        .publishWithoutIssueTitle
                }
            />
        </div>
    );
}
