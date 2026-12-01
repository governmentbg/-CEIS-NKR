"use client";

import { IconDotsVertical } from "@tabler/icons-react";
import type * as React from "react";

import {
    type Keyword,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type NkrDropdownMenuProps = {
    /**
     * Menu items, composed with the re-exported NkrDropdownMenuItem and the
     * other Nkr* menu primitives.
     */
    readonly children: React.ReactNode;
    /** Trigger button contents. Defaults to a vertical "dots" icon. */
    readonly trigger?: React.ReactNode;
    /** Accessible label for the trigger when it only renders an icon. */
    readonly triggerLabel?: Keyword;
    /** Extra classes for the trigger button, e.g. to widen it beyond the default icon size. */
    readonly triggerClassName?: string;
    /** Extra classes for the menu content popup. */
    readonly contentClassName?: string;
} & Pick<
    React.ComponentProps<typeof DropdownMenuContent>,
    "align" | "alignOffset" | "side" | "sideOffset"
>;

/**
 * Reusable dropdown menu whose trigger is the standard blue tertiary
 * icon-xs (size-8) Button. Consumers supply the menu items as children using the
 * re-exported Nkr* primitives.
 */
function NkrDropdownMenu({
    children,
    trigger,
    triggerLabel,
    triggerClassName,
    contentClassName,
    align,
    alignOffset,
    side,
    sideOffset,
}: NkrDropdownMenuProps) {
    const t = useTranslator();

    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                render={
                    <Button
                        color="blue"
                        emphasis="tertiary"
                        size="icon-xs"
                        className={triggerClassName}
                        aria-label={triggerLabel ? t(triggerLabel) : undefined}
                    />
                }
            >
                {trigger ?? <IconDotsVertical />}
            </DropdownMenuTrigger>
            <DropdownMenuContent
                className={contentClassName}
                align={align}
                alignOffset={alignOffset}
                side={side}
                sideOffset={sideOffset}
            >
                {children}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

type NkrDropdownMenuItemProps = Omit<
    React.ComponentProps<typeof DropdownMenuItem>,
    "children"
> & {
    /** Localization keyword for the item's text. */
    readonly label: Keyword;
};

/**
 * Dropdown menu item that takes a localization keyword and translates it,
 * so consumers pass `label={str...}` instead of wrapping `t(...)` themselves.
 */
function NkrDropdownMenuItem({ label, ...props }: NkrDropdownMenuItemProps) {
    const t = useTranslator();

    return <DropdownMenuItem {...props}>{t(label)}</DropdownMenuItem>;
}

// Re-export the remaining menu primitives under the Nkr* namespace so consumers
// compose labels, separators, and submenus with a single import.
export {
    DropdownMenuCheckboxItem as NkrDropdownMenuCheckboxItem,
    DropdownMenuGroup as NkrDropdownMenuGroup,
    DropdownMenuLabel as NkrDropdownMenuLabel,
    DropdownMenuRadioGroup as NkrDropdownMenuRadioGroup,
    DropdownMenuRadioItem as NkrDropdownMenuRadioItem,
    DropdownMenuSeparator as NkrDropdownMenuSeparator,
    DropdownMenuShortcut as NkrDropdownMenuShortcut,
    DropdownMenuSub as NkrDropdownMenuSub,
    DropdownMenuSubContent as NkrDropdownMenuSubContent,
    DropdownMenuSubTrigger as NkrDropdownMenuSubTrigger,
} from "@/components/ui/dropdown-menu";
export type { NkrDropdownMenuItemProps, NkrDropdownMenuProps };
export { NkrDropdownMenu, NkrDropdownMenuItem };
