"use client";

import type { Combobox as ComboboxPrimitive } from "@base-ui/react/combobox";
import { Combobox as ComboboxNamespace } from "@base-ui/react/combobox";
import { useVirtualizer } from "@tanstack/react-virtual";
import { memo, useCallback, useId, useImperativeHandle, useRef } from "react";

import { formValidationService } from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import type { ResultError } from "@/building-blocks/domain/result";
import { useFieldError } from "@/components/forms/form-error-context";
import {
    Combobox,
    ComboboxContent,
    ComboboxEmpty,
    ComboboxInput,
    ComboboxItem,
    ComboboxList,
} from "@/components/ui/combobox";
import {
    Field,
    FieldDescription,
    FieldError,
    FieldLabel,
} from "@/components/ui/field";

type NkrComboboxOption = {
    readonly disabled?: boolean;
    readonly label: string;
    readonly value: string;
};

// Above this many options the list is virtualized (only visible rows render),
// keeping large nomenclatures such as the ~9.5k CPV codes responsive. Smaller
// lists render every item directly, avoiding virtualization overhead.
const VIRTUALIZE_THRESHOLD = 100;
const VIRTUAL_ITEM_HEIGHT = 32;

// Defined at module scope so their identity is stable across renders (base-ui
// reuses them for filtering/equality on every keystroke and highlight change).
const comboboxItemToLabel = (option: NkrComboboxOption): string => option.label;
const comboboxItemToValue = (option: NkrComboboxOption): string => option.value;
const comboboxIsItemEqual = (
    option: NkrComboboxOption,
    value: NkrComboboxOption,
): boolean => option.value === value.value;

// base-ui re-maps the whole filtered list on every keystroke and highlight
// change. Memoizing each item lets unchanged items bail out of re-rendering —
// only the item whose highlighted state flips actually re-renders. Relies on
// stable `option` references from the caller (memoized option arrays).
const NkrComboboxItem = memo(function NkrComboboxItem({
    option,
}: {
    readonly option: NkrComboboxOption;
}) {
    return (
        <ComboboxItem value={option} disabled={option.disabled}>
            {option.label}
        </ComboboxItem>
    );
});

type Virtualizer = ReturnType<typeof useVirtualizer<HTMLDivElement, Element>>;

// Renders only the visible slice of a large, already-filtered list. Base UI
// filters `items` internally; `useFilteredItems` exposes the current matches so
// virtualization stays in sync with the search query.
function VirtualizedComboboxList({
    virtualizerRef,
}: {
    readonly virtualizerRef: React.RefObject<Virtualizer | null>;
}) {
    const filteredItems =
        ComboboxNamespace.useFilteredItems<NkrComboboxOption>();
    const scrollElementRef = useRef<HTMLDivElement | null>(null);

    const virtualizer = useVirtualizer({
        count: filteredItems.length,
        getScrollElement: () => scrollElementRef.current,
        estimateSize: () => VIRTUAL_ITEM_HEIGHT,
        overscan: 20,
        paddingStart: 4,
        paddingEnd: 4,
        scrollPaddingStart: 4,
        scrollPaddingEnd: 4,
        // The virtualizer otherwise flushes synchronously when it re-measures,
        // which happens from the item ref callbacks while React is committing
        // the filtered list — React 19 rejects that as flushSync inside a
        // lifecycle method.
        useFlushSync: false,
    });

    useImperativeHandle(virtualizerRef, () => virtualizer, [virtualizer]);

    const handleScrollElementRef = useCallback(
        (element: HTMLDivElement | null) => {
            scrollElementRef.current = element;
            if (element) {
                virtualizer.measure();
            }
        },
        [virtualizer],
    );

    if (!filteredItems.length) {
        return null;
    }

    const totalSize = virtualizer.getTotalSize();

    return (
        <div
            className="max-h-72 overflow-y-auto overscroll-contain"
            ref={handleScrollElementRef}
            role="presentation"
        >
            <div
                className="relative w-full"
                role="presentation"
                style={{ height: totalSize }}
            >
                {virtualizer.getVirtualItems().map((virtualItem) => {
                    const option = filteredItems[virtualItem.index];
                    if (!option) {
                        return null;
                    }

                    return (
                        <ComboboxItem
                            aria-posinset={virtualItem.index + 1}
                            aria-setsize={filteredItems.length}
                            data-index={virtualItem.index}
                            disabled={option.disabled}
                            index={virtualItem.index}
                            key={virtualItem.key}
                            ref={virtualizer.measureElement}
                            style={{
                                position: "absolute",
                                top: 0,
                                left: 0,
                                width: "100%",
                                transform: `translateY(${virtualItem.start}px)`,
                            }}
                            value={option}
                        >
                            {option.label}
                        </ComboboxItem>
                    );
                })}
            </div>
        </div>
    );
}

