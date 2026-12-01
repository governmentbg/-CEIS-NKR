"use client";

import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";

import { cn, tw } from "@/components/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

// The group wrapper (not the inner control) owns the disabled treatment for
// input-group-based fields; the inner control resets its own fade (see
// `InputGroupInput`). Shared by every wrapper that composes an input-group look.
const inputGroupDisabledClassName = tw`has-[input:disabled]:pointer-events-none
    has-[input:disabled]:cursor-not-allowed has-[input:disabled]:border-blacks-700!
    has-[input:disabled]:bg-blacks-50! has-[input:disabled]:opacity-70`;

function InputGroup({ className, ...props }: React.ComponentProps<"div">) {
    return (
        // biome-ignore lint/a11y/useSemanticElements: The div element is used to group the input and its addons together, and the role="group" attribute is added to indicate that it is a group of related elements. This allows assistive technologies to understand the relationship between the input and its addons, and to provide appropriate feedback to users.
        <div
            data-slot="input-group"
            role="group"
            className={cn(
                tw`group/input-group relative flex h-7 w-full min-w-0 items-center
                rounded-md border border-input bg-input/20 transition-colors outline-none
                in-data-[slot=combobox-content]:focus-within:border-inherit
                in-data-[slot=combobox-content]:focus-within:ring-0 has-data-[align=block-end]:rounded-md
                has-data-[align=block-start]:rounded-md has-[[data-slot=input-group-control]:focus-visible]:border-ring
                has-[[data-slot=input-group-control]:focus-visible]:ring-2
                has-[[data-slot=input-group-control]:focus-visible]:ring-ring/30
                has-[[data-slot][aria-invalid=true]]:border-destructive has-[[data-slot][aria-invalid=true]]:ring-2
                has-[[data-slot][aria-invalid=true]]:ring-destructive/20 has-[textarea]:rounded-md
                has-[>[data-align=block-end]]:h-auto has-[>[data-align=block-end]]:flex-col
                has-[>[data-align=block-start]]:h-auto has-[>[data-align=block-start]]:flex-col
                has-[>textarea]:h-auto has-[>[data-align=block-end]]:[&>input]:pt-3
                has-[>[data-align=block-start]]:[&>input]:pb-3 has-[>[data-align=inline-end]]:[&>input]:pr-1.5
                has-[>[data-align=inline-start]]:[&>input]:pl-1.5`,
                className,
            )}
            {...props}
        />
    );
}

const inputGroupAddonVariants = cva(
    tw`flex h-auto cursor-text items-center justify-center gap-1 py-2
    text-xs/relaxed font-medium text-muted-foreground select-none
    group-data-[disabled=true]/input-group:opacity-50 **:data-[slot=kbd]:rounded-[calc(var(--radius-sm)-2px)]
    **:data-[slot=kbd]:bg-muted-foreground/10 **:data-[slot=kbd]:px-1 **:data-[slot=kbd]:text-[0.625rem]
    [&>svg:not([class*='size-'])]:size-3.5`,
    {
        variants: {
            align: {
                "inline-start":
                    "order-first pl-2 has-[>button]:ml-[-0.275rem] has-[>kbd]:ml-[-0.275rem]",
                "inline-end":
                    "order-last pr-2 has-[>button]:mr-[-0.275rem] has-[>kbd]:mr-[-0.275rem]",
                "block-start":
                    "order-first w-full justify-start px-2 pt-2 group-has-[>input]/input-group:pt-2 [.border-b]:pb-2",
                "block-end":
                    "order-last w-full justify-start px-2 pb-2 group-has-[>input]/input-group:pb-2 [.border-t]:pt-2",
            },
        },
        defaultVariants: {
            align: "inline-start",
        },
    },
);

function InputGroupAddon({
    className,
    align = "inline-start",
    ...props
}: React.ComponentProps<"div"> & VariantProps<typeof inputGroupAddonVariants>) {
    return (
        // biome-ignore lint/a11y/useSemanticElements: role="group" groups the addon with its control for assistive tech; a <fieldset> would impose unwanted default layout/border and is semantically for form-control groupings, not inline input decorations.
        // biome-ignore lint/a11y/useKeyWithClickEvents: the click only forwards focus to the input as a mouse convenience; keyboard users tab directly to the input, so no keyboard handler is needed.
        <div
            role="group"
            data-slot="input-group-addon"
            data-align={align}
            className={cn(inputGroupAddonVariants({ align }), className)}
            onClick={(e) => {
                if ((e.target as HTMLElement).closest("button")) {
                    return;
                }
                e.currentTarget.parentElement
                    ?.querySelector<HTMLElement>(
                        "[data-slot=input-group-control]",
                    )
                    ?.focus();
            }}
            {...props}
        />
    );
}

const inputGroupButtonVariants = cva(
    "flex items-center gap-2 rounded-md text-xs/relaxed shadow-none",
    {
        variants: {
            size: {
                xs: "h-5 gap-1 rounded-[calc(var(--radius-sm)-2px)] px-1 [&>svg:not([class*='size-'])]:size-3",
                sm: "gap-1",
                "icon-xs": "size-6 p-0 has-[>svg]:p-0",
                "icon-sm": "size-7 p-0 has-[>svg]:p-0",
            },
        },
        defaultVariants: {
            size: "xs",
        },
    },
);

function InputGroupButton({
    className,
    type = "button",
    size = "xs",
    ...props
}: Omit<React.ComponentProps<typeof Button>, "size" | "type"> &
    VariantProps<typeof inputGroupButtonVariants> & {
        type?: "button" | "submit" | "reset";
    }) {
    return (
        <Button
            type={type}
            data-size={size}
            color="blue"
            emphasis="primary"
            className={cn(inputGroupButtonVariants({ size }), className)}
            {...props}
        />
    );
}

function InputGroupText({ className, ...props }: React.ComponentProps<"span">) {
    return (
        <span
            className={cn(
                tw`flex items-center gap-2 text-xs/relaxed text-muted-foreground
                [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4`,
                className,
            )}
            {...props}
        />
    );
}

function InputGroupInput({
    className,
    ...props
}: React.ComponentProps<"input">) {
    return (
        <Input
            data-slot="input-group-control"
            className={cn(
                // `disabled:opacity-100` resets the base Input fade — the group
                // wrapper owns the disabled fade, so keeping it on the inner
                // control too would compound the opacity.
                tw`flex-1 rounded-none border-0 bg-transparent shadow-none ring-0
                focus-visible:ring-0 aria-invalid:ring-0 disabled:opacity-100`,
                className,
            )}
            {...props}
        />
    );
}

function InputGroupTextarea({
    className,
    ...props
}: React.ComponentProps<"textarea">) {
    return (
        <Textarea
            data-slot="input-group-control"
            className={cn(
                tw`flex-1 resize-none rounded-none border-0 bg-transparent py-2
                shadow-none ring-0 focus-visible:ring-0 aria-invalid:ring-0 disabled:opacity-100`,
                className,
            )}
            {...props}
        />
    );
}

export {
    InputGroup,
    InputGroupAddon,
    InputGroupButton,
    InputGroupInput,
    InputGroupText,
    InputGroupTextarea,
    inputGroupDisabledClassName,
};
