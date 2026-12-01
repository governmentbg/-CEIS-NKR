"use client";

import { IconSearch } from "@tabler/icons-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { Button } from "@/components/ui/button";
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

const registerPathname = "/procedures";

/**
 * The procedures half of the landing page's register search. The termination
 * period and the sort selectors stay in the register's own dialog, which opens
 * onto results that are already ordered.
 */
export function PublicProcedureSearchPanel() {
    const t = useTranslator();
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [draft, setDraft] = useState<PublicProcedureSearchDraft>(
        emptyPublicProcedureSearchDraft,
    );

    function updateDraft(patch: Partial<PublicProcedureSearchDraft>) {
        setDraft((current) => ({ ...current, ...patch }));
    }

    const labels = str.procedures.publicRegister.filters;
    // Both ends of the period bound each other's calendar, so a reversed range
    // cannot normally be picked; the guard covers the gap while only one end is
    // set and the other is being changed.
    const hasReversedRange = isReversedDayRange(
        draft.openedFrom ?? undefined,
        draft.openedTo ?? undefined,
    );
    // The server drops a term below the minimum length, so submitting one would
    // open the register having silently searched without it.
    const hasShortCriterion = findShortTextCriteria(draft).length > 0;
    const canSearch = !hasReversedRange && !hasShortCriterion;

    function handleSearch() {
        if (!canSearch) {
            return;
        }

        const query = toPublicProcedureSearchQuery(draft);

        startTransition(() => {
            router.push(
                query ? `${registerPathname}?${query}` : registerPathname,
            );
        });
    }

    return (
        <>
            <PublicProcedureSearchFields
                draft={draft}
                onChangeAction={updateDraft}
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
            <Button
                className="sm:col-span-2"
                color="orange"
                disabled={!canSearch || isPending}
                onClick={handleSearch}
                type="button"
            >
                <IconSearch className="size-4" aria-hidden="true" />
                {t(str.procedures.publicRegister.landingSearch.submit)}
            </Button>
        </>
    );
}
