"use client";

import { Combobox as ComboboxPrimitive } from "@base-ui/react";
import { IconCheck, IconChevronDown, IconX } from "@tabler/icons-react";
import * as React from "react";
import { cn, tw } from "@/components/lib/utils";
import { Button } from "@/components/ui/button";
import {
    InputGroup,
    InputGroupAddon,
    InputGroupButton,
    InputGroupInput,
    inputGroupDisabledClassName,
} from "@/components/ui/input-group";

const Combobox = ComboboxPrimitive.Root;

function ComboboxValue({ ...props }: ComboboxPrimitive.Value.Props) {
    return <ComboboxPrimitive.Value data-slot="combobox-value" {...props} />;
}

function ComboboxTrigger({
    className,
    children,
    ...props
}: ComboboxPrimitive.Trigger.Props) {
    return (
        <ComboboxPrimitive.Trigger
            data-slot="combobox-trigger"
            className={cn("[&_svg:not([class*='size-'])]:size-3.5", className)}
            {...props}
        >
            {children}
            <IconChevronDown className="pointer-events-none size-3.5 text-muted-foreground" />
        </ComboboxPrimitive.Trigger>
    );
}

function ComboboxClear({
    className,
    label,
    ...props
}: ComboboxPrimitive.Clear.Props & { label: string }) {
    return (
        <ComboboxPrimitive.Clear
            aria-label={label}
            data-slot="combobox-clear"
            render={<InputGroupButton emphasis="tertiary" size="icon-xs" />}
            className={cn(className)}
            {...props}
        >
            <IconX aria-hidden="true" className="pointer-events-none" />
        </ComboboxPrimitive.Clear>
    );
}

function ComboboxInput({
    className,
    children,
    clearLabel,
    disabled,
    showTrigger = true,
    showClear = false,
    triggerLabel,
    ...props
}: ComboboxPrimitive.Input.Props & {
    showTrigger?: boolean;
    showClear?: boolean;
    // Accessible names for the icon-only buttons, which carry no text of their
    // own. Passed in rather than translated here so this stays a presentational
    // primitive with no localization dependency.
    clearLabel?: string;
    triggerLabel?: string;
}) {
    return (
        <InputGroup
            className={cn(
                // Match the Select trigger look: blue outline, rounded-lg, h-11,
                // blue fill once a value is typed, blue focus ring. Scoped here
                // (not on the shared InputGroup) so other input groups are
                // unaffected. The `in-…` guards keep the in-popup search field
                // (which also renders an InputGroup) on its flat styling.
                // `border-*!` overrides the shared InputGroup's own
                // `border-input`, which otherwise wins by source order and makes
                // the outline barely visible once the field is filled.
                tw`h-11 w-auto rounded-lg border-blue-500! bg-transparent
                in-data-[slot=combobox-content]:h-7 in-data-[slot=combobox-content]:rounded-md
                in-data-[slot=combobox-content]:border-input! in-data-[slot=combobox-content]:bg-input/20
                has-[input:not(:placeholder-shown)]:bg-blue-50
                in-data-[slot=combobox-content]:has-[input:not(:placeholder-shown)]:bg-input/20
                has-[[data-slot=input-group-control]:focus-visible]:border-blue-500!
                has-[[data-slot=input-group-control]:focus-visible]:ring-1!
                has-[[data-slot=input-group-control]:focus-visible]:ring-blue-500!
                has-[[data-slot][aria-invalid=true]]:border-destructive!
                has-[[data-slot][aria-invalid=true]]:ring-0!
                has-[[data-slot][aria-invalid=true]]:ring-destructive!
                has-[[data-slot][aria-invalid=true]]:has-[[data-slot=input-group-control]:focus-visible]:ring-1!`,
                inputGroupDisabledClassName,
                className,
            )}
        >
            <ComboboxPrimitive.Input
                // `disabled` goes to the primitive (which ORs it with the root's
                // disabled state), never onto the render element: render-element
                // props override base-ui's computed props, so an explicit
                // `disabled={false}` there would strip the `disabled` attribute
                // from a root-disabled combobox and make it look editable.
                disabled={disabled}
                render={
                    // Force the inner input transparent: the underlying `Input`
                    // turns `bg-blue-50` on once filled and, being full-bleed
                    // with square corners, paints over the wrapper's rounded
                    // border. Keeping it transparent lets the wrapper own the
                    // background and border.
                    <InputGroupInput className="border-0! bg-transparent! ring-0! not-placeholder-shown:bg-transparent! focus-visible:ring-0!" />
                }
                {...props}
            />
            <InputGroupAddon align="inline-end">
                {showTrigger && (
                    <InputGroupButton
                        aria-label={triggerLabel}
                        size="icon-xs"
                        emphasis="tertiary"
                        render={<ComboboxTrigger />}
                        data-slot="input-group-button"
                        className="group-has-data-[slot=combobox-clear]/input-group:hidden data-pressed:bg-transparent"
                        disabled={disabled}
                    />
                )}
                {showClear && clearLabel && (
                    <ComboboxClear disabled={disabled} label={clearLabel} />
                )}
            </InputGroupAddon>
            {children}
        </InputGroup>
    );
}

