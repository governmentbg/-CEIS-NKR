"use client";

import { IconChevronRight } from "@tabler/icons-react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
    type Keyword,
    str,
    useLocale,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import type { CultureType } from "@/building-blocks/domain/culture-type";
import {
    buildCodeSearchRows,
    buildCodeTreeRows,
    type CodeTreeNomenclature,
    type CodeTreeRow,
    getEntryName,
} from "@/components/forms/code-tree";
import { NkrCheckbox } from "@/components/forms/nkr-checkbox";
import { NkrTextInput } from "@/components/forms/nkr-input";
import { NkrRadio } from "@/components/forms/nkr-radio";
import { cn } from "@/components/lib/utils";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogBody,
    DialogClose,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { RadioGroup } from "@/components/ui/radio-group";

// A hierarchical code nomenclature (CPV, NUTS, …) together with the copy that
// names it in the picker; the tree and search behaviour are shared.
interface CodePickerNomenclature {
    readonly codes: CodeTreeNomenclature;
    readonly keywords: {
        readonly placeholder: Keyword;
        readonly placeholderMultiple: Keyword;
        readonly title: Keyword;
        readonly titleMultiple: Keyword;
        readonly noResults: Keyword;
    };
}

type CodePickerSelection =
    | {
          readonly mode: "single";
          readonly value: string | null;
          readonly onConfirm: (value: string | null) => void;
      }
    | {
          readonly mode: "multiple";
          readonly values: readonly string[];
          readonly onConfirm: (values: string[]) => void;
      };

type CodePickerMode = CodePickerSelection["mode"];

const ROW_ESTIMATED_HEIGHT = 40;
const ROW_INDENT_REM = 1.5;
const CONTROL_HIT_AREA_CLEAR_OF_EXPAND_BUTTON = "after:inset-x-0";

function CodePickerDialog({
    open,
    onOpenChange,
    nomenclature,
    selection,
    leavesOnly = false,
}: {
    readonly open: boolean;
    readonly onOpenChange: (open: boolean) => void;
    readonly nomenclature: CodePickerNomenclature;
    readonly selection: CodePickerSelection;
    // Lets only entries without children be picked; the rest stay navigable.
    readonly leavesOnly?: boolean;
}) {
    const t = useTranslator();

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="h-[min(48rem,calc(100dvh-2rem))] sm:max-w-3xl">
                <DialogHeader>
                    <DialogTitle>
                        {t(
                            selection.mode === "multiple"
                                ? nomenclature.keywords.titleMultiple
                                : nomenclature.keywords.title,
                        )}
                    </DialogTitle>
                </DialogHeader>
                <CodePickerDialogBody
                    leavesOnly={leavesOnly}
                    nomenclature={nomenclature}
                    onClose={() => onOpenChange(false)}
                    selection={selection}
                />
            </DialogContent>
        </Dialog>
    );
}

function toInitialIds(selection: CodePickerSelection): readonly string[] {
    if (selection.mode === "multiple") {
        return selection.values;
    }

    return selection.value ? [selection.value] : [];
}

