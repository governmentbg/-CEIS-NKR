"use client";

import type { Combobox as ComboboxPrimitive } from "@base-ui/react/combobox";
import { Combobox as ComboboxNamespace } from "@base-ui/react/combobox";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
    memo,
    useCallback,
    useId,
    useImperativeHandle,
    useMemo,
    useRef,
} from "react";

import { formValidationService } from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import type { ResultError } from "@/building-blocks/domain/result";
import { useFieldError } from "@/components/forms/form-error-context";
import type { NkrComboboxOption } from "@/components/forms/nkr-combobox";
import { tw } from "@/components/lib/utils";
import {
    Combobox,
    ComboboxChip,
    ComboboxChips,
    ComboboxChipsInput,
    ComboboxContent,
    ComboboxEmpty,
    ComboboxItem,
    ComboboxList,
    useComboboxAnchor,
} from "@/components/ui/combobox";
import {
    Field,
    FieldDescription,
    FieldError,
    FieldLabel,
} from "@/components/ui/field";

const VIRTUALIZE_THRESHOLD = 100;
const VIRTUAL_ITEM_HEIGHT = 32;

// Match the single-select combobox trigger look (see `ComboboxInput`): blue
// outline, rounded-lg, min-h-11, blue focus ring, destructive when invalid.
// The chips box grows past `min-h-11` as rows of chips wrap.
const chipsClassName = tw`min-h-11 rounded-lg border-blue-500 bg-transparent px-2 py-1.5
    focus-within:border-blue-500 focus-within:ring-1 focus-within:ring-blue-500
    has-aria-invalid:border-destructive has-aria-invalid:ring-0
    has-aria-invalid:focus-within:ring-1 has-aria-invalid:ring-destructive
    has-[input:disabled]:pointer-events-none has-[input:disabled]:cursor-not-allowed
    has-[input:disabled]:border-blacks-700 has-[input:disabled]:bg-blacks-50
    has-[input:disabled]:text-blacks-700 has-[input:disabled]:opacity-70`;

const comboboxItemToLabel = (option: NkrComboboxOption): string => option.label;
const comboboxItemToValue = (option: NkrComboboxOption): string => option.value;
const comboboxIsItemEqual = (
    option: NkrComboboxOption,
    value: NkrComboboxOption,
): boolean => option.value === value.value;

const NkrMultiComboboxItem = memo(function NkrMultiComboboxItem({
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

type NkrMultiComboboxProps = {
    readonly id?: string;
    readonly label?: React.ReactNode;
    readonly description?: React.ReactNode;
    readonly name?: string;
    readonly placeholder?: string;
    readonly options: ReadonlyArray<NkrComboboxOption>;
    readonly values: readonly string[];
    readonly onValuesChange: (values: string[]) => void;
    readonly required?: boolean;
    // Visual `*` only. Defaults to `required`. Decouple to mark a field as
    // expected while still allowing draft saves (validation enforced elsewhere).
    readonly showRequiredMark?: boolean;
    readonly disabled?: boolean;
    // Text shown when filtering yields no matching option.
    readonly emptyText?: React.ReactNode;
    readonly resultError?: ResultError | null;
};

// Multi-select variant of `NkrCombobox`: base-ui is controlled by an array of
// selected option objects, but the form only tracks ids, so it translates both
// ways and renders the current selection as removable chips.
function NkrMultiCombobox({
    id,
    label,
    description,
    resultError,
    name,
    placeholder,
    options,
    values,
    onValuesChange,
    required,
    showRequiredMark = required,
    disabled,
    emptyText,
}: NkrMultiComboboxProps) {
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

    const selectedOptions = useMemo(
        () =>
            values
                .map((value) =>
                    options.find((option) => option.value === value),
                )
                .filter((option): option is NkrComboboxOption =>
                    Boolean(option),
                ),
        [values, options],
    );

    const handleValueChange = useCallback(
        (selected: NkrComboboxOption[]) =>
            onValuesChange(selected.map((option) => option.value)),
        [onValuesChange],
    );

    const isVirtualized = options.length > VIRTUALIZE_THRESHOLD;
    const virtualizerRef = useRef<Virtualizer | null>(null);
    const chipsAnchorRef = useComboboxAnchor();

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
                multiple
                items={options}
                name={name}
                required={required}
                disabled={disabled}
                value={selectedOptions}
                onValueChange={handleValueChange}
                virtualized={isVirtualized}
                onItemHighlighted={
                    isVirtualized ? handleItemHighlighted : undefined
                }
                itemToStringLabel={comboboxItemToLabel}
                itemToStringValue={comboboxItemToValue}
                isItemEqualToValue={comboboxIsItemEqual}
            >
                <ComboboxChips ref={chipsAnchorRef} className={chipsClassName}>
                    {selectedOptions.map((option) => (
                        <ComboboxChip key={option.value}>
                            {option.label}
                        </ComboboxChip>
                    ))}
                    <ComboboxChipsInput
                        id={inputId}
                        placeholder={
                            selectedOptions.length > 0 ? undefined : placeholder
                        }
                        aria-invalid={hasError || undefined}
                        aria-describedby={
                            [description && descriptionId, hasError && errorId]
                                .filter(Boolean)
                                .join(" ") || undefined
                        }
                    />
                </ComboboxChips>
                <ComboboxContent anchor={chipsAnchorRef}>
                    {emptyText && <ComboboxEmpty>{emptyText}</ComboboxEmpty>}
                    {isVirtualized ? (
                        <ComboboxList className="max-h-none overflow-visible p-0">
                            <VirtualizedComboboxList
                                virtualizerRef={virtualizerRef}
                            />
                        </ComboboxList>
                    ) : (
                        <ComboboxList>
                            {(option: NkrComboboxOption) => (
                                <NkrMultiComboboxItem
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

export type { NkrMultiComboboxProps };
export { NkrMultiCombobox };
