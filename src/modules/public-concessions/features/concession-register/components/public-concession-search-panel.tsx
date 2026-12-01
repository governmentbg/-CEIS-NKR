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
    publicConcessionMinSearchLength,
} from "./public-concession-register-filters";
import { PublicConcessionSearchFields } from "./public-concession-search-fields";
import {
    emptyPublicConcessionSearchDraft,
    findShortTextCriteria,
    type PublicConcessionSearchDraft,
    toPublicConcessionSearchQuery,
} from "./public-concession-search-params";

const registerPathname = "/concessions";

/**
 * The concessions half of the landing page's register search. It offers the
 * criteria a visitor searches by from a cold start; the contract periods and the
 * sort selectors stay in the register's own dialog, which opens onto results
 * that are already ordered.
 */
export function PublicConcessionSearchPanel() {
    const t = useTranslator();
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [draft, setDraft] = useState<PublicConcessionSearchDraft>(
        emptyPublicConcessionSearchDraft,
    );

    function updateDraft(patch: Partial<PublicConcessionSearchDraft>) {
        setDraft((current) => ({ ...current, ...patch }));
    }

    const labels = str.concessions.publicRegister.filters;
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

        const query = toPublicConcessionSearchQuery(draft);

        startTransition(() => {
            router.push(
                query ? `${registerPathname}?${query}` : registerPathname,
            );
        });
    }

    return (
        <>
            <PublicConcessionSearchFields
                draft={draft}
                onChangeAction={updateDraft}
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
            <Button
                className="sm:col-span-2"
                color="orange"
                disabled={!canSearch || isPending}
                onClick={handleSearch}
                type="button"
            >
                <IconSearch className="size-4" aria-hidden="true" />
                {t(str.concessions.publicRegister.landingSearch.submit)}
            </Button>
        </>
    );
}