// Mounted only while the dialog is open, so the search, the expanded branches
// and the pending selection start over on every opening.
function CodePickerDialogBody({
    nomenclature,
    selection,
    leavesOnly,
    onClose,
}: {
    readonly nomenclature: CodePickerNomenclature;
    readonly selection: CodePickerSelection;
    readonly leavesOnly: boolean;
    readonly onClose: () => void;
}) {
    const t = useTranslator();
    const locale = useLocale();
    const { codes } = nomenclature;
    const [query, setQuery] = useState("");
    const [expandedIds, setExpandedIds] = useState<ReadonlySet<string>>(
        () =>
            new Set(
                toInitialIds(selection).flatMap((id) =>
                    codes.getAncestorIds(id),
                ),
            ),
    );
    const [pendingIds, setPendingIds] = useState<ReadonlySet<string>>(
        () => new Set(toInitialIds(selection)),
    );

    const trimmedQuery = query.trim();
    const isSearching = trimmedQuery.length > 0;
    const rows = useMemo(
        () =>
            isSearching
                ? buildCodeSearchRows(codes, trimmedQuery)
                : buildCodeTreeRows(codes, expandedIds),
        [codes, isSearching, trimmedQuery, expandedIds],
    );
    const [initialScrollIndex] = useState(() =>
        rows.findIndex((row) => pendingIds.has(row.entry.id)),
    );

    const toggleExpanded = useCallback((id: string) => {
        setExpandedIds((current) => {
            const next = new Set(current);
            if (!next.delete(id)) {
                next.add(id);
            }

            return next;
        });
    }, []);

    const selectSingle = useCallback((id: string) => {
        setPendingIds(new Set([id]));
    }, []);

    const toggleSelected = useCallback((id: string, checked: boolean) => {
        setPendingIds((current) => {
            const next = new Set(current);
            if (checked) {
                next.add(id);
            } else {
                next.delete(id);
            }

            return next;
        });
    }, []);

    const confirm = () => {
        if (selection.mode === "multiple") {
            selection.onConfirm([...pendingIds]);
        } else {
            selection.onConfirm([...pendingIds][0] ?? null);
        }

        onClose();
    };

    const searchPlaceholder = t(str.core.codePicker.searchPlaceholder);

    return (
        <>
            <DialogBody className="gap-3 overflow-visible pb-0">
                <NkrTextInput
                    aria-label={searchPlaceholder}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder={searchPlaceholder}
                    type="search"
                    value={query}
                />
                <CodeTreeList
                    initialScrollIndex={initialScrollIndex}
                    isSearching={isSearching}
                    leavesOnly={leavesOnly}
                    locale={locale}
                    mode={selection.mode}
                    noResultsText={t(nomenclature.keywords.noResults)}
                    onSelectSingle={selectSingle}
                    onToggleExpanded={toggleExpanded}
                    onToggleSelected={toggleSelected}
                    pendingIds={pendingIds}
                    rows={rows}
                />
            </DialogBody>
            <DialogFooter className="sm:justify-between">
                <span className="self-center text-blacks-700 text-sm">
                    {selection.mode === "multiple"
                        ? t(str.core.codePicker.selectedCount, {
                              count: pendingIds.size,
                          })
                        : null}
                </span>
                <div className="flex flex-col-reverse gap-2 sm:flex-row">
                    <DialogClose render={<Button emphasis="secondary" />}>
                        {t(str.core.dialog.cancel)}
                    </DialogClose>
                    <Button type="button" onClick={confirm}>
                        {t(str.core.codePicker.select)}
                    </Button>
                </div>
            </DialogFooter>
        </>
    );
}