function ComboboxContent({
    className,
    side = "bottom",
    sideOffset = 6,
    align = "start",
    alignOffset = 0,
    anchor,
    ...props
}: ComboboxPrimitive.Popup.Props &
    Pick<
        ComboboxPrimitive.Positioner.Props,
        "side" | "align" | "sideOffset" | "alignOffset" | "anchor"
    >) {
    return (
        <ComboboxPrimitive.Portal>
            <ComboboxPrimitive.Positioner
                side={side}
                sideOffset={sideOffset}
                align={align}
                alignOffset={alignOffset}
                anchor={anchor}
                className="isolate z-50"
            >
                <ComboboxPrimitive.Popup
                    data-slot="combobox-content"
                    data-chips={!!anchor}
                    className={cn(
                        tw`group/combobox-content relative max-h-(--available-height) w-(--anchor-width)
                        max-w-(--available-width) min-w-[calc(var(--anchor-width)+(--spacing(7)))]
                        origin-(--transform-origin) overflow-hidden rounded-[8px] border border-blue-500
                        bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10 duration-100
                        data-[chips=true]:min-w-(--anchor-width)
                        data-[side=bottom]:slide-in-from-top-2 data-[side=inline-end]:slide-in-from-left-2
                        data-[side=inline-start]:slide-in-from-right-2 data-[side=left]:slide-in-from-right-2
                        data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2
                        *:data-[slot=input-group]:m-1 *:data-[slot=input-group]:mb-0 *:data-[slot=input-group]:h-7
                        *:data-[slot=input-group]:border-none *:data-[slot=input-group]:bg-input/20
                        *:data-[slot=input-group]:shadow-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95
                        data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95`,
                        className,
                    )}
                    {...props}
                />
            </ComboboxPrimitive.Positioner>
        </ComboboxPrimitive.Portal>
    );
}

function ComboboxList({ className, ...props }: ComboboxPrimitive.List.Props) {
    return (
        <ComboboxPrimitive.List
            data-slot="combobox-list"
            className={cn(
                tw`no-scrollbar max-h-[min(calc(--spacing(72)-(--spacing(9))),calc(var(--available-height)-(--spacing(9))))]
                scroll-py-1 overflow-y-auto overscroll-contain p-1 data-empty:p-0`,
                className,
            )}
            {...props}
        />
    );
}

// Static item classes hoisted out of the render path: `cn`/twMerge would
// otherwise run for every item on every keystroke and highlight change. We only
// pay the merge when a caller passes an extra `className`.
const comboboxItemClassName = tw`relative flex min-h-6.5 w-full cursor-default items-center gap-2 rounded-md px-2 py-1
    text-sm outline-hidden select-none data-highlighted:bg-accent
    data-highlighted:text-accent-foreground not-data-[variant=destructive]:data-highlighted:**:text-accent-foreground
    data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none
    [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5`;

function ComboboxItem({
    className,
    children,
    ...props
}: ComboboxPrimitive.Item.Props) {
    return (
        <ComboboxPrimitive.Item
            data-slot="combobox-item"
            className={
                className
                    ? cn(comboboxItemClassName, className)
                    : comboboxItemClassName
            }
            {...props}
        >
            {children}
            <ComboboxPrimitive.ItemIndicator
                render={
                    <span className="pointer-events-none absolute right-2 flex items-center justify-center" />
                }
            >
                <IconCheck className="pointer-events-none" />
            </ComboboxPrimitive.ItemIndicator>
        </ComboboxPrimitive.Item>
    );
}

function ComboboxGroup({ className, ...props }: ComboboxPrimitive.Group.Props) {
    return (
        <ComboboxPrimitive.Group
            data-slot="combobox-group"
            className={cn(className)}
            {...props}
        />
    );
}

