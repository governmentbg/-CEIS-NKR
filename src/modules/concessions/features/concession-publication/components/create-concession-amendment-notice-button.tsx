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
    ConcessionModificationGround,
    concessionModificationGrounds,
    officialJournalModificationGrounds,
} from "@/building-blocks/domain/concession-modification-ground";
import { NkrMessage } from "@/components/common/nkr-message";
import { NkrDialog } from "@/components/dialogs/nkr-dialog";
import { NkrRadioGroup } from "@/components/forms/nkr-radio-group";
import { Button } from "@/components/ui/button";
import { createConcessionAmendmentNoticeAction } from "../application/create-concession-amendment-notice/create-concession-amendment-notice.action";

const groundKeywords: Record<ConcessionModificationGround, Keyword> = {
    [ConcessionModificationGround.AdditionalWorksServices]:
        str.concessions.publication.amendmentGround.grounds
            .additionalWorksServices,
    [ConcessionModificationGround.UnforeseenCircumstances]:
        str.concessions.publication.amendmentGround.grounds
            .unforeseenCircumstances,
    [ConcessionModificationGround.ReviewClause]:
        str.concessions.publication.amendmentGround.grounds.reviewClause,
    [ConcessionModificationGround.NonSubstantial]:
        str.concessions.publication.amendmentGround.grounds.nonSubstantial,
    [ConcessionModificationGround.DeMinimis]:
        str.concessions.publication.amendmentGround.grounds.deMinimis,
    [ConcessionModificationGround.ConcessionaireReplacement]:
        str.concessions.publication.amendmentGround.grounds
            .concessionaireReplacement,
};

// A concession under Приложение № 4 always corrects its Формуляр; the ground
// decides only whether the TED notice joins it
// (docs/adr/0023-zk-annex4-exception-concessions.md).
function groundOutcomeKeyword(
    isOfficialJournalGround: boolean,
    isLotForm: boolean,
): Keyword {
    const copy = str.concessions.publication.amendmentGround;

    if (isLotForm) {
        return isOfficialJournalGround
            ? copy.lotFormWithOfficialJournalForm
            : copy.lotFormOnly;
    }

    return isOfficialJournalGround
        ? copy.officialJournalForm
        : copy.nationalForm;
}

// One click and one notice wherever the routing already decides which form the
// amendment is announced on; the dialog opens only for the case that has a
// choice — a ЗК amendment above the European threshold, where Article 43(1)
// sends two of the six grounds to the Official Journal and the other four to the
// national register.
//
// The dialog asks the legal ground of the допълнително споразумение rather than
// which notice to produce: the operator knows the ground, and asking which form
// to use would make them the router for a rule that comes from a directive. It
// names the form the answer selects so the outcome is not a surprise.
export function CreateConcessionAmendmentNoticeButton({
    concessionId,
    organizationId,
    isLotForm = false,
    requiresGroundChoice = false,
}: {
    readonly concessionId: string;
    readonly organizationId: string;
    // A ЗПБ/ЗВ amendment fills the opening Формуляр again as a corrigendum, so
    // the affordance speaks «формуляр» rather than «обявление»
    // (docs/adr/0014-zpb-zv-concession-lot-forms.md).
    readonly isLotForm?: boolean;
    readonly requiresGroundChoice?: boolean;
}) {
    const t = useTranslator();
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [ground, setGround] = useState<ConcessionModificationGround | null>(
        null,
    );

    const copy = str.concessions.publication.amendmentGround;
    const affordanceCopy = isLotForm
        ? {
              create: str.concessions.publication.lotForm.createAmendment,
              creating: str.concessions.publication.lotForm.creating,
              created: str.concessions.publication.lotForm.amendmentCreated,
          }
        : {
              create: str.concessions.publication.createAmendmentNotice,
              creating: str.concessions.publication.creatingAmendmentNotice,
              created: str.concessions.publication.amendmentNoticeCreated,
          };

    function create(modificationGround: ConcessionModificationGround | null) {
        startTransition(async () => {
            const result = await createConcessionAmendmentNoticeAction({
                concessionId,
                ...(modificationGround ? { modificationGround } : {}),
            });

            if (!result.isSuccess) {
                formValidationService.showToastError(result.error, t, true);
                return;
            }

            setIsDialogOpen(false);
            toast.success(t(affordanceCopy.created));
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

    if (!requiresGroundChoice) {
        return (
            <div>
                <Button disabled={isPending} onClick={() => create(null)}>
                    {t(
                        isPending
                            ? affordanceCopy.creating
                            : affordanceCopy.create,
                    )}
                </Button>
            </div>
        );
    }

    return (
        <div>
            <Button disabled={isPending} onClick={() => setIsDialogOpen(true)}>
                {t(str.concessions.publication.createAmendmentNotice)}
            </Button>
            <NkrDialog
                className="sm:max-w-2xl"
                confirm={{
                    disabled: isPending || ground === null,
                    labelKeyword: isPending
                        ? str.concessions.publication.creatingAmendmentNotice
                        : copy.confirm,
                    onClick: () => create(ground),
                }}
                cancel={{ disabled: isPending }}
                description={copy.explanation}
                onOpenChangeAction={handleOpenChange}
                open={isDialogOpen}
                title={copy.title}
            >
                <div className="grid gap-4">
                    <NkrRadioGroup
                        disabled={isPending}
                        label={t(copy.label)}
                        onValueChange={(value) =>
                            setGround(value as ConcessionModificationGround)
                        }
                        options={concessionModificationGrounds.map((value) => ({
                            value,
                            label: t(groundKeywords[value]),
                        }))}
                        required
                        value={ground}
                    />
                    {ground !== null && (
                        <NkrMessage
                            description={groundOutcomeKeyword(
                                officialJournalModificationGrounds.has(ground),
                                isLotForm,
                            )}
                        />
                    )}
                </div>
            </NkrDialog>
        </div>
    );
}
