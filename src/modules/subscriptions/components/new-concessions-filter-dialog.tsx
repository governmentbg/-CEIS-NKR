"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import {
    formValidationService,
    useFormAction,
} from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { NkrDialog } from "@/components/dialogs/nkr-dialog";
import { NkrForm } from "@/components/forms/nkr-form";
import { Button } from "@/components/ui/button";
import { DialogClose } from "@/components/ui/dialog";
import { FieldError, FieldSet } from "@/components/ui/field";
import { addSubscriptionFilterAction } from "../application/add-subscription-filter/add-subscription-filter.action";
import { updateSubscriptionFilterAction } from "../application/update-subscription-filter/update-subscription-filter.action";
import type {
    CanonicalNewConcessionsFilter,
    NewConcessionsFilterInput,
} from "../domain/new-concessions-filter";
import { SubscriptionFilterType } from "../domain/subscription-filter-type";
import { NewConcessionsFilterFields } from "./new-concessions-filter-fields";

const emptyFilter: NewConcessionsFilterInput = {};
const formId = "new-concessions-filter-form";

function toFilterInput(
    canonical: CanonicalNewConcessionsFilter,
): NewConcessionsFilterInput {
    return {
        concessionName: canonical.concessionName ?? undefined,
        concedentName: canonical.concedentName ?? undefined,
        concessionaireName: canonical.concessionaireName ?? undefined,
        concessionKinds: canonical.concessionKinds,
        subjectTypes: canonical.subjectTypes,
        districtIds: canonical.districtIds,
        municipalityIds: canonical.municipalityIds,
        settlementIds: canonical.settlementIds,
        isAboveEuropeanThreshold:
            canonical.isAboveEuropeanThreshold ?? undefined,
        hasRelatedProcedure: canonical.hasRelatedProcedure ?? undefined,
    };
}

// The Server Action's zod schema wants mutable arrays; the domain-facing
// NewConcessionsFilterInput deliberately keeps them readonly.
function toMutableFilters(draft: NewConcessionsFilterInput) {
    return {
        ...draft,
        concessionKinds: draft.concessionKinds
            ? [...draft.concessionKinds]
            : undefined,
        subjectTypes: draft.subjectTypes ? [...draft.subjectTypes] : undefined,
        districtIds: draft.districtIds ? [...draft.districtIds] : undefined,
        municipalityIds: draft.municipalityIds
            ? [...draft.municipalityIds]
            : undefined,
        settlementIds: draft.settlementIds
            ? [...draft.settlementIds]
            : undefined,
    };
}

export function NewConcessionsFilterDialog({
    open,
    onOpenChangeAction,
    emailSubscriptionId,
    editing,
}: {
    readonly open: boolean;
    readonly onOpenChangeAction: (open: boolean) => void;
    readonly emailSubscriptionId: string;
    readonly editing: {
        readonly filterId: string;
        readonly filter: CanonicalNewConcessionsFilter;
    } | null;
}) {
    const t = useTranslator();
    const router = useRouter();
    const [draft, setDraft] = useState<NewConcessionsFilterInput>(emptyFilter);

    // biome-ignore lint/correctness/useExhaustiveDependencies: ManageSubscriptionsView passes a new `editing` object literal on every render; keying on filterId instead keeps the draft from being reset by an unrelated parent re-render while the dialog is open.
    useEffect(() => {
        if (open) {
            setDraft(editing ? toFilterInput(editing.filter) : emptyFilter);
        }
    }, [open, editing?.filterId]);

    function closeDialog() {
        addForm.reset();
        editForm.reset();
        onOpenChangeAction(false);
    }

    function handleSaved() {
        closeDialog();
        router.refresh();
    }

    const addForm = useFormAction({
        action: addSubscriptionFilterAction,
        successMessage: str.subscriptions.manage.filterAdded,
        onSuccessAction: handleSaved,
        toInputAction: () => ({
            emailSubscriptionId,
            type: SubscriptionFilterType.NewConcessions,
            filters: toMutableFilters(draft),
        }),
    });
    const editForm = useFormAction({
        action: updateSubscriptionFilterAction,
        successMessage: str.subscriptions.manage.filterUpdated,
        onSuccessAction: handleSaved,
        toInputAction: () => ({
            emailSubscriptionId,
            filterId: editing?.filterId ?? "",
            type: SubscriptionFilterType.NewConcessions,
            filters: toMutableFilters(draft),
        }),
    });
    const activeForm = editing ? editForm : addForm;
    const filtersError = formValidationService.getFieldValidationError(
        activeForm.error,
        "filters",
        t,
    );

    return (
        <NkrDialog
            className="sm:max-w-xl"
            footer={
                <>
                    <DialogClose render={<Button emphasis="secondary" />}>
                        {t(str.core.dialog.cancel)}
                    </DialogClose>
                    <Button
                        color="orange"
                        disabled={activeForm.isPending}
                        form={formId}
                        type="submit"
                    >
                        {t(str.subscriptions.manage.saveAction)}
                    </Button>
                </>
            }
            onOpenChangeAction={(next) =>
                next ? onOpenChangeAction(next) : closeDialog()
            }
            open={open}
            title={
                editing
                    ? str.subscriptions.manage.editNewConcessionsDialogTitle
                    : str.subscriptions.manage.addNewConcessionsDialogTitle
            }
        >
            <NkrForm
                className="grid gap-4 sm:grid-cols-2"
                id={formId}
                {...activeForm.formProps}
            >
                <FieldSet className="contents" disabled={activeForm.isPending}>
                    <NewConcessionsFilterFields
                        onChangeAction={(patch) =>
                            setDraft((current) => ({ ...current, ...patch }))
                        }
                        value={draft}
                    />
                </FieldSet>
                {filtersError && (
                    <FieldError className="sm:col-span-2">
                        {filtersError}
                    </FieldError>
                )}
            </NkrForm>
        </NkrDialog>
    );
}
