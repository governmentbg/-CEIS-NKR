"use client";

import { useId } from "react";
import {
    Field,
    FieldContent,
    FieldDescription,
    FieldLabel,
} from "@/components/ui/field";
import { RadioGroupItem } from "@/components/ui/radio-group";

type NkrRadioProps = Omit<
    React.ComponentProps<typeof RadioGroupItem>,
    "aria-describedby"
> & {
    label?: React.ReactNode;
    description?: React.ReactNode;
};

function NkrRadio({
    id,
    label,
    description,
    disabled,
    value,
    className,
    ...props
}: NkrRadioProps) {
    const generatedId = useId();
    const radioId = id ?? generatedId;
    const descriptionId = `${radioId}-description`;

    const hasContent = Boolean(label || description);

    return (
        <Field orientation="horizontal" data-disabled={disabled || undefined}>
            <RadioGroupItem
                id={radioId}
                aria-describedby={description ? descriptionId : undefined}
                disabled={disabled}
                value={value}
                className={className}
                {...props}
            />
            {hasContent && (
                <FieldContent className="min-h-6">
                    {label && (
                        <FieldLabel className="min-h-6" htmlFor={radioId}>
                            {label}
                        </FieldLabel>
                    )}
                    {description && (
                        <FieldDescription id={descriptionId}>
                            {description}
                        </FieldDescription>
                    )}
                </FieldContent>
            )}
        </Field>
    );
}

export type { NkrRadioProps };
export { NkrRadio };
