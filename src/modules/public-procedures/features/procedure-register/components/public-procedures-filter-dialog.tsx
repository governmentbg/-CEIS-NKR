"use client";

import { IconSearch } from "@tabler/icons-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { NkrDialog } from "@/components/dialogs/nkr-dialog";
import { Button } from "@/components/ui/button";
import { DialogClose } from "@/components/ui/dialog";
import {
    isReversedDayRange,
    publicProcedureMinSearchLength,
} from "./public-procedure-register-filters";
import { PublicProcedureSearchFields } from "./public-procedure-search-fields";
import {
    emptyPublicProcedureSearchDraft,
    findShortTextCriteria,
    type PublicProcedureSearchDraft,
    toPublicProcedureSearchQuery,
} from "./public-procedure-search-params";

export function PublicProceduresFilterDialog({
    appliedFilters,
}: {
    readonly appliedFilters: PublicProcedureSearchDraft;
}) {
    const t = useTranslator();
    const router = useRouter();
    const pathname = usePathname();
    const [isPending, startTransition] = useTransition();
    const [open, setOpen] = useState(false);
    const [draft, setDraft] = useState(appliedFilters);

    // Re-seeding on open shows the search that is actually applied, so closing
    // without submitting discards the edits rather than half-applying them.
    useEffect(() => {
        if (open) {
            setDraft(appliedFilters);
        }
    }, [open, appliedFilters]);

    function updateDraft(patch: Partial<PublicProcedureSearchDraft>) {
        setDraft((current) => ({ ...current, ...patch }));
    }

    const labels = str.procedures.publicRegister.filters;
    // The calendars already bound each other, so a reversed range can only come
    // from a hand-edited URL the dialog was seeded from.
    const hasReversedRange = (
        [
            [draft.openedFrom, draft.openedTo],
            [draft.terminatedFrom, draft.terminatedTo],
            [draft.finishedFrom, draft.finishedTo],
            [draft.suspendedFrom, draft.suspendedTo],
            [draft.resumedFrom, draft.resumedTo],
        ] as const
    ).some(([from, to]) =>
        isReversedDayRange(from ?? undefined, to ?? undefined),
    );
    // The server drops a term below the minimum length, so submitting one would
    // close the dialog and search without it.
    const hasShortCriterion = findShortTextCriteria(draft).length > 0;
    const canSearch = !hasReversedRange && !hasShortCriterion;

    function handleSearch() {
        if (!canSearch) {
            return;
        }

        const query = toPublicProcedureSearchQuery(draft);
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
                onClick={() => setOpen(true)}
                disabled={isPending}
            >
                <IconSearch className="size-4" aria-hidden="true" />
                {t(str.procedures.publicRegister.openSearch)}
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
                                setDraft(emptyPublicProcedureSearchDraft)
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
                    <PublicProcedureSearchFields
                        draft={draft}
                        onChangeAction={updateDraft}
                        showSorting
                        showLifecyclePeriods
                    />
                    {hasShortCriterion && (
                        <p
                            className="text-destructive text-sm sm:col-span-2"
                            role="alert"
                        >
                            {t(labels.minSearchLengthError, {
                                min: publicProcedureMinSearchLength,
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
