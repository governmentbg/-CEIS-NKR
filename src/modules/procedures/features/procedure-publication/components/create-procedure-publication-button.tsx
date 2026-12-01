"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { formValidationService } from "@/building-blocks/application/forms";
import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { TedPublicationFormKey } from "@/building-blocks/publication-forms-shared/domain";
import { NkrMessage } from "@/components/common/nkr-message";
import { NkrDialog } from "@/components/dialogs/nkr-dialog";
import { NkrRadioGroup } from "@/components/forms/nkr-radio-group";
import { Button } from "@/components/ui/button";
import { createProcedurePublicationAction } from "../application/create-procedure-publication/create-procedure-publication.action";
import type { ProcedurePublicationFormKey } from "../domain/procedure-publication";

// The two Official Journal opening notices a mixed-subject procedure chooses
// between, each named by its own form and the case it applies to. The dialog
// names the forms themselves rather than asking the чл. 8, ал. 3 question, by
// decision (docs/adr/0032-zk-light-regime-social-services-notices.md).
const regimeChoiceOptions: Readonly<
    Record<string, { readonly title: Keyword; readonly explanation: Keyword }>
> = {
    [TedPublicationFormKey.PriorInformationNotice]: {
        title: str.procedures.publication.formNames.tedPinCfcSocial14,
        explanation: str.procedures.publication.regimeChoice.lightExplanation,
    },
    [TedPublicationFormKey.ConcessionNotice]: {
        title: str.procedures.publication.formNames.tedCn19,
        explanation:
            str.procedures.publication.regimeChoice.standardExplanation,
    },
};

// One click and one notice wherever the routing already decides which form the
// procedure opens on; the dialog opens only for the case that has a choice — a
// services procedure above the European threshold whose Приложение № 3
// services share the subject with other services, where чл. 8, ал. 3 ЗК turns
// on a comparison of values the register does not hold.
export function CreateProcedurePublicationButton({
    organizationId,
    procedureId,
    candidateFormKeys = [],
}: {
    readonly organizationId: string;
    readonly procedureId: string;
    // The forms the officer chooses between; empty wherever the routing names
    // one form and the create needs no choice.
    readonly candidateFormKeys?: readonly ProcedurePublicationFormKey[];
}) {
    const t = useTranslator();
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [formKey, setFormKey] = useState<ProcedurePublicationFormKey | null>(
        null,
    );

    const requiresRegimeChoice = candidateFormKeys.length > 1;
    const copy = str.procedures.publication.regimeChoice;

    function create(chosenFormKey: ProcedurePublicationFormKey | null) {
        startTransition(async () => {
            const result = await createProcedurePublicationAction({
                procedureId,
                ...(chosenFormKey ? { formKey: chosenFormKey } : {}),
            });

            if (!result.isSuccess) {
                formValidationService.showToastError(result.error, t, true);
                return;
            }

            setIsDialogOpen(false);
            toast.success(t(str.procedures.publication.created));
            const { procedurePublicationId, firstSectionId } = result.value;
            if (firstSectionId === null) {
                router.refresh();
                return;
            }

            router.push(
                `/concedent/${organizationId}/procedures/${procedureId}/publication-form/${procedurePublicationId}/${firstSectionId}`,
            );
        });
    }

    function handleOpenChange(next: boolean) {
        // A pending create must finish before the dialog closes, so a late
        // failure cannot report against a dialog the officer has dismissed.
        if (!next && isPending) {
            return;
        }
        setIsDialogOpen(next);
    }

    return (
        <div className="flex flex-col items-start gap-4 rounded-lg border border-border p-6">
            <p className="text-muted-foreground text-sm">
                {t(str.procedures.publication.empty)}
            </p>
            <Button
                color="orange"
                disabled={isPending}
                onClick={() =>
                    requiresRegimeChoice ? setIsDialogOpen(true) : create(null)
                }
            >
                {t(
                    isPending && !requiresRegimeChoice
                        ? str.procedures.publication.creating
                        : str.procedures.publication.create,
                )}
            </Button>
            {requiresRegimeChoice && (
                <NkrDialog
                    cancel={{ disabled: isPending }}
                    className="sm:max-w-2xl"
                    confirm={{
                        disabled: isPending || formKey === null,
                        labelKeyword: isPending
                            ? str.procedures.publication.creating
                            : copy.confirm,
                        onClick: () => create(formKey),
                    }}
                    description={copy.explanation}
                    onOpenChangeAction={handleOpenChange}
                    open={isDialogOpen}
                    title={copy.title}
                >
                    <div className="grid gap-4">
                        <NkrMessage
                            description={copy.warning}
                            variant="warning"
                        />
                        <NkrRadioGroup
                            disabled={isPending}
                            label={t(copy.label)}
                            onValueChange={(value) =>
                                setFormKey(value as ProcedurePublicationFormKey)
                            }
                            options={candidateFormKeys.map((candidate) => {
                                const option = regimeChoiceOptions[candidate];

                                return {
                                    value: candidate,
                                    label: option ? t(option.title) : candidate,
                                    description: option
                                        ? t(option.explanation)
                                        : undefined,
                                };
                            })}
                            required
                            value={formKey}
                        />
                    </div>
                </NkrDialog>
            )}
        </div>
    );
}
