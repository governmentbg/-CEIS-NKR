import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";

import { cn, tw } from "@/components/lib/utils";

const alertVariants = cva(
    tw`group/alert relative grid w-full gap-0.5 rounded-lg
    border px-2 py-1.5 text-left text-xs/relaxed has-[>svg]:grid-cols-[auto_1fr]
    has-[>svg]:gap-x-1.5 *:[svg]:row-span-2 *:[svg]:translate-y-0.5
    *:[svg]:text-current *:[svg:not([class*='size-'])]:size-3.5`,
    {
        variants: {
            variant: {
                default: "bg-card text-card-foreground",
                destructive: tw`bg-card text-destructive *:data-[slot=alert-description]:text-destructive/90
                    *:[svg]:text-current`,
            },
        },
        defaultVariants: {
            variant: "default",
        },
    },
);

function Alert({
    className,
    variant,
    ...props
}: React.ComponentProps<"div"> & VariantProps<typeof alertVariants>) {
    return (
        <div
            data-slot="alert"
            role="alert"
            className={cn(alertVariants({ variant }), className)}
            {...props}
        />
    );
}

function AlertTitle({ className, ...props }: React.ComponentProps<"div">) {
    return (
        <div
            data-slot="alert-title"
            className={cn(
                tw`font-medium text-sm group-has-[>svg]/alert:col-start-2
                [&_a]:underline [&_a]:underline-offset-3 [&_a]:hover:text-foreground`,
                className,
            )}
            {...props}
        />
    );
}

function AlertDescription({
    className,
    ...props
}: React.ComponentProps<"div">) {
    return (
        <div
            data-slot="alert-description"
            className={cn(
                tw`text-xs/relaxed text-balance text-muted-foreground md:text-pretty
                [&_a]:underline [&_a]:underline-offset-3 [&_a]:hover:text-foreground
                [&_p:not(:last-child)]:mb-4`,
                className,
            )}
            {...props}
        />
    );
}

// Flows with the content rather than being pinned to the corner, so a long
// title pushes the action onto its own line instead of colliding with it.
function AlertAction({ className, ...props }: React.ComponentProps<"div">) {
    return (
        <div
            data-slot="alert-action"
            className={cn("shrink-0", className)}
            {...props}
        />
    );
}

export { Alert, AlertAction, AlertDescription, AlertTitle };
