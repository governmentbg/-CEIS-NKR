"use client";

import { IconSearch } from "@tabler/icons-react";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { NkrDialog } from "@/components/dialogs/nkr-dialog";
import { Button } from "@/components/ui/button";
import { DialogClose } from "@/components/ui/dialog";
import {
    isReversedDayRange,
    publicConcessionMinSearchLength,
} from "./public-concession-register-filters";
import { PublicConcessionSearchFields } from "./public-concession-search-fields";
import {
    emptyPublicConcessionSearchDraft,
    findShortTextCriteria,
    type PublicConcessionSearchDraft,
    toPublicConcessionSearchQuery,
} from "./public-concession-search-params";

export function PublicConcessionsFilterDialog({
    appliedFilters,
}: {
    readonly appliedFilters: PublicConcessionSearchDraft;
}) {
    const t = useTranslator();
    const router = useRouter();
    const pathname = usePathname();
    const [isPending, startTransition] = useTransition();
    const [open, setOpen] = useState(false);
    const [draft, setDraft] = useState(appliedFilters);

    // Re-seeding on open shows the search that is actually applied, so closing
    // without submitting discards the edits rather than half-applying them.
    function openDialog() {
        setDraft(appliedFilters);
        setOpen(true);
    }

    function updateDraft(patch: Partial<PublicConcessionSearchDraft>) {
        setDraft((current) => ({ ...current, ...patch }));
    }

    const labels = str.concessions.publicRegister.filters;
    // The calendars already bound each other, so a reversed range can only come
    // from a hand-edited URL the dialog was seeded from.
    const hasReversedRange =
        isReversedDayRange(
            draft.openedFrom ?? undefined,
            draft.openedTo ?? undefined,
        ) ||
        isReversedDayRange(
            draft.contractSignedFrom ?? undefined,
            draft.contractSignedTo ?? undefined,
        ) ||
        isReversedDayRange(
            draft.contractStartsFrom ?? undefined,
            draft.contractStartsTo ?? undefined,
        ) ||
        isReversedDayRange(
            draft.terminatedFrom ?? undefined,
            draft.terminatedTo ?? undefined,
        );
    // The server drops a term below the minimum length, so submitting one would
    // close the dialog and search without it.
    const hasShortCriterion = findShortTextCriteria(draft).length > 0;
    const canSearch = !hasReversedRange && !hasShortCriterion;

    function handleSearch() {
        if (!canSearch) {
            return;
        }

        const query = toPublicConcessionSearchQuery(draft);
        setOpen(false);
        startTransition(() => {
            router.push(query ? `?${query}` : pathname);
        });
    }

    return (
        <>
            <Button
                type="button"
                color="orange"
                onClick={openDialog}
                disabled={isPending}
            >
                <IconSearch className="size-4" aria-hidden="true" />
                {t(str.concessions.publicRegister.openSearch)}
            </Button>
            <NkrDialog
                open={open}
                onOpenChangeAction={setOpen}
                title={labels.title}
                className="sm:max-w-xl"
                footer={
                    <>
                        <Button
                            type="button"
                            emphasis="tertiary"
                            onClick={() =>
                                setDraft(emptyPublicConcessionSearchDraft)
                            }
                        >
                            {t(labels.reset)}
                        </Button>
                        <DialogClose render={<Button emphasis="secondary" />}>
                            {t(str.core.dialog.cancel)}
                        </DialogClose>
                        <Button
                            type="button"
                            color="orange"
                            disabled={!canSearch}
                            onClick={handleSearch}
                        >
                            {t(labels.submit)}
                        </Button>
                    </>
                }
            >
                <div className="grid gap-4 sm:grid-cols-2">
                    <PublicConcessionSearchFields
                        draft={draft}
                        onChangeAction={updateDraft}
                        showContractPeriods
                        showSorting
                    />
                    {hasShortCriterion && (
                        <p
                            className="text-destructive text-sm sm:col-span-2"
                            role="alert"
                        >
                            {t(labels.minSearchLengthError, {
                                min: publicConcessionMinSearchLength,
                            })}
                        </p>
                    )}
                    {hasReversedRange && (
                        <p
                            className="text-destructive text-sm sm:col-span-2"
                            role="alert"
                        >
                            {t(labels.reversedRange)}
                        </p>
                    )}
                </div>
            </NkrDialog>
        </>
    );
}
