"use client";

import { IconAsterisk } from "@tabler/icons-react";
import { cva, type VariantProps } from "class-variance-authority";
import { useMemo } from "react";

import { cn, tw } from "@/components/lib/utils";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";

function FieldSet({ className, ...props }: React.ComponentProps<"fieldset">) {
    return (
        <fieldset
            data-slot="field-set"
            className={cn(
                // Browsers give <fieldset> a UA `min-inline-size: min-content`
                // that plain `min-width: 0` does not beat, so long unbroken
                // content (a file name) stretches it and its container instead
                // of truncating. The explicit override restores normal
                // shrinking.
                "flex min-inline-0 flex-col gap-4 has-[>[data-slot=checkbox-group]]:gap-3 has-[>[data-slot=radio-group]]:gap-3",
                className,
            )}
            {...props}
        />
    );
}

function FieldLegend({
    className,
    children,
    variant = "legend",
    showRequiredMark,
    requiredLabel,
    ...props
}: React.ComponentProps<"legend"> & {
    variant?: "legend" | "label";
    showRequiredMark?: boolean;
    // Accessible text for the required mark. Supply it wherever the group's
    // controls cannot carry native `required` — a multi-select checkbox group,
    // where `required` on each box would wrongly demand all of them.
    requiredLabel?: string;
}) {
    return (
        <legend
            data-slot="field-legend"
            data-variant={variant}
            className={cn(
                "mb-2 data-[variant=label]:text-sm data-[variant=legend]:text-sm font-bold",
                className,
            )}
            {...props}
        >
            {children}
            {/* Leading space so the accessible name reads "Вид задължително"
                rather than one run-together word. The text is independent of
                `showRequiredMark`: the mark is a visual affordance a caller may
                decline, while a control that is genuinely required must still
                announce it. */}
            {requiredLabel ? (
                <span className="sr-only"> {requiredLabel}</span>
            ) : null}
            {showRequiredMark && (
                <IconAsterisk
                    aria-hidden="true"
                    data-slot="field-legend-required"
                    className="ms-1 inline size-3.5 align-middle text-destructive"
                    stroke={3}
                />
            )}
        </legend>
    );
}

function FieldGroup({ className, ...props }: React.ComponentProps<"div">) {
    return (
        <div
            data-slot="field-group"
            className={cn(
                "group/field-group @container/field-group flex w-full flex-col gap-4 data-[slot=checkbox-group]:gap-3 *:data-[slot=field-group]:gap-4",
                className,
            )}
            {...props}
        />
    );
}

const fieldVariants = cva(
    tw`group/field flex w-full min-w-0 gap-1 data-[invalid=true]:text-destructive`,
    {
        variants: {
            orientation: {
                vertical: "flex-col *:w-full [&>.sr-only]:w-auto",
                horizontal:
                    "flex-row items-center has-[>[data-slot=field-content]]:items-start *:data-[slot=field-label]:flex-auto has-[>[data-slot=field-content]]:[&>[role=checkbox],[role=radio]]:mt-px",
                responsive:
                    "flex-col *:w-full @md/field-group:flex-row @md/field-group:items-center @md/field-group:*:w-auto @md/field-group:has-[>[data-slot=field-content]]:items-start @md/field-group:*:data-[slot=field-label]:flex-auto [&>.sr-only]:w-auto @md/field-group:has-[>[data-slot=field-content]]:[&>[role=checkbox],[role=radio]]:mt-px",
            },
        },
        defaultVariants: {
            orientation: "vertical",
        },
    },
);

function Field({
    className,
    orientation = "vertical",
    ...props
}: React.ComponentProps<"div"> & VariantProps<typeof fieldVariants>) {
    return (
        // biome-ignore lint/a11y/useSemanticElements: Field is a generic grouping wrapper, not a <fieldset> with legend/form-disabling semantics.
        <div
            role="group"
            data-slot="field"
            data-orientation={orientation}
            className={cn(fieldVariants({ orientation }), className)}
            {...props}
        />
    );
}

function FieldContent({ className, ...props }: React.ComponentProps<"div">) {
    return (
        <div
            data-slot="field-content"
            className={cn(
                "group/field-content flex flex-1 flex-col gap-0.5 leading-snug",
                className,
            )}
            {...props}
        />
    );
}