function ComboboxLabel({
    className,
    ...props
}: ComboboxPrimitive.GroupLabel.Props) {
    return (
        <ComboboxPrimitive.GroupLabel
            data-slot="combobox-label"
            className={cn(
                "px-2 py-1.5 text-xs text-muted-foreground",
                className,
            )}
            {...props}
        />
    );
}

function ComboboxCollection({ ...props }: ComboboxPrimitive.Collection.Props) {
    return (
        <ComboboxPrimitive.Collection
            data-slot="combobox-collection"
            {...props}
        />
    );
}

function ComboboxEmpty({ className, ...props }: ComboboxPrimitive.Empty.Props) {
    return (
        <ComboboxPrimitive.Empty
            data-slot="combobox-empty"
            className={cn(
                tw`hidden w-full justify-center py-2 text-center text-xs/relaxed
                text-muted-foreground group-data-empty/combobox-content:flex`,
                className,
            )}
            {...props}
        />
    );
}

function ComboboxSeparator({
    className,
    ...props
}: ComboboxPrimitive.Separator.Props) {
    return (
        <ComboboxPrimitive.Separator
            data-slot="combobox-separator"
            className={cn("-mx-1 my-1 h-px bg-border/50", className)}
            {...props}
        />
    );
}

function ComboboxChips({
    className,
    ...props
}: React.ComponentPropsWithRef<typeof ComboboxPrimitive.Chips> &
    ComboboxPrimitive.Chips.Props) {
    return (
        <ComboboxPrimitive.Chips
            data-slot="combobox-chips"
            className={cn(
                // `min-w-0` so a long chip is bound by the field's width rather
                // than widening it (and the page) to fit its content.
                tw`flex min-h-7 min-w-0 flex-wrap items-center gap-1 rounded-md border border-input
                bg-input/20 bg-clip-padding px-2 py-0.5 text-xs/relaxed transition-colors
                focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/30
                has-aria-invalid:border-destructive has-aria-invalid:ring-2
                has-aria-invalid:ring-destructive has-data-[slot=combobox-chip]:px-1`,
                className,
            )}
            {...props}
        />
    );
}

function ComboboxChip({
    className,
    children,
    showRemove = true,
    ...props
}: ComboboxPrimitive.Chip.Props & {
    showRemove?: boolean;
}) {
    return (
        <ComboboxPrimitive.Chip
            data-slot="combobox-chip"
            className={cn(
                // `min-h-6` and wrapping rather than a fixed `h-6`/`nowrap`: a
                // long option label would otherwise stretch the chip past the
                // field and give the whole page a horizontal scrollbar.
                tw`flex min-h-6 w-fit max-w-full items-center justify-center gap-0.5
                rounded-sm bg-muted-foreground/10 px-2 text-xs/relaxed
                font-medium wrap-anywhere text-foreground has-disabled:pointer-events-none
                has-disabled:cursor-not-allowed has-disabled:opacity-50 has-data-[slot=combobox-chip-remove]:pr-1`,
                className,
            )}
            {...props}
        >
            {children}
            {showRemove && (
                <ComboboxPrimitive.ChipRemove
                    render={<Button emphasis="tertiary" size="icon-xs" />}
                    className="-mr-0.5 ml-0.5 size-4 shrink-0 rounded-sm opacity-50 [&_svg]:size-3 hover:opacity-100"
                    data-slot="combobox-chip-remove"
                >
                    <IconX className="pointer-events-none" />
                </ComboboxPrimitive.ChipRemove>
            )}
        </ComboboxPrimitive.Chip>
    );
}

function ComboboxChipsInput({
    className,
    ...props
}: ComboboxPrimitive.Input.Props) {
    return (
        <ComboboxPrimitive.Input
            data-slot="combobox-chip-input"
            className={cn("min-w-16 flex-1 outline-none", className)}
            {...props}
        />
    );
}

function useComboboxAnchor() {
    return React.useRef<HTMLDivElement | null>(null);
}

export {
    Combobox,
    ComboboxChip,
    ComboboxChips,
    ComboboxChipsInput,
    ComboboxCollection,
    ComboboxContent,
    ComboboxEmpty,
    ComboboxGroup,
    ComboboxInput,
    ComboboxItem,
    ComboboxLabel,
    ComboboxList,
    ComboboxSeparator,
    ComboboxTrigger,
    ComboboxValue,
    useComboboxAnchor,
};