type NkrComboboxProps = Omit<
    ComboboxPrimitive.Root.Props<NkrComboboxOption>,
    "children" | "items"
> & {
    label?: React.ReactNode;
    description?: React.ReactNode;
    name?: string;
    placeholder?: string;
    options: ReadonlyArray<NkrComboboxOption>;
    required?: boolean;
    // Visual `*` only. Defaults to `required`. Decouple to mark a field as
    // expected while still allowing draft saves (validation enforced elsewhere).
    showRequiredMark?: boolean;
    // Text shown when filtering yields no matching option.
    emptyText?: React.ReactNode;
    resultError?: ResultError | null;
    inputClassName?: string;
};

function NkrCombobox({
    id,
    label,
    description,
    resultError,
    name,
    placeholder,
    options,
    required,
    showRequiredMark = required,
    emptyText,
    inputClassName,
    ...props
}: NkrComboboxProps) {
    const t = useTranslator();
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const descriptionId = `${inputId}-description`;
    const errorId = `${inputId}-error`;

    const resolvedError = useFieldError(resultError);
    const error = formValidationService.getFieldValidationError(
        resolvedError,
        name,
        t,
    );
    const hasError = Boolean(error);

    const isVirtualized = options.length > VIRTUALIZE_THRESHOLD;
    const virtualizerRef = useRef<Virtualizer | null>(null);

    // Keeps the highlighted item in view during keyboard navigation, and scrolls
    // the freshly opened list to the active item, mirroring base-ui's own
    // virtualization example. No-op for non-virtualized lists.
    const handleItemHighlighted = useCallback<
        NonNullable<
            ComboboxPrimitive.Root.Props<NkrComboboxOption>["onItemHighlighted"]
        >
    >((item, { reason, index }) => {
        const virtualizer = virtualizerRef.current;
        if (!item || !virtualizer) {
            return;
        }

        const isStart = index === 0;
        const isEnd = index === virtualizer.options.count - 1;
        const shouldScroll =
            reason === "none" || (reason === "keyboard" && (isStart || isEnd));

        if (shouldScroll) {
            queueMicrotask(() => {
                virtualizer.scrollToIndex(index, {
                    align: isEnd ? "start" : "end",
                });
            });
        }
    }, []);

    return (
        <Field data-invalid={hasError || undefined}>
            {label && (
                <FieldLabel
                    htmlFor={inputId}
                    showRequiredMark={showRequiredMark}
                    requiredLabel={
                        showRequiredMark && !required
                            ? t(str.core.field.required)
                            : undefined
                    }
                >
                    {label}
                </FieldLabel>
            )}
            <Combobox
                items={options}
                name={name}
                required={required}
                virtualized={isVirtualized}
                onItemHighlighted={
                    isVirtualized ? handleItemHighlighted : undefined
                }
                // Tell base-ui how to read an option's label/value and compare
                // selection. Without these it falls back to stringifying the
                // whole option object on every keystroke (filter) and on every
                // highlight/value sync (equality), which makes typing and
                // hovering sluggish even for small lists.
                itemToStringLabel={comboboxItemToLabel}
                itemToStringValue={comboboxItemToValue}
                isItemEqualToValue={comboboxIsItemEqual}
                {...props}
            >
                <ComboboxInput
                    id={inputId}
                    clearLabel={t(str.core.combobox.clearSelection)}
                    placeholder={placeholder}
                    showClear
                    triggerLabel={t(str.core.combobox.openOptions)}
                    aria-invalid={hasError || undefined}
                    aria-describedby={
                        [description && descriptionId, hasError && errorId]
                            .filter(Boolean)
                            .join(" ") || undefined
                    }
                    className={inputClassName}
                />
                <ComboboxContent>
                    {emptyText && <ComboboxEmpty>{emptyText}</ComboboxEmpty>}
                    {isVirtualized ? (
                        // The inner scroller owns scrolling/height when
                        // virtualized, so strip the list's own max-height,
                        // overflow and padding to avoid a nested scroll area.
                        <ComboboxList className="max-h-none overflow-visible p-0">
                            <VirtualizedComboboxList
                                virtualizerRef={virtualizerRef}
                            />
                        </ComboboxList>
                    ) : (
                        <ComboboxList>
                            {(option: NkrComboboxOption) => (
                                <NkrComboboxItem
                                    key={option.value}
                                    option={option}
                                />
                            )}
                        </ComboboxList>
                    )}
                </ComboboxContent>
            </Combobox>
            {description && (
                <FieldDescription id={descriptionId}>
                    {description}
                </FieldDescription>
            )}
            {hasError && <FieldError id={errorId}>{error}</FieldError>}
        </Field>
    );
}

export type { NkrComboboxOption, NkrComboboxProps };
export { NkrCombobox };