function FieldLabel({
    className,
    children,
    showRequiredMark,
    requiredLabel,
    ...props
}: React.ComponentProps<typeof Label> & {
    showRequiredMark?: boolean;
    // Accessible text for the required mark. Supply it wherever the control
    // itself cannot carry native `required` (a popover trigger, a file-drop
    // button), so required-ness is not conveyed by the asterisk icon alone.
    requiredLabel?: string;
}) {
    return (
        <Label
            data-slot="field-label"
            className={cn(
                `
                group/field-label peer/field-label flex w-fit gap-2 text-sm font-bold
                leading-snug group-data-[disabled=true]/field:opacity-50
                has-data-checked:bg-primary/5 has-[>[data-slot=field]]:rounded-md
                has-[>[data-slot=field]]:border *:data-[slot=field]:p-2 dark:has-data-checked:bg-primary/10
                has-[>[data-slot=field]]:w-full has-[>[data-slot=field]]:flex-col
                `,
                className,
            )}
            {...props}
        >
            {children}
            {/* Leading space so the accessible name reads "Име задължително"
                rather than one run-together word. The text is independent of
                `showRequiredMark`: the mark is a visual affordance a caller may
                decline, while a control that is genuinely required must still
                announce it. */}
            {requiredLabel ? (
                <span className="sr-only"> {requiredLabel}</span>
            ) : null}
            {showRequiredMark && (
                <IconAsterisk
                    aria-hidden="true"
                    data-slot="field-label-required"
                    className="-ms-1 size-3.5 shrink-0 text-destructive"
                    stroke={3}
                />
            )}
        </Label>
    );
}

function FieldTitle({ className, ...props }: React.ComponentProps<"div">) {
    return (
        <div
            data-slot="field-label"
            className={cn(
                "flex w-fit items-center gap-2 text-sm font-medium group-data-[disabled=true]/field:opacity-50",
                className,
            )}
            {...props}
        />
    );
}

function FieldDescription({ className, ...props }: React.ComponentProps<"p">) {
    return (
        <p
            data-slot="field-description"
            className={cn(
                "text-left text-xs/relaxed leading-normal font-medium text-muted-foreground group-has-data-horizontal/field:text-balance [[data-variant=legend]+&]:-mt-1.5",
                "last:mt-0 nth-last-2:-mt-1",
                "[&>a]:underline [&>a]:underline-offset-4 [&>a:hover]:text-primary",
                className,
            )}
            {...props}
        />
    );
}

function FieldSeparator({
    children,
    className,
    ...props
}: React.ComponentProps<"div"> & {
    children?: React.ReactNode;
}) {
    return (
        <div
            data-slot="field-separator"
            data-content={!!children}
            className={cn(
                "relative -my-2 h-5 text-xs/relaxed group-data-[variant=outline]/field-group:-mb-2",
                className,
            )}
            {...props}
        >
            <Separator className="absolute inset-0 top-1/2" />
            {children && (
                <span
                    className="relative mx-auto block w-fit bg-background px-2 text-muted-foreground"
                    data-slot="field-separator-content"
                >
                    {children}
                </span>
            )}
        </div>
    );
}

function FieldError({
    className,
    children,
    errors,
    ...props
}: React.ComponentProps<"div"> & {
    errors?: Array<{ message?: string } | undefined>;
}) {
    const content = useMemo(() => {
        if (children) {
            return children;
        }

        if (!errors?.length) {
            return null;
        }

        const uniqueErrors = [
            ...new Map(errors.map((error) => [error?.message, error])).values(),
        ];

        if (uniqueErrors?.length === 1) {
            return uniqueErrors[0]?.message;
        }

        return (
            <ul className="ml-4 flex list-disc flex-col gap-1">
                {uniqueErrors.map(
                    (error) =>
                        error?.message && (
                            <li key={error.message}>{error.message}</li>
                        ),
                )}
            </ul>
        );
    }, [children, errors]);

    if (!content) {
        return null;
    }

    return (
        <div
            role="alert"
            data-slot="field-error"
            className={cn(
                "text-xs/relaxed font-normal text-destructive",
                className,
            )}
            {...props}
        >
            {content}
        </div>
    );
}

export {
    Field,
    FieldContent,
    FieldDescription,
    FieldError,
    FieldGroup,
    FieldLabel,
    FieldLegend,
    FieldSeparator,
    FieldSet,
    FieldTitle,
};