function CodeTreeList({
    rows,
    mode,
    pendingIds,
    isSearching,
    leavesOnly,
    locale,
    noResultsText,
    initialScrollIndex,
    onToggleExpanded,
    onSelectSingle,
    onToggleSelected,
}: {
    readonly rows: readonly CodeTreeRow[];
    readonly mode: CodePickerMode;
    readonly pendingIds: ReadonlySet<string>;
    readonly isSearching: boolean;
    readonly leavesOnly: boolean;
    readonly locale: CultureType;
    readonly noResultsText: string;
    readonly initialScrollIndex: number;
    readonly onToggleExpanded: (id: string) => void;
    readonly onSelectSingle: (id: string) => void;
    readonly onToggleSelected: (id: string, checked: boolean) => void;
}) {
    const scrollElementRef = useRef<HTMLDivElement | null>(null);
    const virtualizer = useVirtualizer({
        count: rows.length,
        getScrollElement: () => scrollElementRef.current,
        estimateSize: () => ROW_ESTIMATED_HEIGHT,
        overscan: 12,
    });

    useEffect(() => {
        if (initialScrollIndex >= 0) {
            virtualizer.scrollToIndex(initialScrollIndex, { align: "center" });
        }
    }, [virtualizer, initialScrollIndex]);

    const list = (
        <div
            className="-mx-4 min-h-0 flex-1 overflow-y-auto overscroll-contain px-4"
            ref={scrollElementRef}
        >
            {rows.length === 0 ? (
                <p className="p-4 text-blacks-700 text-sm">{noResultsText}</p>
            ) : (
                <div
                    className="relative w-full"
                    style={{ height: virtualizer.getTotalSize() }}
                >
                    {virtualizer.getVirtualItems().map((virtualItem) => {
                        const row = rows[virtualItem.index];
                        if (!row) {
                            return null;
                        }

                        return (
                            <div
                                className="absolute top-0 left-0 w-full"
                                data-index={virtualItem.index}
                                key={row.entry.id}
                                ref={virtualizer.measureElement}
                                style={{
                                    transform: `translateY(${virtualItem.start}px)`,
                                }}
                            >
                                <CodeTreeRowItem
                                    isSearching={isSearching}
                                    locale={locale}
                                    mode={mode}
                                    onToggleExpanded={onToggleExpanded}
                                    onToggleSelected={onToggleSelected}
                                    row={row}
                                    selectable={!leavesOnly || row.isLeaf}
                                    selected={pendingIds.has(row.entry.id)}
                                />
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );

    if (mode === "single") {
        const [selectedId] = pendingIds;

        return (
            <RadioGroup
                className="flex min-h-0 flex-1 flex-col gap-0"
                onValueChange={(value) => onSelectSingle(String(value))}
                value={selectedId ?? ""}
            >
                {list}
            </RadioGroup>
        );
    }

    return <div className="flex min-h-0 flex-1 flex-col">{list}</div>;
}

function CodeTreeRowItem({
    row,
    mode,
    selectable,
    selected,
    isSearching,
    locale,
    onToggleExpanded,
    onToggleSelected,
}: {
    readonly row: CodeTreeRow;
    readonly mode: CodePickerMode;
    readonly selectable: boolean;
    readonly selected: boolean;
    readonly isSearching: boolean;
    readonly locale: CultureType;
    readonly onToggleExpanded: (id: string) => void;
    readonly onToggleSelected: (id: string, checked: boolean) => void;
}) {
    const t = useTranslator();
    const label = (
        <span
            className={cn(
                "font-normal text-sm",
                !row.isMatch && "text-blacks-700",
            )}
        >
            <span className="font-semibold tabular-nums">{row.entry.id}</span>
            {" — "}
            {getEntryName(row.entry, locale)}
        </span>
    );

    let control: React.ReactNode;
    if (!selectable) {
        control = (
            <span className="flex min-h-6 items-center gap-2">
                <span aria-hidden="true" className="size-6 shrink-0" />
                {label}
            </span>
        );
    } else if (mode === "single") {
        control = (
            <NkrRadio
                className={CONTROL_HIT_AREA_CLEAR_OF_EXPAND_BUTTON}
                label={label}
                value={row.entry.id}
            />
        );
    } else {
        control = (
            <NkrCheckbox
                checked={selected}
                className={CONTROL_HIT_AREA_CLEAR_OF_EXPAND_BUTTON}
                label={label}
                onCheckedChange={(checked) =>
                    onToggleSelected(row.entry.id, checked)
                }
            />
        );
    }

    return (
        <div
            className="flex items-start gap-1 py-1.5 pr-2 hover:bg-blue-50"
            style={{
                paddingInlineStart: `${0.5 + row.depth * ROW_INDENT_REM}rem`,
            }}
        >
            {row.hasChildren && !isSearching ? (
                <Button
                    aria-expanded={row.expanded}
                    aria-label={t(
                        row.expanded
                            ? str.core.codePicker.collapse
                            : str.core.codePicker.expand,
                    )}
                    className="border-transparent"
                    emphasis="tertiary"
                    onClick={() => onToggleExpanded(row.entry.id)}
                    size="icon-2xs"
                    type="button"
                >
                    <IconChevronRight
                        className={cn(
                            "transition-transform",
                            row.expanded && "rotate-90",
                        )}
                    />
                </Button>
            ) : (
                <span aria-hidden="true" className="size-6 shrink-0" />
            )}
            {control}
        </div>
    );
}

export type { CodePickerNomenclature, CodePickerSelection };
export { CodePickerDialog };
