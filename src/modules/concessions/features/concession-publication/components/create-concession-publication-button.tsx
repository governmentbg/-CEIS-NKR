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
import {
    ConcessionNoticeRegime,
    concessionNoticeRegimes,
} from "@/building-blocks/domain/concession-notice-regime";
import { NkrMessage } from "@/components/common/nkr-message";
import { NkrDialog } from "@/components/dialogs/nkr-dialog";
import { NkrRadioGroup } from "@/components/forms/nkr-radio-group";
import { Button } from "@/components/ui/button";
import { createConcessionPublicationAction } from "../application/create-concession-publication/create-concession-publication.action";

// The two Official Journal award notices a mixed-subject concession chooses
// between, each named by its own form and the case it applies to. The dialog
// names the forms themselves rather than asking the чл. 8, ал. 3 question, by
// decision (docs/adr/0032-zk-light-regime-social-services-notices.md).
const regimeChoiceOptions: Readonly<
    Record<
        ConcessionNoticeRegime,
        { readonly title: Keyword; readonly explanation: Keyword }
    >
> = {
    [ConcessionNoticeRegime.Light]: {
        title: str.concessions.publication.formNames.tedCanSocial35,
        explanation: str.concessions.publication.regimeChoice.lightExplanation,
    },
    [ConcessionNoticeRegime.Standard]: {
        title: str.concessions.publication.formNames.tedCan32,
        explanation:
            str.concessions.publication.regimeChoice.standardExplanation,
    },
};

// Light regime first, as the procedure's dialog lists its forms.
const regimeChoiceOrder: readonly ConcessionNoticeRegime[] = [
    ConcessionNoticeRegime.Light,
    ...concessionNoticeRegimes.filter(
        (regime) => regime !== ConcessionNoticeRegime.Light,
    ),
];

export function CreateConcessionPublicationButton({
    concessionId,
    organizationId,
    isLotForm = false,
    withCompanionNotice = false,
    requiresRegimeChoice = false,
    preselectedRegime = null,
}: {
    readonly concessionId: string;
    readonly organizationId: string;
    // A ЗПБ/ЗВ concession mints an internal-only Формуляр rather than a notice,
    // so the whole affordance speaks «формуляр»
    // (docs/adr/0014-zpb-zv-concession-lot-forms.md).
    readonly isLotForm?: boolean;
    // A concession under Приложение № 4 above the threshold mints its TED
    // notice together with the Формуляр
    // (docs/adr/0023-zk-annex4-exception-concessions.md).
    readonly withCompanionNotice?: boolean;
    // The routing has two award notices and no answer yet, so the click opens
    // the dialog that asks which regime the concession is announced under.
    readonly requiresRegimeChoice?: boolean;
    // The regime of the procedure's published opening notice, which the dialog
    // opens on so the consistent chain is the default; null where there is no
    // such notice, and the dialog opens with nothing selected.
    readonly preselectedRegime?: ConcessionNoticeRegime | null;
}) {
    const t = useTranslator();
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [regime, setRegime] = useState<ConcessionNoticeRegime | null>(
        preselectedRegime,
    );

    const copy = isLotForm
        ? {
              empty: str.concessions.publication.lotForm.empty,
              create: withCompanionNotice
                  ? str.concessions.publication.lotForm.createWithNotice
                  : str.concessions.publication.lotForm.create,
              creating: str.concessions.publication.lotForm.creating,
              created: withCompanionNotice
                  ? str.concessions.publication.lotForm.createdWithNotice
                  : str.concessions.publication.lotForm.created,
          }
        : {
              empty: str.concessions.publication.empty,
              create: str.concessions.publication.create,
              creating: str.concessions.publication.creating,
              created: str.concessions.publication.created,
          };
    const regimeCopy = str.concessions.publication.regimeChoice;
    // A Формуляр set mints the Формуляр and the TED notice together, so its
    // confirm says so, as the trigger does.
    const confirmKeyword = isLotForm ? copy.create : regimeCopy.confirm;

    function create(chosenRegime: ConcessionNoticeRegime | null) {
        startTransition(async () => {
            const result = await createConcessionPublicationAction({
                concessionId,
                ...(chosenRegime ? { regime: chosenRegime } : {}),
            });

            if (!result.isSuccess) {
                formValidationService.showToastError(result.error, t, true);
                return;
            }

            setIsDialogOpen(false);
            toast.success(t(copy.created));
            const { concessionPublicationId, firstSectionId } = result.value;
            if (firstSectionId === null) {
                router.refresh();
                return;
            }

            router.push(
                `/concedent/${organizationId}/concessions/${concessionId}/publication-form/${concessionPublicationId}/${firstSectionId}`,
            );
        });
    }

    function handleOpenChange(next: boolean) {
        // A pending create must finish before the dialog closes, so a late
        // failure cannot report against a dialog the operator has dismissed.
        if (!next && isPending) {
            return;
        }
        setIsDialogOpen(next);
    }

    return (
        <div className="flex flex-col items-start gap-4 rounded-lg border border-border p-6">
            <p className="text-muted-foreground text-sm">{t(copy.empty)}</p>
            <Button
                color="orange"
                disabled={isPending}
                onClick={() =>
                    requiresRegimeChoice ? setIsDialogOpen(true) : create(null)
                }
            >
                {t(
                    isPending && !requiresRegimeChoice
                        ? copy.creating
                        : copy.create,
                )}
            </Button>
            {requiresRegimeChoice && (
                <NkrDialog
                    cancel={{ disabled: isPending }}
                    className="sm:max-w-2xl"
                    confirm={{
                        disabled: isPending || regime === null,
                        labelKeyword: isPending
                            ? copy.creating
                            : confirmKeyword,
                        onClick: () => create(regime),
                    }}
                    description={regimeCopy.explanation}
                    onOpenChangeAction={handleOpenChange}
                    open={isDialogOpen}
                    title={regimeCopy.title}
                >
                    <div className="grid gap-4">
                        <NkrMessage
                            description={regimeCopy.warning}
                            variant="warning"
                        />
                        <NkrRadioGroup
                            disabled={isPending}
                            label={t(regimeCopy.label)}
                            onValueChange={(value) =>
                                setRegime(value as ConcessionNoticeRegime)
                            }
                            options={regimeChoiceOrder.map((candidate) => ({
                                value: candidate,
                                label: t(regimeChoiceOptions[candidate].title),
                                description: t(
                                    regimeChoiceOptions[candidate].explanation,
                                ),
                            }))}
                            required
                            value={regime}
                        />
                    </div>
                </NkrDialog>
            )}
        </div>
    );
}
