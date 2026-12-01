"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { minSearchLength } from "@/building-blocks/domain/pagination";
import { StringType } from "@/building-blocks/domain/string-type";
import { cn } from "@/components/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type NkrTableSearchProps = {
    /** Current search value from the URL, used to seed the input. */
    readonly defaultValue?: string;
    /** Localization keyword for the input placeholder. Defaults to the shared "Search" label. */
    readonly placeholder?: Keyword;
    /** Query parameter that carries the search term. Defaults to "search". */
    readonly searchParam?: string;
    /** Page parameter cleared on a new search (resets to page 1). Defaults to "page". */
    readonly pageParam?: string;
    /** Debounce window in milliseconds before navigating. Defaults to 350. */
    readonly debounceMs?: number;
    /** Minimum trimmed length written to the URL. Defaults to the shared list-query minimum. */
    readonly minLength?: number;
    /**
     * Maximum number of characters accepted. Defaults to the length the
     * repository truncates the search term to, so the input never advertises a
     * longer term than the query actually matches.
     */
    readonly maxLength?: number;
    /**
     * Localization keyword for a button that empties the box. Omit to render the
     * input on its own.
     */
    readonly clearLabel?: Keyword;
    readonly className?: string;
};

/**
 * URL-driven, debounced search box for tables. Writes the term into the
 * `searchParam` query parameter, clears `pageParam` so results start at page 1,
 * and preserves any other parameters (sort/dir). Uses `router.replace` so
 * typing doesn't flood the browser history.
 */
function NkrTableSearch({
    defaultValue,
    placeholder = str.core.tableSearch.placeholder,
    searchParam = "search",
    pageParam = "page",
    debounceMs = 350,
    minLength = minSearchLength,
    maxLength = StringType.Text50,
    clearLabel,
    className,
}: NkrTableSearchProps) {
    const pathname = usePathname();
    const router = useRouter();
    const params = useSearchParams();
    const t = useTranslator();
    const [value, setValue] = useState(defaultValue ?? "");
    const [, startTransition] = useTransition();
    // While the user is typing, the input is the source of truth. The URL only
    // re-seeds the input when it is not focused, so a navigation landing
    // mid-typing (e.g. the term was trimmed/truncated server-side) can't clobber
    // the characters still being entered.
    const isFocusedRef = useRef(false);

    useEffect(() => {
        if (isFocusedRef.current) {
            return;
        }
        setValue(defaultValue ?? "");
    }, [defaultValue]);

    useEffect(() => {
        const handle = setTimeout(() => {
            const next = new URLSearchParams(params.toString());
            const trimmed = value.trim();
            const nextSearch =
                trimmed.length >= minLength ? trimmed : undefined;
            const currentSearch = params.get(searchParam) ?? undefined;

            if (nextSearch) {
                next.set(searchParam, nextSearch);
            } else {
                next.delete(searchParam);
            }
            if (nextSearch !== currentSearch) {
                // A new search invalidates the current page offset.
                next.delete(pageParam);
            }

            const query = next.toString();
            if (query === params.toString()) {
                return;
            }

            startTransition(() => {
                router.replace(query ? `?${query}` : pathname);
            });
        }, debounceMs);

        return () => clearTimeout(handle);
    }, [
        value,
        params,
        router,
        pathname,
        searchParam,
        pageParam,
        debounceMs,
        minLength,
    ]);

    const input = (
        <Input
            autoComplete="off"
            type="search"
            value={value}
            maxLength={maxLength}
            onChange={(event) => setValue(event.target.value)}
            onFocus={() => {
                isFocusedRef.current = true;
            }}
            onBlur={() => {
                isFocusedRef.current = false;
                // Settle the input to the term the URL actually reflects once
                // the user stops editing, so a value left diverging from the
                // server state (trimmed/truncated/below-min) snaps back.
                setValue(defaultValue ?? "");
            }}
            placeholder={t(placeholder)}
            className={cn("max-w-xs", className)}
        />
    );

    if (!clearLabel) {
        return input;
    }

    return (
        <div className="flex items-center gap-2">
            {input}
            {/* Clearing goes through the input's own state so the same debounced
                effect removes the term from the URL, rather than racing it. */}
            <Button
                type="button"
                emphasis="secondary"
                disabled={value.length === 0}
                onClick={() => {
                    isFocusedRef.current = false;
                    setValue("");
                }}
            >
                {t(clearLabel)}
            </Button>
        </div>
    );
}

export type { NkrTableSearchProps };
export { NkrTableSearch };
